import {
  DeterministicReplayPlayer,
  DeterministicReplayRecorder,
  DivergenceDetector,
  type CompactInputFrame,
  type Replay,
  type Simulation,
  type WorldSnapshot,
} from '@arcadekernel/core';
import { z } from 'zod';
import { fromBase64Url, toBase64Url } from './encoding';
import { formatText, getMessages } from './i18n';
import { sanitizeMutatorIds } from './mutators';
import {
  createWebLocalStorageAdapter,
  type AsyncKeyValueStorage,
  type SyncKeyValueStorage,
} from './platform';
import { hashSeedToUint32 } from './seed';
import { FractureSimulation, type FractureSimulationOptions } from './simulation';
import { classifyStorageWriteError } from './storage';
import type {
  ChassisId,
  ExpeditionMode,
  FractureInput,
  GhostSample,
  ReplayFactionTerritory,
  ReplayVerificationResult,
  SaveReplayOutcome,
  SavedReplayEntry,
  StorageWriteError,
  TransponderFragmentId,
  WeaponId,
} from './types';

export const REPLAY_STORAGE_KEY = 'fracture_arcadekernel_replays_v1';
export const REPLAY_FORMAT_VERSION = 11 as const;
const MAX_SAVED_REPLAYS = 5;
const GHOST_SAMPLE_INTERVAL = 3;
const REPLAY_DT = 1 / 60;
const MAX_REPLAY_CODE_LENGTH = 120_000;
const REPLAY_CODE_PREFIX = 'FR11';

let defaultReplayStorage: SyncKeyValueStorage | null = null;
function getDefaultReplayStorage(): SyncKeyValueStorage {
  if (!defaultReplayStorage) {
    defaultReplayStorage = createWebLocalStorageAdapter();
  }
  return defaultReplayStorage;
}

// Bitmask compacto para CompactInputFrame.b (mitiga ECE-002 preservando [aimX, aimY] en .a)
const BTN_FWD = 1 << 0;
const BTN_BACK = 1 << 1;
const BTN_RIGHT = 1 << 2;
const BTN_LEFT = 1 << 3;
const BTN_DRIFT = 1 << 4;
const BTN_TURBO = 1 << 5;
const BTN_FIRE = 1 << 6;
const BTN_INTERACT = 1 << 7;

const SEED_SCHEMA = z.string().min(1).max(12).regex(/^[A-Z0-9-]+$/);
const CHASSIS_SCHEMA = z.enum(['interceptor', 'siege', 'harpoon']);
const WEAPON_SCHEMA = z.enum(['cannon', 'rail', 'mortar', 'scatter', 'tesla']);
const FACTION_STANDING_SCHEMA = z.enum(['hostile', 'cautious', 'neutral', 'allied']);
const TRANSPONDER_FRAGMENT_SCHEMA = z.enum([
  'frag_static_echo',
  'frag_squad_callsign',
  'frag_foundry_stamp',
  'frag_full_warning',
]);
const TERRITORY_SCHEMA = z
  .object({
    standings: z.object({
      directorate: FACTION_STANDING_SCHEMA,
      iron_nomads: FACTION_STANDING_SCHEMA,
      salvagers_union: FACTION_STANDING_SCHEMA,
      remnants: FACTION_STANDING_SCHEMA,
    }),
    valveRemovedAtStart: z.boolean(),
    delayedRouteAtStart: z.boolean(),
    activeOperationId: z
      .enum([
        'op_last_convoy',
        'op_unsigned_fire',
        'op_salt_echo',
        'op_dir_lockdown',
        'op_nom_convoy_corridor',
        'op_sal_bypass_rig',
        'op_rem_signal_ledger',
      ])
      .nullable(),
    evacuationBonus: z.number().int().min(0).max(20),
    transponderFragmentsAtStart: z.array(TRANSPONDER_FRAGMENT_SCHEMA).max(4).default([]),
  })
  .optional();

function canonicalizeTerritory(
  territory: ReplayFactionTerritory,
  fallbackFragments?: readonly TransponderFragmentId[],
): ReplayFactionTerritory {
  const fragments = Array.from(
    new Set(
      territory.transponderFragmentsAtStart?.length
        ? territory.transponderFragmentsAtStart
        : fallbackFragments ?? [],
    ),
  ).sort() as TransponderFragmentId[];
  return {
    standings: {
      directorate: territory.standings.directorate,
      iron_nomads: territory.standings.iron_nomads,
      salvagers_union: territory.standings.salvagers_union,
      remnants: territory.standings.remnants,
    },
    valveRemovedAtStart: Boolean(territory.valveRemovedAtStart),
    delayedRouteAtStart: Boolean(territory.delayedRouteAtStart),
    activeOperationId: territory.activeOperationId ?? null,
    evacuationBonus: Math.max(0, Math.min(20, Math.floor(territory.evacuationBonus || 0))),
    transponderFragmentsAtStart: fragments,
  };
}
const EXPEDITION_MODE_SCHEMA = z
  .enum(['campaign', 'endless', 'time_trial', 'drift_challenge', 'slalom'])
  .default('campaign');
const MUTATORS_SCHEMA = z.array(z.string().min(1).max(40)).max(4).default([]);
const FINAL_HASH_SCHEMA = z.string().min(1).max(32).regex(/^[a-zA-Z0-9_-]+$/);
const ROUTE_CHOICES_SCHEMA = z.record(z.string().regex(/^\d+$/), z.number().int().min(0).max(4));
const MAX_REPLAY_INPUT_FRAMES = 36_000;

const COMPACT_INPUT_FRAME_SCHEMA = z.object({
  t: z.number().int().min(0).max(200_000),
  b: z.number().int().min(0).max(255),
  a: z.tuple([z.number().int().min(-2000).max(6000), z.number().int().min(-2000).max(6000)]).optional(),
});

const GHOST_SAMPLE_SCHEMA = z.object({
  t: z.number().int().min(0).max(200_000),
  x: z.number().finite().min(-5000).max(10_000),
  y: z.number().finite().min(-5000).max(10_000),
  angle: z.number().finite(),
  turretAngle: z.number().finite(),
  isDrifting: z.boolean(),
  isTurbo: z.boolean(),
  chassisId: CHASSIS_SCHEMA.optional(),
  weaponId: WEAPON_SCHEMA.optional(),
});

/**
 * F-09 / F-13: Contrato compartido para el payload portable FR11 (v11) y registros locales v11.
 * Semántica explícita de `totalTicks`: número exacto de frames de input grabados (`inputs.length`).
 */
const REPLAY_CORE_FIELDS = {
  seed: SEED_SCHEMA,
  chassisId: CHASSIS_SCHEMA,
  weaponId: WEAPON_SCHEMA,
  expeditionMode: EXPEDITION_MODE_SCHEMA,
  activeMutators: MUTATORS_SCHEMA,
  territory: TERRITORY_SCHEMA,
  score: z.number().int().min(0).max(100_000_000),
  sector: z.number().int().min(1).max(999),
  durationSec: z.number().finite().min(0).max(36_000),
  totalTicks: z.number().int().min(1).max(MAX_REPLAY_INPUT_FRAMES),
  finalHash: FINAL_HASH_SCHEMA,
  routeChoicesByTick: ROUTE_CHOICES_SCHEMA,
  inputs: z.array(COMPACT_INPUT_FRAME_SCHEMA).min(1).max(MAX_REPLAY_INPUT_FRAMES),
};

function validateReplayInvariants(
  data: { totalTicks: number; inputs: Array<{ t: number }> },
  ctx: z.RefinementCtx,
): void {
  if (data.totalTicks !== data.inputs.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['totalTicks'],
      message: `totalTicks (${data.totalTicks}) must equal inputs.length (${data.inputs.length}).`,
    });
  }
  let prevTick = -1;
  for (let i = 0; i < data.inputs.length; i++) {
    const tick = data.inputs[i].t;
    if (tick <= prevTick) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['inputs', i, 't'],
        message: `Input frame ticks must be strictly increasing (got ${tick} after ${prevTick}).`,
      });
      break;
    }
    prevTick = tick;
  }
}

const PORTABLE_REPLAY_SCHEMA_V5 = z
  .object({
    v: z.literal(REPLAY_FORMAT_VERSION),
    ...REPLAY_CORE_FIELDS,
  })
  .superRefine(validateReplayInvariants);

const SAVED_REPLAY_ENTRY_SCHEMA_V5 = z
  .object({
    id: z.string().min(1).max(160),
    version: z.literal(REPLAY_FORMAT_VERSION),
    createdAt: z.string().min(1).max(64),
    divergenceTick: z.number().int().min(-1).max(MAX_REPLAY_INPUT_FRAMES),
    ghost: z.array(GHOST_SAMPLE_SCHEMA).max(12_000),
    ...REPLAY_CORE_FIELDS,
  })
  .superRefine(validateReplayInvariants);

/**
 * Esquema restringido únicamente para mostrar entradas históricas v1/v2/v3/v4/v5/v6/v7/v8
 * como legado incompatible (solo fantasma y eliminación; reproducción/exportación bloqueadas).
 */
const LEGACY_REPLAY_ENTRY_SCHEMA = z.object({
  id: z.string().min(1).max(160),
  version: z
    .union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
      z.literal(8),
      z.literal(9),
      z.literal(10),
    ])
    .optional(),
  createdAt: z.string().min(1).max(64).default('1970-01-01T00:00:00.000Z'),
  seed: z.string().min(1).max(32),
  chassisId: CHASSIS_SCHEMA.default('interceptor'),
  weaponId: WEAPON_SCHEMA.default('cannon'),
  expeditionMode: EXPEDITION_MODE_SCHEMA.optional(),
  activeMutators: z.array(z.string()).max(16).default([]),
  score: z.number().finite().min(0).default(0),
  sector: z.number().int().min(1).default(1),
  durationSec: z.number().finite().min(0).default(0),
  totalTicks: z.number().int().min(0).default(0),
  finalHash: z.string().min(1).max(64).default('legacy'),
  divergenceTick: z.number().int().min(-1).default(-1),
  routeChoicesByTick: z.record(z.string(), z.number().int()).default({}),
  inputs: z.array(z.object({ t: z.number().int().min(0), b: z.number().int().min(0) })).default([]),
  ghost: z.array(GHOST_SAMPLE_SCHEMA).max(12_000),
});

export type ImportReplayResult =
  | { ok: true; entry: SavedReplayEntry; verified: boolean; divergenceTick: number }
  | { ok: false; error: string };

export interface SaveReplayResult {
  outcome: SaveReplayOutcome;
  entries: SavedReplayEntry[];
  error?: StorageWriteError;
  detail?: string;
}

function fnv1aHex(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function buildSeedShareUrl(seed: string, baseUrl?: string | null): string {
  const clean = seed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'FR-4026';
  const rawBase =
    baseUrl !== undefined
      ? baseUrl
      : typeof window !== 'undefined'
        ? window.location.href
        : null;
  if (!rawBase) {
    return `?seed=${encodeURIComponent(clean)}`;
  }
  try {
    const url = new URL(rawBase);
    url.searchParams.set('seed', clean);
    return url.toString();
  } catch {
    const sep = rawBase.includes('?') ? '&' : '?';
    return `${rawBase}${sep}seed=${encodeURIComponent(clean)}`;
  }
}

export function encodeCompactInput(tick: number, input: FractureInput): CompactInputFrame {
  let b = 0;
  if (input.throttle > 0) b |= BTN_FWD;
  if (input.throttle < 0) b |= BTN_BACK;
  if (input.steer > 0) b |= BTN_RIGHT;
  if (input.steer < 0) b |= BTN_LEFT;
  if (input.drift) b |= BTN_DRIFT;
  if (input.turbo) b |= BTN_TURBO;
  if (input.fire) b |= BTN_FIRE;
  if (input.interact) b |= BTN_INTERACT;
  return {
    t: tick,
    b,
    a: [Math.round(input.aimWorldX), Math.round(input.aimWorldY)],
  };
}

export function decodeCompactInput(frame: CompactInputFrame): FractureInput {
  const b = frame.b;
  const throttle = (b & BTN_FWD ? 1 : 0) - (b & BTN_BACK ? 1 : 0);
  const steer = (b & BTN_RIGHT ? 1 : 0) - (b & BTN_LEFT ? 1 : 0);
  const aimX = frame.a?.[0] ?? 960;
  const aimY = frame.a?.[1] ?? 540;
  return {
    throttle,
    steer,
    drift: Boolean(b & BTN_DRIFT),
    turbo: Boolean(b & BTN_TURBO),
    fire: Boolean(b & BTN_FIRE),
    aimWorldX: aimX,
    aimWorldY: aimY,
    ...(b & BTN_INTERACT ? { interact: true } : {}),
  };
}

export interface BootstrapSnapshotMetadata {
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  expeditionMode?: ExpeditionMode;
  activeMutators: string[];
  territory?: ReplayFactionTerritory;
  transponderFragmentsAtStart?: TransponderFragmentId[];
  routeChoicesByTick: Record<string, number>;
}

function normalizeReplayMode(mode?: ExpeditionMode): Exclude<ExpeditionMode, 'tutorial'> {
  if (
    mode === 'endless' ||
    mode === 'time_trial' ||
    mode === 'drift_challenge' ||
    mode === 'slalom'
  ) {
    return mode;
  }
  return 'campaign';
}

/**
 * F-02: Adaptador de replay de FRACTURE.
 *
 * CONTRATO EXPLÍCITO DE SNAPSHOT:
 * `snapshot()` / `createBootstrapSnapshot()` emite únicamente configuración inicial de
 * arranque (semilla, chasis, arma, modo, mutadores y mapa de decisiones de ruta) con
 * `entities: []`. NO es un snapshot restaurable de estado intermedio de gameplay:
 * `restore()` siempre reinicia la simulación desde tick 0 mediante `resetRun()`.
 * No admite seek aleatorio ni rollback desde checkpoints intermedios.
 */
export class FractureReplayAdapter implements Simulation {
  public readonly sim: FractureSimulation;
  private meta: BootstrapSnapshotMetadata;

  constructor(sim: FractureSimulation, meta: BootstrapSnapshotMetadata) {
    this.sim = sim;
    const fragments = Array.from(
      new Set(
        meta.transponderFragmentsAtStart ?? meta.territory?.transponderFragmentsAtStart ?? [],
      ),
    ).sort() as TransponderFragmentId[];
    this.meta = {
      ...meta,
      expeditionMode: normalizeReplayMode(meta.expeditionMode),
      activeMutators: [...meta.activeMutators],
      ...(meta.territory ? { territory: canonicalizeTerritory(meta.territory, fragments) } : {}),
      transponderFragmentsAtStart: fragments,
      routeChoicesByTick: { ...meta.routeChoicesByTick },
    };
  }

  public get tick(): number {
    return this.sim.simulationTick;
  }

  public get state(): unknown {
    return this.sim.phase;
  }

  public step(frame: CompactInputFrame): void {
    // Aplicar decisión de ruta determinista si el tick coincide con una encrucijada guardada
    if (this.sim.phase === 'CHOICE') {
      const idx = this.meta.routeChoicesByTick[String(this.sim.simulationTick)];
      const choice = this.sim.routeChoices[typeof idx === 'number' ? idx : 0];
      if (choice) this.sim.selectRoute(choice.id);
    }

    const input = decodeCompactInput(frame);
    this.sim.step(REPLAY_DT, input);

    if (this.sim.phase === 'CHOICE') {
      const idx = this.meta.routeChoicesByTick[String(this.sim.simulationTick)];
      if (typeof idx === 'number' && this.sim.routeChoices[idx]) {
        this.sim.selectRoute(this.sim.routeChoices[idx].id);
      }
    }
  }

  /**
   * Snapshot de bootstrap / configuración inicial (NO representa entidades ni estado mid-run).
   */
  public createBootstrapSnapshot(): WorldSnapshot {
    return {
      version: 1,
      tick: 0,
      seed: hashSeedToUint32(this.meta.seed),
      entities: [],
      componentData: {
        fractureBootstrapConfig: {
          0: {
            kind: 'bootstrap-config-only',
            seed: this.meta.seed,
            chassisId: this.meta.chassisId,
            weaponId: this.meta.weaponId,
            expeditionMode: this.meta.expeditionMode ?? 'campaign',
            activeMutators: [...this.meta.activeMutators],
            ...(this.meta.territory ? { territory: this.meta.territory } : {}),
            transponderFragmentsAtStart: this.meta.transponderFragmentsAtStart ?? [],
            routeChoicesByTick: { ...this.meta.routeChoicesByTick },
          },
        },
        // Alias compatible con replays en memoria compilados con DeterministicReplayRecorder
        fractureMeta: {
          0: {
            seed: this.meta.seed,
            chassisId: this.meta.chassisId,
            weaponId: this.meta.weaponId,
            expeditionMode: this.meta.expeditionMode ?? 'campaign',
            activeMutators: [...this.meta.activeMutators],
            ...(this.meta.territory ? { territory: this.meta.territory } : {}),
            transponderFragmentsAtStart: this.meta.transponderFragmentsAtStart ?? [],
            routeChoicesByTick: { ...this.meta.routeChoicesByTick },
          },
        },
      },
    } as unknown as WorldSnapshot;
  }

  /** Alias requerido por la interfaz Simulation de @arcadekernel/core (contrato bootstrap-only). */
  public snapshot(): WorldSnapshot {
    return this.createBootstrapSnapshot();
  }

  /**
   * Reinicia la partida desde tick 0 usando los metadatos de bootstrap incluidos en el snapshot.
   */
  public restore(snapshot: WorldSnapshot): void {
    const componentData = (snapshot as unknown as {
      componentData?: {
        fractureBootstrapConfig?: Record<number, Partial<BootstrapSnapshotMetadata>>;
        fractureMeta?: Record<number, Partial<BootstrapSnapshotMetadata>>;
      };
    }).componentData;
    const raw = componentData?.fractureBootstrapConfig?.[0] ?? componentData?.fractureMeta?.[0];

    if (raw?.seed && raw.chassisId && raw.weaponId) {
      const fragments = Array.from(
        new Set(
          raw.transponderFragmentsAtStart ?? raw.territory?.transponderFragmentsAtStart ?? [],
        ),
      ).sort() as TransponderFragmentId[];
      this.meta = {
        seed: raw.seed,
        chassisId: raw.chassisId,
        weaponId: raw.weaponId,
        expeditionMode: normalizeReplayMode(raw.expeditionMode),
        activeMutators: Array.isArray(raw.activeMutators) ? [...raw.activeMutators] : [],
        ...(raw.territory ? { territory: canonicalizeTerritory(raw.territory, fragments) } : {}),
        transponderFragmentsAtStart: fragments,
        routeChoicesByTick: raw.routeChoicesByTick ? { ...raw.routeChoicesByTick } : {},
      };
    }

    this.sim.resetRun({
      seed: this.meta.seed,
      chassisId: this.meta.chassisId,
      weaponId: this.meta.weaponId,
      expeditionMode: this.meta.expeditionMode ?? 'campaign',
      activeMutators: this.meta.activeMutators,
      factionTerritory: this.meta.territory,
      transponderFragments:
        this.meta.transponderFragmentsAtStart ??
        this.meta.territory?.transponderFragmentsAtStart ??
        [],
      reducedMotion: this.sim.reducedMotion,
      muted: this.sim.muted,
    });
    this.sim.setPhase('REPLAY');
  }

  public hash(): string {
    return this.sim.computeDeterministicHash();
  }
}

export class FractureReplaySession {
  private recorder: DeterministicReplayRecorder | null = null;
  private meta: BootstrapSnapshotMetadata | null = null;
  private expectedHashes: string[] = [];
  private ghostSamples: GhostSample[] = [];
  private routeChoicesByTick: Record<string, number> = {};
  private started = false;

  public start(sim: FractureSimulation, options: FractureSimulationOptions): void {
    const seedInt = hashSeedToUint32(options.seed);
    const fragments = Array.from(
      new Set(
        options.transponderFragments ??
          options.factionTerritory?.transponderFragmentsAtStart ??
          sim.recoveredFragments,
      ),
    ).sort() as TransponderFragmentId[];
    this.meta = {
      seed: options.seed,
      chassisId: options.chassisId,
      weaponId: options.weaponId,
      expeditionMode: normalizeReplayMode(options.expeditionMode),
      activeMutators: [...(options.activeMutators ?? [])],
      ...(options.factionTerritory
        ? { territory: canonicalizeTerritory(options.factionTerritory, fragments) }
        : {}),
      transponderFragmentsAtStart: fragments,
      routeChoicesByTick: {},
    };
    this.routeChoicesByTick = {};
    this.expectedHashes = [];
    this.ghostSamples = [];

    this.recorder = new DeterministicReplayRecorder('fracture', seedInt);
    const adapter = new FractureReplayAdapter(sim, this.meta);
    this.recorder.captureInitialState(adapter);
    this.started = true;
  }

  public recordRouteChoice(simulationTick: number, choiceIndex: number): void {
    if (!this.started) return;
    this.routeChoicesByTick[String(simulationTick)] = choiceIndex;
  }

  public recordStep(sim: FractureSimulation, input: FractureInput): void {
    if (!this.started || !this.recorder) return;
    const frame = encodeCompactInput(sim.simulationTick, input);
    this.recorder.recordFrame(frame);
    this.expectedHashes.push(sim.computeDeterministicHash());

    if (sim.simulationTick % GHOST_SAMPLE_INTERVAL === 0 || sim.phase === 'GAME_OVER' || sim.phase === 'VICTORY') {
      this.ghostSamples.push({
        t: sim.simulationTick,
        x: Math.round(sim.player.x * 10) / 10,
        y: Math.round(sim.player.y * 10) / 10,
        angle: Math.round(sim.player.angle * 1000) / 1000,
        turretAngle: Math.round(sim.player.turretAngle * 1000) / 1000,
        isDrifting: sim.player.isDrifting,
        isTurbo: sim.player.isTurbo,
        chassisId: sim.player.chassis.id,
        weaponId: sim.player.weapon.id,
      });
    }
  }

  public hasData(): boolean {
    return this.started && this.expectedHashes.length > 0;
  }

  public compileAndVerify(sim: FractureSimulation): { entry: SavedReplayEntry; result: ReplayVerificationResult } | null {
    if (!this.started || !this.recorder || !this.meta || this.expectedHashes.length === 0) return null;

    const compiled = this.recorder.compileReplay();
    const resolvedMode: ExpeditionMode = normalizeReplayMode(sim.expeditionMode);
    const fullMeta: BootstrapSnapshotMetadata = {
      ...this.meta,
      expeditionMode: resolvedMode,
      routeChoicesByTick: { ...this.routeChoicesByTick },
    };

    const bootstrapSnapshot = {
      ...(compiled.initialSnapshot as unknown as Record<string, unknown>),
      tick: 0,
      entities: [],
      componentData: {
        fractureBootstrapConfig: {
          0: { kind: 'bootstrap-config-only', ...fullMeta },
        },
        fractureMeta: {
          0: { ...fullMeta },
        },
      },
    } as unknown as WorldSnapshot;

    const replay: Replay = {
      ...compiled,
      initialSnapshot: bootstrapSnapshot,
    };

    // F-05: No forzar reducedMotion como truco de determinismo; el RNG de presentación
    // está completamente aislado de gameplayRng (F-04).
    const verifySim = new FractureSimulation({
      seed: fullMeta.seed,
      chassisId: fullMeta.chassisId,
      weaponId: fullMeta.weaponId,
      expeditionMode: resolvedMode,
      activeMutators: fullMeta.activeMutators,
      factionTerritory: fullMeta.territory,
      transponderFragments:
        fullMeta.transponderFragmentsAtStart ??
        fullMeta.territory?.transponderFragmentsAtStart ??
        [],
      reducedMotion: false,
      muted: true,
    });
    const verifyAdapter = new FractureReplayAdapter(verifySim, fullMeta);
    const divergenceTick = DivergenceDetector.findDivergenceTick(verifyAdapter, replay, this.expectedHashes);
    const finalHash = this.expectedHashes[this.expectedHashes.length - 1];
    const verified = divergenceTick === -1;

    const entry: SavedReplayEntry = {
      id: `rep-${Date.now()}-${finalHash}`,
      version: REPLAY_FORMAT_VERSION,
      createdAt: new Date().toISOString(),
      seed: fullMeta.seed,
      chassisId: fullMeta.chassisId,
      weaponId: fullMeta.weaponId,
      expeditionMode: resolvedMode,
      activeMutators: [...fullMeta.activeMutators],
      ...(fullMeta.territory ? { territory: fullMeta.territory } : {}),
      score: sim.score,
      sector: sim.sector,
      durationSec: Number(sim.elapsedSec.toFixed(1)),
      totalTicks: compiled.inputs.length,
      finalHash,
      divergenceTick,
      routeChoicesByTick: { ...this.routeChoicesByTick },
      inputs: compiled.inputs.map((inp) => ({
        t: inp.t,
        b: inp.b,
        ...(inp.a ? { a: [inp.a[0], inp.a[1]] as [number, number] } : {}),
      })),
      ghost: this.ghostSamples.slice(),
    };

    return {
      entry,
      result: {
        verified,
        divergenceTick,
        finalHash,
        totalTicks: compiled.inputs.length,
      },
    };
  }
}

export function encodeReplayCode(entry: SavedReplayEntry): string {
  const payload = {
    v: REPLAY_FORMAT_VERSION,
    seed: entry.seed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'FR-4026',
    chassisId: entry.chassisId,
    weaponId: entry.weaponId,
    expeditionMode: normalizeReplayMode(entry.expeditionMode),
    activeMutators: sanitizeMutatorIds(entry.activeMutators).slice(0, 4),
    ...(entry.territory ? { territory: canonicalizeTerritory(entry.territory) } : {}),
    score: Math.max(0, Math.round(entry.score)),
    sector: Math.max(1, Math.round(entry.sector)),
    durationSec: Number(Math.max(0, entry.durationSec).toFixed(1)),
    totalTicks: Math.max(1, entry.inputs.length),
    finalHash: entry.finalHash,
    routeChoicesByTick: entry.routeChoicesByTick ?? {},
    inputs: entry.inputs.map((inp) => ({
      t: Math.round(inp.t),
      b: Math.round(inp.b) & 255,
      ...(inp.a ? { a: [Math.round(inp.a[0]), Math.round(inp.a[1])] as [number, number] } : {}),
    })),
  };
  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const checksum = fnv1aHex(body);
  return `${REPLAY_CODE_PREFIX}-${body}-${checksum}`;
}

/**
 * F-14: Modelo de confianza de importación de códigos FR11.
 *
 * Qué garantiza este pipeline:
 *  - Integridad accidental mediante checksum FNV-1a de 32 bits.
 *  - Compatibilidad estructural y de invariantes (`totalTicks === inputs.length`, ticks crecientes).
 *  - Consistencia determinista frente a `FractureSimulation` mediante re-simulación y hash canónico v11.
 *
 * Qué NO garantiza:
 *  - Autenticidad del autor (el checksum NO es una firma criptográfica).
 *  - Protección anticheat frente a manipulación deliberada del payload y recálculo del checksum.
 */
export function importReplayCode(raw: string): ImportReplayResult {
  const rm = getMessages().replay;
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return { ok: false, error: rm.errEmpty };
  }
  if (trimmed.length > MAX_REPLAY_CODE_LENGTH) {
    return { ok: false, error: rm.errTooLarge };
  }
  if (
    trimmed.startsWith('FR1-') ||
    trimmed.startsWith('FR3-') ||
    trimmed.startsWith('FR4-') ||
    trimmed.startsWith('FR5-') ||
    trimmed.startsWith('FR6-') ||
    trimmed.startsWith('FR7-') ||
    trimmed.startsWith('FR8-') ||
    trimmed.startsWith('FR9-') ||
    trimmed.startsWith('FR10-')
  ) {
    const legacyTag = trimmed.startsWith('FR10-')
      ? 'v10'
      : trimmed.startsWith('FR9-')
        ? 'v9'
        : trimmed.startsWith('FR8-')
          ? 'v8'
          : trimmed.startsWith('FR7-')
            ? 'v7'
            : trimmed.startsWith('FR6-')
              ? 'v6'
              : trimmed.startsWith('FR5-')
                ? 'v5'
                : trimmed.startsWith('FR4-')
                  ? 'v4'
                  : trimmed.startsWith('FR3-')
                    ? 'v3'
                    : 'v2';
    return {
      ok: false,
      error: formatText(rm.errLegacyVersion, { version: legacyTag }),
    };
  }
  const match = trimmed.match(/^FR11-([A-Za-z0-9_-]+)-([0-9a-fA-F]{8})$/);
  if (!match) {
    return { ok: false, error: rm.errBadFormat };
  }
  const [, body, checksum] = match;
  const expectedChecksum = fnv1aHex(body);
  if (expectedChecksum !== checksum.toLowerCase()) {
    return { ok: false, error: rm.errBadChecksum };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(fromBase64Url(body));
  } catch {
    return { ok: false, error: rm.errDecodeFail };
  }

  if (typeof parsedJson === 'object' && parsedJson !== null) {
    const rawVersion = (parsedJson as { v?: number }).v;
    if (
      rawVersion === 1 ||
      rawVersion === 2 ||
      rawVersion === 3 ||
      rawVersion === 4 ||
      rawVersion === 5 ||
      rawVersion === 6 ||
      rawVersion === 7 ||
      rawVersion === 8 ||
      rawVersion === 9 ||
      rawVersion === 10
    ) {
      return {
        ok: false,
        error: formatText(rm.errLegacyVersion, { version: `v${rawVersion}` }),
      };
    }
  }

  const parsed = PORTABLE_REPLAY_SCHEMA_V5.safeParse(parsedJson);
  if (!parsed.success) {
    return { ok: false, error: rm.errSchemaFail };
  }

  const data = parsed.data;
  const safeMutators = sanitizeMutatorIds(data.activeMutators);
  const canonicalTerritory = data.territory ? canonicalizeTerritory(data.territory) : undefined;
  const fragmentsAtStart = canonicalTerritory?.transponderFragmentsAtStart ?? [];

  // F-05: Verificación sin forzar reducedMotion como dependencia de determinismo.
  const verifySim = new FractureSimulation({
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    factionTerritory: canonicalTerritory,
    transponderFragments: fragmentsAtStart,
    reducedMotion: false,
    muted: true,
  });
  const meta: BootstrapSnapshotMetadata = {
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    ...(canonicalTerritory ? { territory: canonicalTerritory } : {}),
    transponderFragmentsAtStart: fragmentsAtStart,
    routeChoicesByTick: data.routeChoicesByTick,
  };
  const adapter = new FractureReplayAdapter(verifySim, meta);
  const ghost: GhostSample[] = [];
  const hashes: string[] = [];

  adapter.restore(adapter.createBootstrapSnapshot());
  for (let i = 0; i < data.inputs.length; i++) {
    const inp = data.inputs[i];
    adapter.step(inp);
    hashes.push(adapter.hash());
    if (
      verifySim.simulationTick % GHOST_SAMPLE_INTERVAL === 0 ||
      verifySim.phase === 'GAME_OVER' ||
      verifySim.phase === 'VICTORY'
    ) {
      ghost.push({
        t: verifySim.simulationTick,
        x: Math.round(verifySim.player.x * 10) / 10,
        y: Math.round(verifySim.player.y * 10) / 10,
        angle: Math.round(verifySim.player.angle * 1000) / 1000,
        turretAngle: Math.round(verifySim.player.turretAngle * 1000) / 1000,
        isDrifting: verifySim.player.isDrifting,
        isTurbo: verifySim.player.isTurbo,
        chassisId: data.chassisId,
        weaponId: data.weaponId,
      });
    }
  }

  const computedFinalHash = hashes[hashes.length - 1] ?? '';
  const hashMatches = computedFinalHash === data.finalHash;

  const detSim = new FractureSimulation({
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    factionTerritory: canonicalTerritory,
    transponderFragments: fragmentsAtStart,
    reducedMotion: false,
    muted: true,
  });
  const detAdapter = new FractureReplayAdapter(detSim, meta);
  const replay: Replay = {
    version: 1,
    game: 'fracture',
    seed: hashSeedToUint32(data.seed),
    initialSnapshot: detAdapter.createBootstrapSnapshot(),
    inputs: data.inputs,
  };
  const detTick = DivergenceDetector.findDivergenceTick(detAdapter, replay, hashes);
  const divergenceTick = !hashMatches ? data.inputs.length - 1 : detTick;
  const verified = divergenceTick === -1 && hashMatches;

  const entry: SavedReplayEntry = {
    id: `imp-${Date.now()}-${data.finalHash}`,
    version: REPLAY_FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    ...(canonicalTerritory ? { territory: canonicalTerritory } : {}),
    score: verifySim.score,
    sector: verifySim.sector,
    durationSec: Number(verifySim.elapsedSec.toFixed(1)),
    totalTicks: data.inputs.length,
    finalHash: computedFinalHash,
    divergenceTick,
    routeChoicesByTick: { ...data.routeChoicesByTick },
    inputs: data.inputs,
    ghost,
  };

  return { ok: true, entry, verified, divergenceTick };
}

export function createReplayPlayer(
  entry: SavedReplayEntry,
  sim: FractureSimulation,
): { player: DeterministicReplayPlayer; adapter: FractureReplayAdapter } {
  const canonicalTerritory = entry.territory ? canonicalizeTerritory(entry.territory) : undefined;
  const meta: BootstrapSnapshotMetadata = {
    seed: entry.seed,
    chassisId: entry.chassisId,
    weaponId: entry.weaponId,
    expeditionMode: normalizeReplayMode(entry.expeditionMode),
    activeMutators: [...entry.activeMutators],
    ...(canonicalTerritory ? { territory: canonicalTerritory } : {}),
    transponderFragmentsAtStart: canonicalTerritory?.transponderFragmentsAtStart ?? [],
    routeChoicesByTick: { ...entry.routeChoicesByTick },
  };
  const adapter = new FractureReplayAdapter(sim, meta);
  const replay: Replay = {
    version: 1,
    game: 'fracture',
    seed: hashSeedToUint32(entry.seed),
    initialSnapshot: adapter.createBootstrapSnapshot(),
    inputs: entry.inputs,
  };
  const player = new DeterministicReplayPlayer(replay);
  player.prepareSimulation(adapter);
  return { player, adapter };
}

export function sampleGhostAtTick(ghost: GhostSample[], tick: number): GhostSample | null {
  if (ghost.length === 0) return null;
  if (tick <= ghost[0].t) return ghost[0];
  const last = ghost[ghost.length - 1];
  if (tick >= last.t) return null;

  let lo = 0;
  let hi = ghost.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (ghost[mid].t <= tick) lo = mid;
    else hi = mid;
  }

  const a = ghost[lo];
  const b = ghost[hi];
  const span = Math.max(1, b.t - a.t);
  const alpha = (tick - a.t) / span;

  const lerpAngle = (a1: number, a2: number, f: number): number => {
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a1 + diff * f;
  };

  return {
    t: tick,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    angle: lerpAngle(a.angle, b.angle, alpha),
    turretAngle: lerpAngle(a.turretAngle, b.turretAngle, alpha),
    isDrifting: a.isDrifting,
    isTurbo: a.isTurbo,
    chassisId: a.chassisId ?? b.chassisId,
    weaponId: a.weaponId ?? b.weaponId,
  };
}

/**
 * F-09: Validación estricta de registros locales de replays.
 * - v11 se valida con `SAVED_REPLAY_ENTRY_SCHEMA_V5` (mismo contrato que el código portable FR11).
 * - v1..v10 se validan con `LEGACY_REPLAY_ENTRY_SCHEMA` para conservar solo fantasma y borrado.
 * - Cualquier registro corrupto o con versión desconocida se descarta y registra técnicamente.
 */
function parseSavedReplays(raw: string | null): SavedReplayEntry[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn('[fracture:replay] Stored replays JSON is corrupt; ignoring.', err);
    return [];
  }
  if (!Array.isArray(parsed)) {
    console.warn('[fracture:replay] Stored replays payload is not an array; ignoring.');
    return [];
  }

  const valid: SavedReplayEntry[] = [];
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (!item || typeof item !== 'object') {
      console.warn('[fracture:replay] Dropped invalid replay record at index', i);
      continue;
    }

    const version = (item as { version?: unknown }).version;
    if (version === REPLAY_FORMAT_VERSION) {
      const res = SAVED_REPLAY_ENTRY_SCHEMA_V5.safeParse(item);
      if (res.success) {
        valid.push({
          ...res.data,
          activeMutators: sanitizeMutatorIds(res.data.activeMutators),
        });
      } else {
        console.warn('[fracture:replay] Dropped corrupt v11 replay record at index', i, res.error.issues);
      }
      continue;
    }

    if (
      version === undefined ||
      version === 1 ||
      version === 2 ||
      version === 3 ||
      version === 4 ||
      version === 5 ||
      version === 6 ||
      version === 7 ||
      version === 8 ||
      version === 9 ||
      version === 10
    ) {
      const res = LEGACY_REPLAY_ENTRY_SCHEMA.safeParse(item);
      if (res.success) {
        const legacyVersion = (res.data.version ?? 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
        valid.push({
          ...res.data,
          version: legacyVersion,
          expeditionMode: normalizeReplayMode(res.data.expeditionMode),
          activeMutators: sanitizeMutatorIds(res.data.activeMutators),
          inputs: res.data.inputs.map((inp) => ({ t: inp.t, b: inp.b })),
        });
      } else {
        console.warn('[fracture:replay] Dropped corrupt legacy replay record at index', i, res.error.issues);
      }
      continue;
    }

    console.warn('[fracture:replay] Dropped replay record with unsupported version at index', i, version);
  }
  return valid;
}

export function loadSavedReplays(
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SavedReplayEntry[] {
  try {
    return parseSavedReplays(storage.getItem(REPLAY_STORAGE_KEY));
  } catch (err) {
    console.warn('[fracture:replay] Failed to read saved replays from storage.', err);
    return [];
  }
}

/**
 * F-10: Distingue guardado completo (`'saved'`), compacto (`'saved-compact'`) o fallo real (`'failed'`).
 * Nunca devuelve un éxito ficticio ni agrega el replay a la lista si ambas escrituras fallan.
 */
export function saveReplayEntry(
  entry: SavedReplayEntry,
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SaveReplayResult {
  const existing = loadSavedReplays(storage).filter((r) => r.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_SAVED_REPLAYS);
  try {
    storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
    return { outcome: 'saved', entries: next };
  } catch (primaryErr) {
    const primaryKind = classifyStorageWriteError(primaryErr);
    console.warn('[fracture:replay] Primary replay save failed; trying compact save.', primaryKind, primaryErr);
    // Si la cuota es justa, intentar guardar únicamente el más reciente
    const compact = [entry];
    try {
      storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(compact));
      return { outcome: 'saved-compact', entries: compact };
    } catch (compactErr) {
      const error = classifyStorageWriteError(compactErr);
      console.warn('[fracture:replay] Compact replay save also failed; entry was NOT persisted.', error, compactErr);
      return {
        outcome: 'failed',
        entries: existing,
        error,
        detail: compactErr instanceof Error ? compactErr.message : String(compactErr),
      };
    }
  }
}

export function deleteSavedReplay(
  id: string,
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SavedReplayEntry[] {
  const prev = loadSavedReplays(storage);
  const next = prev.filter((r) => r.id !== id);
  try {
    storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch (err) {
    console.warn('[fracture:replay] Failed to persist replay deletion.', classifyStorageWriteError(err), err);
    return prev;
  }
}

/** Variantes asíncronas listas para AsyncStorage en Expo / React Native. */
export async function loadSavedReplaysAsync(
  storage: AsyncKeyValueStorage,
): Promise<SavedReplayEntry[]> {
  try {
    return parseSavedReplays(await storage.getItem(REPLAY_STORAGE_KEY));
  } catch (err) {
    console.warn('[fracture:replay] Failed to read saved replays (async).', err);
    return [];
  }
}

export async function saveReplayEntryAsync(
  entry: SavedReplayEntry,
  storage: AsyncKeyValueStorage,
): Promise<SaveReplayResult> {
  const existing = (await loadSavedReplaysAsync(storage)).filter((r) => r.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_SAVED_REPLAYS);
  try {
    await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
    return { outcome: 'saved', entries: next };
  } catch (primaryErr) {
    const primaryKind = classifyStorageWriteError(primaryErr);
    console.warn('[fracture:replay] Primary replay save failed (async); trying compact save.', primaryKind, primaryErr);
    const compact = [entry];
    try {
      await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(compact));
      return { outcome: 'saved-compact', entries: compact };
    } catch (compactErr) {
      const error = classifyStorageWriteError(compactErr);
      console.warn('[fracture:replay] Compact replay save also failed (async); entry was NOT persisted.', error, compactErr);
      return {
        outcome: 'failed',
        entries: existing,
        error,
        detail: compactErr instanceof Error ? compactErr.message : String(compactErr),
      };
    }
  }
}

export async function deleteSavedReplayAsync(
  id: string,
  storage: AsyncKeyValueStorage,
): Promise<SavedReplayEntry[]> {
  const prev = await loadSavedReplaysAsync(storage);
  const next = prev.filter((r) => r.id !== id);
  try {
    await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch (err) {
    console.warn('[fracture:replay] Failed to persist replay deletion (async).', classifyStorageWriteError(err), err);
    return prev;
  }
}
