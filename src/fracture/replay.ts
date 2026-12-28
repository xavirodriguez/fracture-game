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
import { sanitizeMutatorIds } from './mutators';
import {
  createWebLocalStorageAdapter,
  type AsyncKeyValueStorage,
  type SyncKeyValueStorage,
} from './platform';
import { hashSeedToUint32 } from './seed';
import { FractureSimulation, type FractureSimulationOptions } from './simulation';
import type {
  ChassisId,
  ExpeditionMode,
  FractureInput,
  GhostSample,
  ReplayVerificationResult,
  SavedReplayEntry,
  WeaponId,
} from './types';

export const REPLAY_STORAGE_KEY = 'fracture_arcadekernel_replays_v1';
const MAX_SAVED_REPLAYS = 5;
const GHOST_SAMPLE_INTERVAL = 3;
const REPLAY_DT = 1 / 60;
const MAX_REPLAY_CODE_LENGTH = 120_000;
const REPLAY_CODE_PREFIX = 'FR3';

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

const PORTABLE_REPLAY_SCHEMA = z.object({
  v: z.literal(3),
  seed: z.string().min(1).max(12).regex(/^[A-Z0-9-]+$/),
  chassisId: z.enum(['interceptor', 'siege', 'harpoon']),
  weaponId: z.enum(['cannon', 'rail', 'mortar', 'scatter', 'tesla']),
  expeditionMode: z.enum(['campaign', 'endless']).default('campaign'),
  activeMutators: z.array(z.string().min(1).max(40)).max(4).default([]),
  score: z.number().int().min(0).max(100_000_000),
  sector: z.number().int().min(1).max(999),
  durationSec: z.number().min(0).max(36_000),
  totalTicks: z.number().int().min(1).max(200_000),
  finalHash: z.string().min(1).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  routeChoicesByTick: z.record(z.string().regex(/^\d+$/), z.number().int().min(0).max(4)),
  inputs: z
    .array(
      z.object({
        t: z.number().int().min(0).max(200_000),
        b: z.number().int().min(0).max(127),
        a: z.tuple([z.number().int().min(-2000).max(6000), z.number().int().min(-2000).max(6000)]).optional(),
      }),
    )
    .min(1)
    .max(36_000),
});

export type ImportReplayResult =
  | { ok: true; entry: SavedReplayEntry; verified: boolean; divergenceTick: number }
  | { ok: false; error: string };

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
  };
}

interface InitialSnapshotMetadata {
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  expeditionMode?: ExpeditionMode;
  activeMutators: string[];
  routeChoicesByTick: Record<string, number>;
}

export class FractureReplayAdapter implements Simulation {
  public readonly sim: FractureSimulation;
  private meta: InitialSnapshotMetadata;

  constructor(sim: FractureSimulation, meta: InitialSnapshotMetadata) {
    this.sim = sim;
    this.meta = {
      ...meta,
      expeditionMode: meta.expeditionMode === 'endless' ? 'endless' : 'campaign',
      activeMutators: [...meta.activeMutators],
      routeChoicesByTick: { ...meta.routeChoicesByTick },
    };
  }

  public get tick(): number {
    return this.sim.simTick;
  }

  public get state(): unknown {
    return this.sim.phase;
  }

  public step(frame: CompactInputFrame): void {
    // Aplicar decisión de ruta determinista si el tick coincide con una encrucijada guardada
    if (this.sim.phase === 'CHOICE') {
      const idx = this.meta.routeChoicesByTick[String(this.sim.simTick)];
      const choice = this.sim.routeChoices[typeof idx === 'number' ? idx : 0];
      if (choice) this.sim.selectRoute(choice.id);
    }

    const input = decodeCompactInput(frame);
    this.sim.step(REPLAY_DT, input);

    if (this.sim.phase === 'CHOICE') {
      const idx = this.meta.routeChoicesByTick[String(this.sim.simTick)];
      if (typeof idx === 'number' && this.sim.routeChoices[idx]) {
        this.sim.selectRoute(this.sim.routeChoices[idx].id);
      }
    }
  }

  public snapshot(): WorldSnapshot {
    return {
      version: 1,
      tick: this.sim.simTick,
      seed: hashSeedToUint32(this.meta.seed),
      entities: [],
      componentData: {
        fractureMeta: {
          0: {
            seed: this.meta.seed,
            chassisId: this.meta.chassisId,
            weaponId: this.meta.weaponId,
            expeditionMode: this.meta.expeditionMode ?? 'campaign',
            activeMutators: [...this.meta.activeMutators],
            routeChoicesByTick: { ...this.meta.routeChoicesByTick },
          },
        },
      },
    } as unknown as WorldSnapshot;
  }

  public restore(snapshot: WorldSnapshot): void {
    const raw = (snapshot as unknown as {
      componentData?: { fractureMeta?: Record<number, Partial<InitialSnapshotMetadata>> };
    }).componentData?.fractureMeta?.[0];

    if (raw?.seed && raw.chassisId && raw.weaponId) {
      this.meta = {
        seed: raw.seed,
        chassisId: raw.chassisId,
        weaponId: raw.weaponId,
        expeditionMode: raw.expeditionMode === 'endless' ? 'endless' : 'campaign',
        activeMutators: Array.isArray(raw.activeMutators) ? [...raw.activeMutators] : [],
        routeChoicesByTick: raw.routeChoicesByTick ? { ...raw.routeChoicesByTick } : {},
      };
    }

    this.sim.resetRun({
      seed: this.meta.seed,
      chassisId: this.meta.chassisId,
      weaponId: this.meta.weaponId,
      expeditionMode: this.meta.expeditionMode ?? 'campaign',
      activeMutators: this.meta.activeMutators,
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
  private meta: InitialSnapshotMetadata | null = null;
  private expectedHashes: string[] = [];
  private ghostSamples: GhostSample[] = [];
  private routeChoicesByTick: Record<string, number> = {};
  private started = false;

  public start(sim: FractureSimulation, options: FractureSimulationOptions): void {
    const seedInt = hashSeedToUint32(options.seed);
    this.meta = {
      seed: options.seed,
      chassisId: options.chassisId,
      weaponId: options.weaponId,
      expeditionMode: options.expeditionMode === 'endless' ? 'endless' : 'campaign',
      activeMutators: [...(options.activeMutators ?? [])],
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

  public recordRouteChoice(simTick: number, choiceIndex: number): void {
    if (!this.started) return;
    this.routeChoicesByTick[String(simTick)] = choiceIndex;
  }

  public recordStep(sim: FractureSimulation, input: FractureInput): void {
    if (!this.started || !this.recorder) return;
    const frame = encodeCompactInput(sim.simTick, input);
    this.recorder.recordFrame(frame);
    this.expectedHashes.push(sim.computeDeterministicHash());

    if (sim.simTick % GHOST_SAMPLE_INTERVAL === 0 || sim.phase === 'GAME_OVER' || sim.phase === 'VICTORY') {
      this.ghostSamples.push({
        t: sim.simTick,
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
    const resolvedMode: ExpeditionMode = sim.expeditionMode === 'endless' ? 'endless' : 'campaign';
    const fullMeta: InitialSnapshotMetadata = {
      ...this.meta,
      expeditionMode: resolvedMode,
      routeChoicesByTick: { ...this.routeChoicesByTick },
    };

    // Adjuntar mapa de decisiones de ruta al snapshot inicial para reproducción idéntica
    const snapshotWithRoutes = {
      ...(compiled.initialSnapshot as unknown as Record<string, unknown>),
      componentData: {
        fractureMeta: {
          0: { ...fullMeta },
        },
      },
    } as unknown as WorldSnapshot;

    const replay: Replay = {
      ...compiled,
      initialSnapshot: snapshotWithRoutes,
    };

    // Verificación real mediante DivergenceDetector de @arcadekernel/core
    const verifySim = new FractureSimulation({
      seed: fullMeta.seed,
      chassisId: fullMeta.chassisId,
      weaponId: fullMeta.weaponId,
      expeditionMode: resolvedMode,
      activeMutators: fullMeta.activeMutators,
      reducedMotion: true,
      muted: true,
    });
    const verifyAdapter = new FractureReplayAdapter(verifySim, fullMeta);
    const divergenceTick = DivergenceDetector.findDivergenceTick(verifyAdapter, replay, this.expectedHashes);
    const finalHash = this.expectedHashes[this.expectedHashes.length - 1];
    const verified = divergenceTick === -1;

    const entry: SavedReplayEntry = {
      id: `rep-${Date.now()}-${finalHash}`,
      version: 3,
      createdAt: new Date().toISOString(),
      seed: fullMeta.seed,
      chassisId: fullMeta.chassisId,
      weaponId: fullMeta.weaponId,
      expeditionMode: resolvedMode,
      activeMutators: [...fullMeta.activeMutators],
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
    v: 3 as const,
    seed: entry.seed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'FR-4026',
    chassisId: entry.chassisId,
    weaponId: entry.weaponId,
    expeditionMode: entry.expeditionMode === 'endless' ? ('endless' as const) : ('campaign' as const),
    activeMutators: sanitizeMutatorIds(entry.activeMutators).slice(0, 4),
    score: Math.max(0, Math.round(entry.score)),
    sector: Math.max(1, Math.round(entry.sector)),
    durationSec: Number(Math.max(0, entry.durationSec).toFixed(1)),
    totalTicks: Math.max(1, entry.inputs.length),
    finalHash: entry.finalHash,
    routeChoicesByTick: entry.routeChoicesByTick ?? {},
    inputs: entry.inputs.map((inp) => ({
      t: Math.round(inp.t),
      b: Math.round(inp.b) & 127,
      ...(inp.a ? { a: [Math.round(inp.a[0]), Math.round(inp.a[1])] as [number, number] } : {}),
    })),
  };
  const json = JSON.stringify(payload);
  const body = toBase64Url(json);
  const checksum = fnv1aHex(body);
  return `${REPLAY_CODE_PREFIX}-${body}-${checksum}`;
}

export function importReplayCode(raw: string): ImportReplayResult {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Introduce un código de replay válido.' };
  }
  if (trimmed.length > MAX_REPLAY_CODE_LENGTH) {
    return { ok: false, error: 'El código supera el tamaño máximo permitido.' };
  }
  if (trimmed.startsWith('FR1-')) {
    return {
      ok: false,
      error: 'Este código pertenece a la versión v2 y no es compatible con la física v3.',
    };
  }
  const match = trimmed.match(/^FR3-([A-Za-z0-9_-]+)-([0-9a-fA-F]{8})$/);
  if (!match) {
    return { ok: false, error: 'Formato inválido. El código debe ser FR3-<datos>-<checksum>.' };
  }
  const [, body, checksum] = match;
  const expectedChecksum = fnv1aHex(body);
  if (expectedChecksum !== checksum.toLowerCase()) {
    return { ok: false, error: 'Código alterado o corrupto: el checksum no coincide.' };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(fromBase64Url(body));
  } catch {
    return { ok: false, error: 'No se pudo decodificar la carga útil del replay.' };
  }

  if (
    typeof parsedJson === 'object' &&
    parsedJson !== null &&
    (parsedJson as { v?: number }).v === 2
  ) {
    return {
      ok: false,
      error: 'Este replay pertenece a la versión v2 y no es compatible con la física v3.',
    };
  }

  const parsed = PORTABLE_REPLAY_SCHEMA.safeParse(parsedJson);
  if (!parsed.success) {
    return { ok: false, error: 'El replay no cumple el esquema de validación v3.' };
  }

  const data = parsed.data;
  const safeMutators = sanitizeMutatorIds(data.activeMutators);

  // Re-simulación determinista completa para reconstruir el fantasma y verificar integridad del hash
  const verifySim = new FractureSimulation({
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    reducedMotion: true,
    muted: true,
  });
  const meta: InitialSnapshotMetadata = {
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    routeChoicesByTick: data.routeChoicesByTick,
  };
  const adapter = new FractureReplayAdapter(verifySim, meta);
  const ghost: GhostSample[] = [];
  const hashes: string[] = [];

  adapter.restore(adapter.snapshot());
  for (let i = 0; i < data.inputs.length; i++) {
    const inp = data.inputs[i];
    adapter.step(inp);
    hashes.push(adapter.hash());
    if (
      verifySim.simTick % GHOST_SAMPLE_INTERVAL === 0 ||
      verifySim.phase === 'GAME_OVER' ||
      verifySim.phase === 'VICTORY'
    ) {
      ghost.push({
        t: verifySim.simTick,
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

  // Ejecutar DivergenceDetector para validar consistencia de repetición
  const detSim = new FractureSimulation({
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
    reducedMotion: true,
    muted: true,
  });
  const detAdapter = new FractureReplayAdapter(detSim, meta);
  const replay: Replay = {
    version: 1,
    game: 'fracture',
    seed: hashSeedToUint32(data.seed),
    initialSnapshot: detAdapter.snapshot(),
    inputs: data.inputs,
  };
  const detTick = DivergenceDetector.findDivergenceTick(detAdapter, replay, hashes);
  const divergenceTick = !hashMatches ? data.inputs.length - 1 : detTick;
  const verified = divergenceTick === -1 && hashMatches;

  const entry: SavedReplayEntry = {
    id: `imp-${Date.now()}-${data.finalHash}`,
    version: 3,
    createdAt: new Date().toISOString(),
    seed: data.seed,
    chassisId: data.chassisId,
    weaponId: data.weaponId,
    expeditionMode: data.expeditionMode,
    activeMutators: safeMutators,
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
  const meta: InitialSnapshotMetadata = {
    seed: entry.seed,
    chassisId: entry.chassisId,
    weaponId: entry.weaponId,
    expeditionMode: entry.expeditionMode === 'endless' ? 'endless' : 'campaign',
    activeMutators: [...entry.activeMutators],
    routeChoicesByTick: { ...entry.routeChoicesByTick },
  };
  const adapter = new FractureReplayAdapter(sim, meta);
  const replay: Replay = {
    version: 1,
    game: 'fracture',
    seed: hashSeedToUint32(entry.seed),
    initialSnapshot: adapter.snapshot(),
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

function parseSavedReplays(raw: string | null): SavedReplayEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedReplayEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.seed === 'string' &&
        Array.isArray(item.inputs) &&
        Array.isArray(item.ghost),
    );
  } catch {
    return [];
  }
}

export function loadSavedReplays(
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SavedReplayEntry[] {
  try {
    return parseSavedReplays(storage.getItem(REPLAY_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveReplayEntry(
  entry: SavedReplayEntry,
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SavedReplayEntry[] {
  const existing = loadSavedReplays(storage).filter((r) => r.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_SAVED_REPLAYS);
  try {
    storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Si la cuota es justa, guardar únicamente el más reciente
    try {
      const compact = [entry];
      storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(compact));
      return compact;
    } catch {
      return existing;
    }
  }
  return next;
}

export function deleteSavedReplay(
  id: string,
  storage: SyncKeyValueStorage = getDefaultReplayStorage(),
): SavedReplayEntry[] {
  const next = loadSavedReplays(storage).filter((r) => r.id !== id);
  try {
    storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignorar fallo de escritura
  }
  return next;
}

/** Variantes asíncronas listas para AsyncStorage en Expo / React Native. */
export async function loadSavedReplaysAsync(
  storage: AsyncKeyValueStorage,
): Promise<SavedReplayEntry[]> {
  try {
    return parseSavedReplays(await storage.getItem(REPLAY_STORAGE_KEY));
  } catch {
    return [];
  }
}

export async function saveReplayEntryAsync(
  entry: SavedReplayEntry,
  storage: AsyncKeyValueStorage,
): Promise<SavedReplayEntry[]> {
  const existing = (await loadSavedReplaysAsync(storage)).filter((r) => r.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_SAVED_REPLAYS);
  try {
    await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    try {
      const compact = [entry];
      await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(compact));
      return compact;
    } catch {
      return existing;
    }
  }
  return next;
}

export async function deleteSavedReplayAsync(
  id: string,
  storage: AsyncKeyValueStorage,
): Promise<SavedReplayEntry[]> {
  const next = (await loadSavedReplaysAsync(storage)).filter((r) => r.id !== id);
  try {
    await storage.setItem(REPLAY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignorar fallo de escritura
  }
  return next;
}
