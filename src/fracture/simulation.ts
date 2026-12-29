import {
  EventBus,
  SeededRandom,
  World,
  createTrailComponent,
  type TrailComponent,
} from '@arcadekernel/core';
import {
  HitStopPriority,
  computeChainDetonations,
  computeLeadAngle,
  computeMagnetForce,
  isHitStopActive,
  isHitStopSystemRegistered,
  reflectVelocity,
  registerHitStopSystem,
  requestHitStop,
} from '@arcadekernel/gameplay-kit';
import { getBiomeForSector, type BiomeId } from './biomes';
import {
  DEFAULT_SHIELD_ARC,
  getShieldHalfArc,
  getSlagSecondLaserOffset,
  getTurretPatternOffsets,
  intersectSegmentRectT,
  raycastObstacles,
} from './geometry';
import {
  formatText,
  getLocalizedBiome,
  getLocalizedBossName,
  getLocalizedBossPhaseLabel,
  getLocalizedModule,
  getMessages,
} from './i18n';
import { computeScoreMultiplier, sanitizeMutatorIds } from './mutators';
import { FRACTURE_PALETTE } from './palette';
import { hashSeedToUint32 } from './seed';
import {
  CAMPAIGN_FINAL_SECTOR,
  type BossKind,
  type BossWeakNode,
  type ChassisId,
  type ChassisSpec,
  type EnemyRole,
  type ExpeditionMode,
  type FractureBarrel,
  type FractureBlastRing,
  type FractureBossState,
  type FractureElectricZone,
  type FractureEnemy,
  type FractureEventPayload,
  type FractureFloatingText,
  type FractureHudSnapshot,
  type FractureInput,
  type FractureMine,
  type FractureObstacle,
  type FractureParticle,
  type FracturePickup,
  type FractureProjectile,
  type GamePhase,
  type GhostSample,
  type HitStopRequestOutcome,
  type LightningArcFX,
  type RouteChoiceOption,
  type SectorModuleId,
  type TutorialStepState,
  type WeaponId,
  type WeaponSpec,
  getChassisSpec,
  getWeaponSpec,
} from './types';

const PRESENTATION_RNG_SALT = 0x9e3779b9;

function q(v: number, scale = 10): number {
  return Number.isFinite(v) ? Math.round(v * scale) : 0;
}

function hashCanonicalString64(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export interface FractureDomainSnapshot {
  version: 5;
  simulationTick: number;
  seed: number;
  gameplayRngState: [number, number, number, number];
  phase: GamePhase;
  sector: number;
  wave: number;
  expeditionMode: ExpeditionMode;
  biomeId: BiomeId;
  score: number;
  scrap: number;
  combo: number;
  comboTimer: number;
  kills: number;
  chainDetonations: number;
  elapsedSec: number;
  waveClearTimer: number;
  barrelRespawnTimer: number;
  cannonShotCount: number;
  scatterCycle: number;
  driftBonusActive: boolean;
  driftGrazes: number;
  nextEntityId: number;
  activeMutators: string[];
  activeModules: SectorModuleId[];
  routeChoiceIds: string[];
  player: {
    chassisId: ChassisId;
    weaponId: WeaponId;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    turretAngle: number;
    hp: number;
    maxHp: number;
    turbo: number;
    fireCooldown: number;
    invulnTimer: number;
    isDrifting: boolean;
    isTurbo: boolean;
    slipAngle: number;
  };
  obstacles: Array<[number, number, number, number, number, string]>;
  barrels: Array<[number, number, number, number, number, number]>;
  enemies: Array<
    [
      number,
      string,
      number,
      number,
      number,
      number,
      number,
      number,
      string,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      string,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  >;
  projectiles: Array<[number, string, string, number, number, number, number, number, number, number, number, number, number, number, number[]]>;
  mines: Array<[number, number, number, number, number, number, number]>;
  electricZones: Array<[number, number, number, number, number, number]>;
  pickups: Array<[number, string, number, number, number, number, number]>;
  boss: null | {
    kind: BossKind;
    phase: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    state: string;
    stateTimer: number;
    summonTimer: number;
    mortarTimer: number;
    laserAngle: number;
    laserSweepDir: number;
    dashTargetX: number;
    dashTargetY: number;
    weakNodes: Array<[number, number, number, number, number]>;
  };
}

interface ModuleDefinition {
  id: SectorModuleId;
  name: string;
  effect: string;
}

const MODULE_CATALOG: ModuleDefinition[] = [
  { id: 'overdrive_turbo', name: 'Turbo sobrecargado', effect: '+12% potencia y +40% recarga de turbo' },
  { id: 'pierce_rounds', name: 'Munición perforante', effect: '+1 perforación por disparo' },
  { id: 'reactive_armor', name: 'Blindaje reactivo', effect: '-20% daño recibido' },
  { id: 'blast_expander', name: 'Carga expansiva', effect: '+28% radio en mortero y barriles' },
  { id: 'scrap_magnet', name: 'Imán industrial', effect: '+60% alcance magnético y +50% chatarra' },
  { id: 'rapid_loader', name: 'Cargador rápido', effect: '+22% cadencia de disparo' },
];

const RISK_ROUTES = [
  { name: 'Atajo minado', desc: 'Mayor presión de enemigos a cambio de chatarra extra y más barriles reactivos.' },
  { name: 'Batería de fundición', desc: 'Corredor industrial denso con oleadas reforzadas y botín elevado.' },
  { name: 'Fosa de escoria', desc: 'Riesgo elevado con detonaciones frecuentes y suministro táctico superior.' },
];

const SAFE_ROUTES = [
  { name: 'Viaducto de mantenimiento', desc: 'Ruta controlada con reparación de casco garantizada y densidad moderada.' },
  { name: 'Pasillo de drenaje', desc: 'Desvío estable que prioriza recuperación estructural y módulo de sector.' },
  { name: 'Plataforma de carga', desc: 'Avance equilibrado con barriles espaciados y desgaste contenido.' },
];

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const ARENA_WIDTH = 1920;
export const ARENA_HEIGHT = 1280;
const PROJECTILE_POOL_SIZE = 160;
const PARTICLE_POOL_SIZE = 240;

const registerHitStopOnWorld = registerHitStopSystem as unknown as (world: object) => void;
const requestHitStopOnWorld = requestHitStop as unknown as (world: object, durationMs: number, priority?: number) => boolean;
const isWorldHitStopActive = isHitStopActive as unknown as (world: object) => boolean;
const isWorldHitStopRegistered = isHitStopSystemRegistered as unknown as (world: object) => boolean;

type FractureEventsMap = {
  fracture: FractureEventPayload;
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function pushTrailPoint(trail: TrailComponent, x: number, y: number): void {
  const nextIndex = (trail.currentIndex + 1) % trail.maxLength;
  const pt = trail.points[nextIndex];
  if (pt) {
    pt.x = x;
    pt.y = y;
  } else {
    trail.points[nextIndex] = { x, y };
  }
  trail.currentIndex = nextIndex;
  if (trail.count < trail.maxLength) trail.count++;
}

function clearTrail(trail: TrailComponent): void {
  trail.currentIndex = -1;
  trail.count = 0;
  for (let i = 0; i < trail.points.length; i++) {
    trail.points[i].x = 0;
    trail.points[i].y = 0;
  }
}

export interface FracturePlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  turretAngle: number;
  hp: number;
  maxHp: number;
  turbo: number;
  turboMax: number;
  isDrifting: boolean;
  isTurbo: boolean;
  slipAngle: number;
  invulnTimer: number;
  hitFlash: number;
  fireCooldown: number;
  muzzleFlash: number;
  radius: number;
  chassis: ChassisSpec;
  weapon: WeaponSpec;
}

export interface FractureCameraState {
  x: number;
  y: number;
  shake: number;
}

export type FractureDiagnosticHandler = (event: FractureEventPayload, error: unknown) => void;

export interface FractureSimulationOptions {
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  expeditionMode?: ExpeditionMode;
  activeMutators?: string[];
  reducedMotion?: boolean;
  bestScore?: number;
  bestWave?: number;
  muted?: boolean;
  /** F-15: Hook no fatal para diagnosticar errores lanzados por listeners del EventBus. */
  onListenerError?: FractureDiagnosticHandler;
}

/**
 * Simulación autoritativa pura de FRACTURE (sin imports de DOM/React/Canvas).
 *
 * Ownership explícito del estado (F-01):
 *  - FractureSimulation es propietario único del estado autoritativo de gameplay
 *    (jugador, enemigos, proyectiles, minas, zonas eléctricas, jefe, barriles,
 *    pickups, obstáculos, contadores y flujos RNG).
 *  - @arcadekernel/core World se utiliza exclusivamente como servicio de reloj,
 *    EventBus y autoridad única de HitStopSystem (sin migración global a ECS).
 *
 * Aislamiento RNG (F-04):
 *  - gameplayRng gobierna exclusivamente decisiones que afectan resultados.
 *  - presentationRng gobierna exclusivamente partículas, chispas y decoración.
 */
export class FractureSimulation {
  public readonly world: World;
  public readonly eventBus: EventBus<FractureEventsMap>;
  public gameplayRng: SeededRandom;
  public presentationRng: SeededRandom;
  private onListenerError?: FractureDiagnosticHandler;

  public phase: GamePhase = 'TITLE_MENU';
  public seedString: string;
  public reducedMotion = false;
  public muted = false;
  public bestScore = 0;
  public bestWave = 0;

  public player: FracturePlayerState;
  public camera: FractureCameraState = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, shake: 0 };

  public obstacles: FractureObstacle[] = [];
  public barrels: FractureBarrel[] = [];
  public pickups: FracturePickup[] = [];
  public enemies: FractureEnemy[] = [];
  public mines: FractureMine[] = [];
  public electricZones: FractureElectricZone[] = [];
  public lightningArcs: LightningArcFX[] = [];
  public projectiles: FractureProjectile[] = [];
  public particles: FractureParticle[] = [];
  public floatingTexts: FractureFloatingText[] = [];
  public blastRings: FractureBlastRing[] = [];

  // Estelas reales de @arcadekernel/core renderizadas por @arcadekernel/renderer-canvas
  public driftTrailLeft: TrailComponent;
  public driftTrailRight: TrailComponent;
  public turboTrail: TrailComponent;
  public skidHistory: Array<{ x1: number; y1: number; x2: number; y2: number; alpha: number }> = [];
  private prevRearLeft: { x: number; y: number } | null = null;
  private prevRearRight: { x: number; y: number } | null = null;

  public wave = 1;
  public sector = 1;
  public expeditionMode: ExpeditionMode = 'campaign';
  public biomeId: BiomeId = 'patio_ocre';
  public biomeBannerTimer = 0;
  public activeRouteName = 'Sector inicial';
  public activeModules: Array<{ id: SectorModuleId; name: string }> = [];
  public routeChoices: RouteChoiceOption[] = [];
  public boss: FractureBossState | null = null;
  public waveBannerTimer = 0;
  public waveClearTimer = 0;
  public score = 0;
  public scrap = 0;
  public combo = 0;
  public comboTimer = 0;
  public kills = 0;
  public chainDetonations = 0;
  public elapsedSec = 0;
  /** Contador de pasos totales de step(), incluidas pantallas de menú y pausa (F-06). */
  public applicationStep = 0;
  /** Contador visual exclusivo de presentación y animaciones (F-06). */
  public presentationTick = 0;
  /** Contador autoritativo que solo avanza durante PLAYING / REPLAY (F-06). */
  public simulationTick = 0;
  /** Alias retrocompatible de solo lectura para renderizadores (apunta a presentationTick). */
  public get tickCount(): number {
    return this.presentationTick;
  }
  /** Alias retrocompatible de solo lectura (apunta a simulationTick). */
  public get simTick(): number {
    return this.simulationTick;
  }
  public activeMutators: string[] = [];
  public scoreMultiplier = 1;
  public replayProgress = 0;
  public replaySpeed: 1 | 2 = 1;
  public replayLabel = '';
  public ghostState: GhostSample | null = null;
  public ghostActive = false;
  public fpsEstimate = 60;
  public lastEventText = '';
  private lastEventTimer = 0;
  private nextEntityId = 1;
  private wasDrifting = false;
  private wasTurbo = false;
  public driftBonusActive = false;
  public driftGrazes = 0;
  private cannonShotCount = 0;
  private scatterCycle = 0;
  private barrelRespawnTimer = 0;
  private barrelTargetCount = 12;
  private enemyMultiplier = 1;
  public lastHitStopOutcome: HitStopRequestOutcome = 'accepted';
  private demoAngle = 0;

  // Estado del tutorial interactivo de 4 pasos (solo activo en expeditionMode === 'tutorial')
  private tutorialIndex = 0;
  private tutorialDriveDist = 0;
  private tutorialDriftTime = 0;
  private tutorialBarrelBoom = false;
  private tutorialDodgeSawTelegraph = false;
  private tutorialDodgeTimer = 0;
  private tutorialFinished = false;

  constructor(options: FractureSimulationOptions) {
    this.seedString = options.seed;
    this.expeditionMode = options.expeditionMode ?? 'campaign';
    this.biomeId = getBiomeForSector(1).id;
    this.activeMutators = sanitizeMutatorIds(options.activeMutators);
    this.scoreMultiplier = computeScoreMultiplier(this.activeMutators);
    this.reducedMotion = Boolean(options.reducedMotion);
    this.bestScore = options.bestScore ?? 0;
    this.bestWave = options.bestWave ?? 0;
    this.muted = Boolean(options.muted);
    this.onListenerError = options.onListenerError;

    this.world = new World();
    const worldBus = this.world.getEventBus() as unknown as EventBus<FractureEventsMap> | undefined;
    this.eventBus = worldBus ?? new EventBus<FractureEventsMap>();
    const baseSeed = hashSeedToUint32(this.seedString);
    this.gameplayRng = new SeededRandom(baseSeed);
    this.presentationRng = new SeededRandom((baseSeed ^ PRESENTATION_RNG_SALT) >>> 0 || 1);

    registerHitStopOnWorld(this.world);

    this.driftTrailLeft = createTrailComponent({ maxLength: 26, color: FRACTURE_PALETTE.amber, width: 3.5 });
    this.driftTrailRight = createTrailComponent({ maxLength: 26, color: FRACTURE_PALETTE.amber, width: 3.5 });
    this.turboTrail = createTrailComponent({ maxLength: 20, color: FRACTURE_PALETTE.cyan, width: 7 });

    // Pre-asignar pools fijos para evitar GC en hot paths (NFR-001)
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      this.projectiles.push({
        active: false,
        id: 0,
        owner: 'player',
        weapon: 'cannon',
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        vx: 0,
        vy: 0,
        radius: 4,
        damage: 10,
        pierceLeft: 0,
        blastRadius: 0,
        ttl: 0,
        maxTtl: 1,
        hitIds: [],
        targetX: 0,
        targetY: 0,
      });
    }

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.4,
        color: FRACTURE_PALETTE.amber,
        shape: 'circle',
      });
    }

    this.player = this.createPlayerState(options.chassisId, options.weaponId);
    this.generateSector();
    this.spawnWave(1);
  }

  private createPlayerState(chassisId: ChassisId, weaponId: WeaponId): FracturePlayerState {
    const chassis = getChassisSpec(chassisId);
    const weapon = getWeaponSpec(weaponId);
    const hullScale = this.hasMutator('fracture_fragile_hull') ? 0.8 : 1;
    const effectiveMaxHp = Math.max(40, Math.round(chassis.maxHp * hullScale));
    return {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2 + 120,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      angularVel: 0,
      turretAngle: -Math.PI / 2,
      hp: effectiveMaxHp,
      maxHp: effectiveMaxHp,
      turbo: chassis.turboMax,
      turboMax: chassis.turboMax,
      isDrifting: false,
      isTurbo: false,
      slipAngle: 0,
      invulnTimer: 1.0,
      hitFlash: 0,
      fireCooldown: 0,
      muzzleFlash: 0,
      radius: chassis.radius,
      chassis,
      weapon,
    };
  }

  public setListenerErrorHandler(handler?: FractureDiagnosticHandler): void {
    this.onListenerError = handler;
  }

  private reportListenerError(payload: FractureEventPayload, error: unknown): void {
    if (this.onListenerError) {
      try {
        this.onListenerError(payload, error);
        return;
      } catch {
        // Respaldo para no ocultar el fallo si el hook también lanza
      }
    }
    console.warn('[fracture:eventbus] Listener error isolated.', {
      eventType: payload.type,
      error,
    });
  }

  /**
   * F-15: Suscripción recomendada a eventos de gameplay.
   * Envuelve cada listener individualmente para capturar y diagnosticar excepciones
   * antes de que el EventBus central de @arcadekernel/core las descarte en silencio.
   */
  public subscribe(listener: (payload: FractureEventPayload) => void): () => void {
    const wrapped = (payload: FractureEventPayload) => {
      try {
        listener(payload);
      } catch (error) {
        this.reportListenerError(payload, error);
      }
    };
    return this.eventBus.on('fracture', wrapped);
  }

  /**
   * F-15: Emite eventos aislando excepciones de listeners para no interrumpir gameplay,
   * pero reportándolas siempre a un canal de diagnóstico no fatal.
   */
  public emit(payload: FractureEventPayload): void {
    try {
      this.eventBus.emit('fracture', payload);
    } catch (error) {
      this.reportListenerError(payload, error);
    }
  }

  public resetRun(options: FractureSimulationOptions): void {
    this.seedString = options.seed;
    this.expeditionMode = options.expeditionMode ?? 'campaign';
    this.activeMutators = sanitizeMutatorIds(options.activeMutators);
    this.scoreMultiplier = computeScoreMultiplier(this.activeMutators);
    this.reducedMotion = Boolean(options.reducedMotion);
    this.muted = Boolean(options.muted);
    this.bestScore = Math.max(this.bestScore, options.bestScore ?? 0);
    this.bestWave = Math.max(this.bestWave, options.bestWave ?? 0);

    this.world.clear();
    registerHitStopOnWorld(this.world);
    const baseSeed = hashSeedToUint32(this.seedString);
    this.gameplayRng = new SeededRandom(baseSeed);
    this.presentationRng = new SeededRandom((baseSeed ^ PRESENTATION_RNG_SALT) >>> 0 || 1);

    this.obstacles = [];
    this.barrels = [];
    this.pickups = [];
    this.enemies = [];
    this.mines = [];
    this.electricZones = [];
    this.lightningArcs = [];
    this.floatingTexts = [];
    this.blastRings = [];
    this.skidHistory = [];
    this.prevRearLeft = null;
    this.prevRearRight = null;
    clearTrail(this.driftTrailLeft);
    clearTrail(this.driftTrailRight);
    clearTrail(this.turboTrail);

    for (const p of this.projectiles) p.active = false;
    for (const pt of this.particles) pt.active = false;

    this.wave = 1;
    this.sector = 1;
    this.biomeId = getBiomeForSector(1).id;
    this.biomeBannerTimer = this.expeditionMode === 'tutorial' ? 0 : 2.6;
    this.activeRouteName =
      this.expeditionMode === 'tutorial'
        ? getMessages().sim.training
        : getMessages().sim.initialSector;
    this.activeModules = [];
    this.routeChoices = [];
    this.boss = null;
    this.waveBannerTimer = 2.0;
    this.waveClearTimer = 0;
    this.score = 0;
    this.scrap = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.chainDetonations = 0;
    this.elapsedSec = 0;
    this.applicationStep = 0;
    this.presentationTick = 0;
    this.simulationTick = 0;
    this.replayProgress = 0;
    this.replayLabel = '';
    this.ghostState = null;
    this.lastEventText = '';
    this.lastEventTimer = 0;
    this.wasDrifting = false;
    this.wasTurbo = false;
    this.driftBonusActive = false;
    this.driftGrazes = 0;
    this.cannonShotCount = 0;
    this.scatterCycle = 0;
    this.barrelRespawnTimer = 0;
    this.barrelTargetCount = 12;
    this.enemyMultiplier = 1;
    this.lastHitStopOutcome = 'accepted';
    this.nextEntityId = 1;

    this.tutorialIndex = 0;
    this.tutorialDriveDist = 0;
    this.tutorialDriftTime = 0;
    this.tutorialBarrelBoom = false;
    this.tutorialDodgeSawTelegraph = false;
    this.tutorialDodgeTimer = 0;
    this.tutorialFinished = false;

    this.player = this.createPlayerState(options.chassisId, options.weaponId);
    this.camera = { x: this.player.x, y: this.player.y, shake: 0 };

    this.generateSector();
    if (this.expeditionMode === 'tutorial') {
      this.barrels = [];
      this.spawnBarrelCluster(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 110, 3);
      this.spawnBarrelCluster(ARENA_WIDTH / 2 + 230, ARENA_HEIGHT / 2 + 40, 2);
      this.phase = 'PLAYING';
      this.setNotice(getMessages().sim.tutorialNotice1);
    } else {
      this.spawnWave(1);
      this.phase = 'PLAYING';
      this.emit({ type: 'waveStarted', wave: 1 });
      this.setNotice(
        formatText(getMessages().sim.sectorNotice, {
          biome: getLocalizedBiome(getBiomeForSector(1).id).name,
          sector: 1,
        }),
      );
    }
  }

  public continueEndless(): void {
    if (this.phase !== 'VICTORY') return;
    this.expeditionMode = 'endless';
    this.openRouteChoice();
    this.setNotice(getMessages().sim.endlessUnlocked);
  }

  public getTutorialStepState(): TutorialStepState | null {
    if (this.expeditionMode !== 'tutorial') return null;
    const tSteps = getMessages().sim.tutorialSteps;
    const steps: Array<{ title: string; instruction: string; progress: number }> = [
      {
        title: tSteps[0].title,
        instruction: tSteps[0].instruction,
        progress: clamp(this.tutorialDriveDist / 260, 0, 1),
      },
      {
        title: tSteps[1].title,
        instruction: tSteps[1].instruction,
        progress: clamp(this.tutorialDriftTime / 1.1, 0, 1),
      },
      {
        title: tSteps[2].title,
        instruction: tSteps[2].instruction,
        progress: this.tutorialBarrelBoom ? 1 : 0,
      },
      {
        title: tSteps[3].title,
        instruction: tSteps[3].instruction,
        progress: clamp(this.tutorialDodgeTimer / 2.2, 0, 1),
      },
    ];
    const safeIdx = Math.min(steps.length - 1, this.tutorialIndex);
    const cur = steps[safeIdx];
    return {
      index: safeIdx + 1,
      total: steps.length,
      title: cur.title,
      instruction: cur.instruction,
      progress: this.tutorialFinished ? 1 : cur.progress,
      completed: this.tutorialFinished,
    };
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
  }

  public setNotice(text: string): void {
    this.lastEventText = text;
    this.lastEventTimer = 2.4;
  }

  public getCannonShotCount(): number {
    return this.cannonShotCount;
  }

  public getScatterCycle(): number {
    return this.scatterCycle;
  }

  public hasModule(id: SectorModuleId): boolean {
    return this.activeModules.some((m) => m.id === id);
  }

  public hasMutator(id: string): boolean {
    return this.activeMutators.includes(id);
  }

  private addScore(basePoints: number): number {
    const gained = Math.round(basePoints * this.scoreMultiplier);
    this.score += gained;
    return gained;
  }

  /**
   * Construye el snapshot canónico de dominio de Fracture (F-03).
   * Incluye las 4 palabras uint32 reales de gameplayRng.getState() y todas
   * las entidades autoritativas ordenadas por ID (sin falsos WorldSnapshot ECS).
   */
  public getAuthoritativeDomainSnapshot(): FractureDomainSnapshot {
    const p = this.player;
    const rawState = this.gameplayRng.getState();
    const gameplayRngState: [number, number, number, number] = [
      rawState[0] >>> 0,
      rawState[1] >>> 0,
      rawState[2] >>> 0,
      rawState[3] >>> 0,
    ];

    const obstacles = this.obstacles
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((o): [number, number, number, number, number, string] => [
        o.id,
        q(o.x),
        q(o.y),
        q(o.w),
        q(o.h),
        o.kind,
      ]);

    const barrels = this.barrels
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((b): [number, number, number, number, number, number] => [
        b.id,
        q(b.x),
        q(b.y),
        q(b.hp),
        b.destroyed ? 1 : 0,
        q(b.blastRadius),
      ]);

    const enemies = this.enemies
      .slice()
      .sort((a, b) => a.id - b.id)
      .map(
        (
          e,
        ): [
          number,
          string,
          number,
          number,
          number,
          number,
          number,
          number,
          string,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          string,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ] => [
          e.id,
          e.role,
          q(e.x),
          q(e.y),
          q(e.vx),
          q(e.vy),
          q(e.angle, 1000),
          q(e.hp),
          e.state,
          q(e.stateTimer, 1000),
          q(e.telegraphAngle, 1000),
          q(e.telegraphDuration, 1000),
          q(e.targetX),
          q(e.targetY),
          q(e.dodgeCooldown ?? 0, 1000),
          e.patternIndex ?? 0,
          e.aiAttackKind ?? '',
          e.flankSign ?? 1,
          q(e.blockedTimer ?? 0, 1000),
          q(e.stallTimer ?? 0, 1000),
          q(e.unstickTimer ?? 0, 1000),
          q(e.unstickAngle ?? 0, 1000),
          q(e.stunTimer ?? 0, 1000),
          q(e.attackCooldown ?? 0, 1000),
          e.lockOn ? 1 : 0,
          e.hasAttackToken ? 1 : 0,
        ],
      );

    const projectiles = this.projectiles
      .filter((pr) => pr.active)
      .sort((a, b) => a.id - b.id)
      .map((pr): [number, string, string, number, number, number, number, number, number, number, number, number, number, number, number[]] => [
        pr.id,
        pr.owner,
        pr.weapon,
        q(pr.x),
        q(pr.y),
        q(pr.vx),
        q(pr.vy),
        q(pr.damage),
        pr.pierceLeft,
        q(pr.blastRadius),
        q(pr.ttl, 1000),
        q(pr.targetX),
        q(pr.targetY),
        pr.submunition ? 1 : 0,
        pr.hitIds.slice().sort((a, b) => a - b),
      ]);

    const mines = this.mines
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((m): [number, number, number, number, number, number, number] => [
        m.id,
        q(m.x),
        q(m.y),
        q(m.armTimer, 1000),
        m.triggered ? 1 : 0,
        q(m.fuseTimer, 1000),
        q(m.blastRadius),
      ]);

    const electricZones = this.electricZones
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((z): [number, number, number, number, number, number] => [
        z.id,
        q(z.x),
        q(z.y),
        q(z.radius),
        q(z.life, 1000),
        q(z.tickTimer, 1000),
      ]);

    const pickups = this.pickups
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((pk): [number, string, number, number, number, number, number] => [
        pk.id,
        pk.kind,
        q(pk.x),
        q(pk.y),
        q(pk.vx),
        q(pk.vy),
        q(pk.ttl, 1000),
      ]);

    const boss = this.boss
      ? {
          kind: this.boss.kind,
          phase: this.boss.phase,
          x: q(this.boss.x),
          y: q(this.boss.y),
          vx: q(this.boss.vx),
          vy: q(this.boss.vy),
          hp: q(this.boss.hp),
          maxHp: q(this.boss.maxHp),
          state: this.boss.state,
          stateTimer: q(this.boss.stateTimer, 1000),
          summonTimer: q(this.boss.summonTimer, 1000),
          mortarTimer: q(this.boss.mortarTimer, 1000),
          laserAngle: q(this.boss.laserAngle, 1000),
          laserSweepDir: this.boss.laserSweepDir,
          dashTargetX: q(this.boss.dashTargetX),
          dashTargetY: q(this.boss.dashTargetY),
          weakNodes: this.boss.weakNodes.map(
            (n, idx): [number, number, number, number, number] => [
              idx,
              q(n.angle, 1000),
              q(n.hp),
              q(n.maxHp),
              n.destroyed ? 1 : 0,
            ],
          ),
        }
      : null;

    return {
      version: 5,
      simulationTick: this.simulationTick,
      seed: hashSeedToUint32(this.seedString),
      gameplayRngState,
      // REPLAY y PLAYING ejecutan la misma rama de simulación autoritativa
      phase: this.phase === 'REPLAY' ? 'PLAYING' : this.phase,
      sector: this.sector,
      wave: this.wave,
      expeditionMode: this.expeditionMode,
      biomeId: this.biomeId,
      score: this.score,
      scrap: this.scrap,
      combo: this.combo,
      comboTimer: q(this.comboTimer, 1000),
      kills: this.kills,
      chainDetonations: this.chainDetonations,
      elapsedSec: q(this.elapsedSec, 1000),
      waveClearTimer: q(this.waveClearTimer, 1000),
      barrelRespawnTimer: q(this.barrelRespawnTimer, 1000),
      cannonShotCount: this.cannonShotCount,
      scatterCycle: this.scatterCycle,
      driftBonusActive: this.driftBonusActive,
      driftGrazes: this.driftGrazes,
      nextEntityId: this.nextEntityId,
      activeMutators: this.activeMutators.slice().sort(),
      activeModules: this.activeModules.map((m) => m.id).sort(),
      routeChoiceIds: this.routeChoices.map((c) => c.id),
      player: {
        chassisId: p.chassis.id,
        weaponId: p.weapon.id,
        x: q(p.x),
        y: q(p.y),
        vx: q(p.vx),
        vy: q(p.vy),
        angle: q(p.angle, 1000),
        turretAngle: q(p.turretAngle, 1000),
        hp: q(p.hp),
        maxHp: q(p.maxHp),
        turbo: q(p.turbo),
        fireCooldown: q(p.fireCooldown, 1000),
        invulnTimer: q(p.invulnTimer, 1000),
        isDrifting: p.isDrifting,
        isTurbo: p.isTurbo,
        slipAngle: q(p.slipAngle, 1000),
      },
      obstacles,
      barrels,
      enemies,
      projectiles,
      mines,
      electricZones,
      pickups,
      boss,
    };
  }

  /**
   * Hash canónico FNV-1a de 64 bits sobre todo el estado autoritativo y
   * las 4 palabras del estado interno de gameplayRng (F-03).
   */
  public computeDeterministicHash(): string {
    return hashCanonicalString64(JSON.stringify(this.getAuthoritativeDomainSnapshot()));
  }

  private generateSector(): void {
    const cx = ARENA_WIDTH / 2;
    const cy = ARENA_HEIGHT / 2;

    // 4 búnkeres simétricos desplazados con variación determinista
    const quadOffsets = [
      { x: cx - 440, y: cy - 290 },
      { x: cx + 440, y: cy - 290 },
      { x: cx - 440, y: cy + 290 },
      { x: cx + 440, y: cy + 290 },
    ];

    for (const q of quadOffsets) {
      const jitterX = this.gameplayRng.range(-48, 48);
      const jitterY = this.gameplayRng.range(-36, 36);
      const horizontal = this.gameplayRng.nextBoolean();
      const w = horizontal ? this.gameplayRng.range(150, 210) : this.gameplayRng.range(64, 88);
      const h = horizontal ? this.gameplayRng.range(64, 88) : this.gameplayRng.range(150, 210);
      this.obstacles.push({
        id: this.nextEntityId++,
        x: q.x + jitterX - w / 2,
        y: q.y + jitterY - h / 2,
        w,
        h,
        kind: 'bunker',
      });
    }

    // 2 pilares laterales tácticos
    const pillarPositions = [
      { x: cx - 220, y: cy - 40 },
      { x: cx + 220, y: cy - 40 },
    ];
    for (const pp of pillarPositions) {
      const size = this.gameplayRng.range(54, 72);
      this.obstacles.push({
        id: this.nextEntityId++,
        x: pp.x + this.gameplayRng.range(-25, 25) - size / 2,
        y: pp.y + this.gameplayRng.range(-30, 30) - size / 2,
        w: size,
        h: size,
        kind: 'pillar',
      });
    }

    // Grupos de barriles explosivos reactivos para detonaciones en cadena (GDR-001)
    this.spawnBarrelCluster(cx - 320, cy - 150, 3);
    this.spawnBarrelCluster(cx + 320, cy - 150, 3);
    this.spawnBarrelCluster(cx, cy - 260, 2);
    this.spawnBarrelCluster(cx - 560, cy + 80, 2);
    this.spawnBarrelCluster(cx + 560, cy + 80, 2);
  }

  private spawnBarrelCluster(centerX: number, centerY: number, count: number): void {
    const blastScale = this.hasModule('blast_expander') ? 1.22 : 1;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + this.gameplayRng.range(-0.35, 0.35);
      const dist = i === 0 ? 0 : this.gameplayRng.range(42, 68);
      const bx = clamp(centerX + Math.cos(ang) * dist, 140, ARENA_WIDTH - 140);
      const by = clamp(centerY + Math.sin(ang) * dist, 140, ARENA_HEIGHT - 140);
      if (this.pointInsideAnyObstacle(bx, by, 28)) continue;
      this.barrels.push({
        id: this.nextEntityId++,
        x: bx,
        y: by,
        radius: 17,
        blastRadius: Math.round(122 * blastScale),
        hp: 18,
        maxHp: 18,
        destroyed: false,
        flashTimer: 0,
      });
    }
  }

  private spawnWave(waveNum: number): void {
    const drones = 3 + Math.min(7, waveNum * 2);
    const turrets = waveNum >= 1 ? Math.min(4, 1 + Math.floor(waveNum / 2)) : 0;
    const rammers = waveNum >= 2 ? Math.min(3, Math.floor((waveNum + 1) / 2)) : 1;
    const artilleries = waveNum >= 3 ? Math.min(3, Math.floor((waveNum - 1) / 2)) : 0;
    const miners = waveNum >= 2 ? Math.min(2, Math.floor(waveNum / 2)) : 0;
    const shields = waveNum >= 2 ? Math.min(2, Math.floor((waveNum + 1) / 3)) : 0;

    for (let i = 0; i < drones; i++) this.spawnEnemy('drone', waveNum);
    for (let i = 0; i < turrets; i++) this.spawnEnemy('turret', waveNum);
    for (let i = 0; i < rammers; i++) this.spawnEnemy('rammer', waveNum);
    for (let i = 0; i < artilleries; i++) this.spawnEnemy('artillery', waveNum);
    for (let i = 0; i < miners; i++) this.spawnEnemy('miner', waveNum);
    for (let i = 0; i < shields; i++) this.spawnEnemy('shield', waveNum);
  }

  private spawnEnemy(role: EnemyRole, waveNum: number): void {
    let x = 200;
    let y = 200;
    for (let attempt = 0; attempt < 18; attempt++) {
      const edge = this.gameplayRng.rangeInt(0, 3);
      if (edge === 0) {
        x = this.gameplayRng.range(120, ARENA_WIDTH - 120);
        y = this.gameplayRng.range(80, 170);
      } else if (edge === 1) {
        x = this.gameplayRng.range(ARENA_WIDTH - 170, ARENA_WIDTH - 80);
        y = this.gameplayRng.range(120, ARENA_HEIGHT - 120);
      } else if (edge === 2) {
        x = this.gameplayRng.range(120, ARENA_WIDTH - 120);
        y = this.gameplayRng.range(ARENA_HEIGHT - 170, ARENA_HEIGHT - 80);
      } else {
        x = this.gameplayRng.range(80, 170);
        y = this.gameplayRng.range(120, ARENA_HEIGHT - 120);
      }
      const distPlayer = Math.hypot(x - this.player.x, y - this.player.y);
      if (distPlayer > 320 && !this.pointInsideAnyObstacle(x, y, 36)) break;
    }

    const hpScale = 1 + (waveNum - 1) * 0.16;
    const baseHp: Record<EnemyRole, number> = {
      drone: 28,
      turret: 72,
      rammer: 64,
      artillery: 58,
      miner: 54,
      shield: 88,
    };
    const radiusMap: Record<EnemyRole, number> = {
      drone: 14,
      turret: 22,
      rammer: 21,
      artillery: 20,
      miner: 18,
      shield: 22,
    };
    const scoreMap: Record<EnemyRole, number> = {
      drone: 100,
      turret: 240,
      rammer: 220,
      artillery: 280,
      miner: 260,
      shield: 310,
    };

    const enemyMutScale = this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1;
    const maxHp = Math.round(baseHp[role] * hpScale * this.enemyMultiplier * enemyMutScale);
    const enemyId = this.nextEntityId++;
    const flankSign: 1 | -1 = this.gameplayRng.nextBoolean() ? 1 : -1;
    this.enemies.push({
      id: enemyId,
      role,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: Math.atan2(this.player.y - y, this.player.x - x),
      radius: radiusMap[role],
      hp: maxHp,
      maxHp,
      state: 'idle',
      stateTimer: role === 'drone' ? this.gameplayRng.range(0.75, 1.45) : this.gameplayRng.range(0.55, 1.25),
      telegraphDuration: 0.7,
      telegraphAngle: 0,
      targetX: this.player.x,
      targetY: this.player.y,
      hitFlash: 0,
      scoreValue: scoreMap[role],
      shieldArc: role === 'shield' ? DEFAULT_SHIELD_ARC : undefined,
      dodgeCooldown: this.gameplayRng.range(0.25, 0.7),
      patternIndex:
        role === 'turret'
          ? this.gameplayRng.rangeInt(0, Math.min(2, Math.max(0, waveNum - 1)))
          : role === 'artillery'
            ? enemyId % 2
            : 0,
      aiAttackKind: undefined,
      flankSign,
      blockedTimer: 0,
      stallTimer: 0,
      lastPosX: x,
      lastPosY: y,
      unstickTimer: 0,
      unstickAngle: 0,
      stunTimer: 0,
      attackCooldown: this.gameplayRng.range(0.45, 1.2),
      lockOn: false,
      hasAttackToken: false,
    });
  }

  public step(dt: number, input: FractureInput): void {
    const safeDt = Math.min(dt, 0.05);
    this.applicationStep++;
    this.presentationTick++;

    if (this.lastEventTimer > 0) {
      this.lastEventTimer = Math.max(0, this.lastEventTimer - safeDt);
      if (this.lastEventTimer === 0) this.lastEventText = '';
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - safeDt);
    }
    if (this.biomeBannerTimer > 0) {
      this.biomeBannerTimer = Math.max(0, this.biomeBannerTimer - safeDt);
    }

    // Desvanecer arcos eléctricos Tesla visuales
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= safeDt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    // Escena viva de fondo en el menú inicial
    if (this.phase === 'TITLE_MENU') {
      this.demoAngle += safeDt * 0.28;
      const cx = ARENA_WIDTH / 2 + Math.cos(this.demoAngle) * 260;
      const cy = ARENA_HEIGHT / 2 + Math.sin(this.demoAngle * 1.2) * 140;
      this.camera.x += (cx - this.camera.x) * Math.min(1, safeDt * 2.5);
      this.camera.y += (cy - this.camera.y) * Math.min(1, safeDt * 2.5);
      this.player.turretAngle = this.demoAngle * 2.1;
      this.updateParticles(safeDt);
      this.updateBlastRings(safeDt);
      return;
    }

    if (this.phase !== 'PLAYING' && this.phase !== 'REPLAY') {
      this.updateParticles(safeDt);
      this.updateBlastRings(safeDt);
      this.updateFloatingTexts(safeDt);
      return;
    }

    this.simulationTick++;

    // Autoridad temporal única: @arcadekernel/gameplay-kit HitStopSystem en World (F-07)
    this.world.update(safeDt);

    const frozen = isWorldHitStopActive(this.world);
    this.camera.shake = Math.max(0, this.camera.shake - safeDt * 28);

    if (frozen) {
      this.updateParticles(safeDt * 0.25);
      return;
    }

    this.elapsedSec += safeDt;

    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    this.updatePlayer(safeDt, input);
    this.updateProjectiles(safeDt);
    this.updateEnemies(safeDt);
    this.updateMines(safeDt);
    this.updateElectricZones(safeDt);
    this.updateBoss(safeDt);
    this.updatePickups(safeDt);
    this.updateParticles(safeDt);
    this.updateBlastRings(safeDt);
    this.updateFloatingTexts(safeDt);
    this.updateCamera(safeDt, input);

    if (this.expeditionMode === 'tutorial') {
      this.updateTutorial(safeDt);
    }

    // Desvanecimiento suave de marcas de derrape
    for (let i = this.skidHistory.length - 1; i >= 0; i--) {
      this.skidHistory[i].alpha -= safeDt * 0.08;
      if (this.skidHistory[i].alpha <= 0) this.skidHistory.splice(i, 1);
    }
    if (this.skidHistory.length > 260) {
      this.skidHistory.splice(0, this.skidHistory.length - 260);
    }

    // Reponer barriles reactivos si quedan pocos (fuera de tutorial terminado)
    const aliveBarrels = this.barrels.filter((b) => !b.destroyed).length;
    if (this.expeditionMode !== 'tutorial' && aliveBarrels < 4) {
      this.barrelRespawnTimer += safeDt;
      if (this.barrelRespawnTimer > 9) {
        this.barrelRespawnTimer = 0;
        const bx = this.gameplayRng.range(240, ARENA_WIDTH - 240);
        const by = this.gameplayRng.range(200, ARENA_HEIGHT - 200);
        this.spawnBarrelCluster(bx, by, 2);
      }
    }

    // Progresión de sector: encrucijada de 2 rutas bifurcadas (GDR-005)
    if (this.expeditionMode !== 'tutorial' && this.enemies.length === 0 && !this.boss) {
      this.waveClearTimer += safeDt;
      if (this.waveClearTimer > 1.15) {
        this.waveClearTimer = 0;
        this.openRouteChoice();
      }
    }

    for (const b of this.barrels) {
      if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - safeDt);
    }
  }

  private updateTutorial(dt: number): void {
    if (this.tutorialFinished) return;
    const p = this.player;
    const speed = Math.hypot(p.vx, p.vy);

    if (this.tutorialIndex === 0) {
      this.tutorialDriveDist += speed * dt;
      if (this.tutorialDriveDist >= 260) {
        this.tutorialIndex = 1;
        this.setNotice(getMessages().sim.tutorialNotice2);
        this.addFloatingText(p.x, p.y - 36, getMessages().sim.step1Done, FRACTURE_PALETTE.cyan);
      }
    } else if (this.tutorialIndex === 1) {
      if (p.isDrifting && Math.abs(p.slipAngle) > 0.16) {
        this.tutorialDriftTime += dt;
      }
      if (this.tutorialDriftTime >= 1.1) {
        this.tutorialIndex = 2;
        if (this.barrels.filter((b) => !b.destroyed).length === 0) {
          this.spawnBarrelCluster(clamp(p.x + 220, 200, ARENA_WIDTH - 200), clamp(p.y - 90, 200, ARENA_HEIGHT - 200), 3);
        }
        this.setNotice(getMessages().sim.tutorialNotice3);
        this.addFloatingText(p.x, p.y - 36, getMessages().sim.turboCharged, FRACTURE_PALETTE.cyan);
      }
    } else if (this.tutorialIndex === 2) {
      if (this.tutorialBarrelBoom) {
        this.tutorialIndex = 3;
        // Invocar una torreta telegrafiada para enseñar lectura de peligro
        this.enemies = [];
        this.spawnEnemy('turret', 1);
        const t = this.enemies[0];
        if (t) {
          t.x = clamp(p.x + 320, 180, ARENA_WIDTH - 180);
          t.y = clamp(p.y - 160, 180, ARENA_HEIGHT - 180);
          t.hp = 60;
          t.maxHp = 60;
          t.stateTimer = 0.25;
        }
        this.tutorialDodgeSawTelegraph = false;
        this.tutorialDodgeTimer = 0;
        this.setNotice(getMessages().sim.tutorialNotice4);
        this.addFloatingText(p.x, p.y - 36, getMessages().sim.chainActivated, FRACTURE_PALETTE.amber);
      }
    } else if (this.tutorialIndex === 3) {
      if (this.enemies.some((e) => e.state === 'telegraph' || e.state === 'attack')) {
        this.tutorialDodgeSawTelegraph = true;
      }
      if (this.tutorialDodgeSawTelegraph) {
        this.tutorialDodgeTimer += dt;
      }
      if (this.tutorialDodgeTimer >= 2.2 || this.enemies.length === 0) {
        this.tutorialFinished = true;
        this.enemies = [];
        this.setNotice(getMessages().sim.tutorialNoticeDone);
        this.addFloatingText(p.x, p.y - 36, getMessages().sim.trainingDone, FRACTURE_PALETTE.repair);
        this.emit({ type: 'tutorialCompleted', x: p.x, y: p.y });
      }
    }
  }

  private updatePlayer(dt: number, input: FractureInput): void {
    const p = this.player;
    const c = p.chassis;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);

    // Orientación independiente de la torreta (twin-stick real — GDR-003)
    p.turretAngle = Math.atan2(input.aimWorldY - p.y, input.aimWorldX - p.x);

    // Base local del chasis
    const fx = Math.cos(p.angle);
    const fy = Math.sin(p.angle);
    const rx = -fy;
    const ry = fx;

    let vForward = p.vx * fx + p.vy * fy;
    let vLateral = p.vx * rx + p.vy * ry;
    const speed = Math.hypot(p.vx, p.vy);

    // Turbo (Shift) con curva propia por chasis y posible módulo Overdrive
    const hasOverdrive = this.hasModule('overdrive_turbo');
    const minThreshold = c.turboMinThreshold;
    const wantsTurbo = input.turbo && p.turbo > minThreshold && (input.throttle >= 0 || speed > 50);
    p.isTurbo = wantsTurbo;
    if (wantsTurbo) {
      const drain = c.turboDrainRate * (hasOverdrive ? 0.82 : 1);
      p.turbo = Math.max(0, p.turbo - dt * drain);
      if (!this.wasTurbo) {
        this.emit({ type: 'turboStart', x: p.x, y: p.y });
      }
    } else {
      const regen = c.turboRegenRate * (hasOverdrive ? 1.4 : 1);
      p.turbo = Math.min(p.turboMax, p.turbo + dt * regen);
    }
    this.wasTurbo = wantsTurbo;

    // Derrape controlado (Espacio) con velocidad mínima
    const drifting = input.drift && speed > 110;
    p.isDrifting = drifting;
    if (drifting && !this.wasDrifting) {
      this.emit({ type: 'driftStart', x: p.x, y: p.y });
    }
    this.wasDrifting = drifting;

    // Dirección dependiente de velocidad (mitiga ECE-003 localmente)
    const steerScale = clamp(speed / 135, 0, 1);
    const dirSign = vForward >= -20 ? 1 : -1;
    const driftTurnBoost = drifting ? 1.32 : 1.0;
    const targetAngVel = input.steer * c.turnRate * steerScale * driftTurnBoost * dirSign;
    p.angularVel += (targetAngVel - p.angularVel) * Math.min(1, dt * 12);
    p.angle = normalizeAngle(p.angle + p.angularVel * dt);

    // Recalcular ejes con ángulo actualizado
    const nfx = Math.cos(p.angle);
    const nfy = Math.sin(p.angle);
    const nrx = -nfy;
    const nry = nfx;

    // Aceleración diferenciada avance / reversa
    const turboBoost = hasOverdrive ? c.turboPower * 1.12 : c.turboPower;
    const fragileBoost = this.hasMutator('fracture_fragile_hull') ? 1.15 : 1;
    const maxFwd = c.maxSpeed * fragileBoost * (wantsTurbo ? turboBoost : 1);
    if (input.throttle > 0) {
      vForward += input.throttle * c.accel * (wantsTurbo ? 1.45 : 1.0) * dt;
    } else if (input.throttle < 0) {
      if (vForward > 30) {
        // Frenado activo más fuerte que la reversa
        vForward += input.throttle * c.accel * 1.4 * dt;
      } else {
        vForward += input.throttle * c.accel * 0.65 * dt;
      }
    } else {
      // Arrastre longitudinal natural
      vForward *= Math.exp(-2.8 * dt);
    }

    if (wantsTurbo && vForward < maxFwd * 0.85) {
      vForward += c.accel * 0.85 * dt;
    }

    vForward = clamp(vForward, -c.reverseSpeed, maxFwd);

    // Agarre lateral: bajo en derrape para conservar inercia de cola
    const lateralGrip = drifting ? c.driftGrip : c.normalGrip;
    vLateral *= Math.exp(-lateralGrip * dt);

    p.vx = nfx * vForward + nrx * vLateral;
    p.vy = nfy * vForward + nry * vLateral;

    p.slipAngle = speed > 45 ? Math.atan2(vLateral, Math.max(40, Math.abs(vForward))) : 0;

    // Cargar turbo y activar bono ofensivo al derrapar con ángulo significativo
    this.driftBonusActive = drifting && Math.abs(p.slipAngle) > 0.22;
    if (this.driftBonusActive) {
      const driftCharge = c.turboDriftCharge * (this.hasMutator('fracture_hyper_drift') ? 1.25 : 1);
      p.turbo = Math.min(p.turboMax, p.turbo + driftCharge * dt);
    }

    // Integrar posición
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Colisión con límites de la arena (usando reflectVelocity de @arcadekernel/gameplay-kit)
    const pad = p.radius + 26;
    if (p.x < pad) {
      p.x = pad;
      const b = reflectVelocity(p.vx, p.vy, 1, 0);
      p.vx = b.x * 0.45;
      p.vy = b.y * 0.85;
    } else if (p.x > ARENA_WIDTH - pad) {
      p.x = ARENA_WIDTH - pad;
      const b = reflectVelocity(p.vx, p.vy, -1, 0);
      p.vx = b.x * 0.45;
      p.vy = b.y * 0.85;
    }
    if (p.y < pad) {
      p.y = pad;
      const b = reflectVelocity(p.vx, p.vy, 0, 1);
      p.vx = b.x * 0.85;
      p.vy = b.y * 0.45;
    } else if (p.y > ARENA_HEIGHT - pad) {
      p.y = ARENA_HEIGHT - pad;
      const b = reflectVelocity(p.vx, p.vy, 0, -1);
      p.vx = b.x * 0.85;
      p.vy = b.y * 0.45;
    }

    // Colisión contra obstáculos
    for (const obs of this.obstacles) {
      this.resolveCircleRect(p, obs, 0.35);
    }

    // Empuje contra barriles
    for (const b of this.barrels) {
      if (b.destroyed) continue;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const minD = p.radius + b.radius;
      if (d < minD && d > 0.001) {
        if (speed > 260) {
          this.detonateBarrel(b, getMessages().sim.barrelRam);
        } else {
          const nx = dx / d;
          const ny = dy / d;
          p.x += nx * (minD - d);
          p.y += ny * (minD - d);
        }
      }
    }

    // Estelas reales de derrape y turbo
    const rearOffset = -c.radius * 0.82;
    const wheelSpread = c.radius * 0.62;
    const rlX = p.x + nfx * rearOffset + nrx * wheelSpread;
    const rlY = p.y + nfy * rearOffset + nry * wheelSpread;
    const rrX = p.x + nfx * rearOffset - nrx * wheelSpread;
    const rrY = p.y + nfy * rearOffset - nry * wheelSpread;

    if (drifting || Math.abs(p.slipAngle) > 0.34) {
      pushTrailPoint(this.driftTrailLeft, rlX, rlY);
      pushTrailPoint(this.driftTrailRight, rrX, rrY);
      if (this.prevRearLeft && this.prevRearRight) {
        this.skidHistory.push({
          x1: this.prevRearLeft.x,
          y1: this.prevRearLeft.y,
          x2: rlX,
          y2: rlY,
          alpha: 0.62,
        });
        this.skidHistory.push({
          x1: this.prevRearRight.x,
          y1: this.prevRearRight.y,
          x2: rrX,
          y2: rrY,
          alpha: 0.62,
        });
      }
      // Polvo y chispas solarizadas (presentationRng + presentationTick aislados de gameplay)
      if (this.presentationTick % 2 === 0 && !this.reducedMotion) {
        this.spawnParticle(rlX, rlY, -p.vx * 0.15 + this.presentationRng.range(-45, 45), -p.vy * 0.15 + this.presentationRng.range(-45, 45), 4.5, 0.36, FRACTURE_PALETTE.arenaDust, 'circle');
        this.spawnParticle(rrX, rrY, -p.vx * 0.15 + this.presentationRng.range(-45, 45), -p.vy * 0.15 + this.presentationRng.range(-45, 45), 3.2, 0.22, FRACTURE_PALETTE.amber, 'shard');
      }
    } else if (this.driftTrailLeft.count > 0 && this.presentationTick % 3 === 0) {
      // Decaer suavemente la cinta de derrape al recuperar tracción
      this.driftTrailLeft.count = Math.max(0, this.driftTrailLeft.count - 1);
      this.driftTrailRight.count = Math.max(0, this.driftTrailRight.count - 1);
    }

    if (wantsTurbo) {
      const exhaustX = p.x + nfx * (-c.radius - 2);
      const exhaustY = p.y + nfy * (-c.radius - 2);
      pushTrailPoint(this.turboTrail, exhaustX, exhaustY);
      if (this.presentationTick % 2 === 0) {
        this.spawnParticle(exhaustX, exhaustY, -nfx * 160 + this.presentationRng.range(-40, 40), -nfy * 160 + this.presentationRng.range(-40, 40), 5, 0.25, FRACTURE_PALETTE.cyan, 'circle');
      }
    } else if (this.turboTrail.count > 0 && this.presentationTick % 2 === 0) {
      this.turboTrail.count = Math.max(0, this.turboTrail.count - 1);
    }

    this.prevRearLeft = { x: rlX, y: rlY };
    this.prevRearRight = { x: rrX, y: rrY };

    // Disparo twin-stick
    if (input.fire && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const w = p.weapon;
    const rapidMul = this.hasModule('rapid_loader') ? 0.78 : 1;
    const extraPierce = (this.hasModule('pierce_rounds') ? 1 : 0) + (this.hasMutator('fracture_plasma_pierce') ? 1 : 0);
    const blastMul = this.hasModule('blast_expander') ? 1.28 : 1;
    const driftDmgMul = this.driftBonusActive ? 1.2 : 1;

    p.fireCooldown = w.cooldown * rapidMul;
    p.muzzleFlash = 0.08;

    const muzzleDist = p.radius + 14;
    const cosT = Math.cos(p.turretAngle);
    const sinT = Math.sin(p.turretAngle);
    const perpX = -sinT;
    const perpY = cosT;
    const mx = p.x + cosT * muzzleDist;
    const my = p.y + sinT * muzzleDist;

    if (w.id === 'tesla') {
      const bonusJump = this.driftBonusActive ? 1 : 0;
      const dmg = Math.round(w.damage * driftDmgMul);
      this.fireTeslaArc(mx, my, p.turretAngle, dmg, 3 + Math.min(2, extraPierce) + bonusJump);
      if (!this.reducedMotion) this.camera.shake = Math.max(this.camera.shake, 2.2);
      this.spawnParticle(mx, my, cosT * 160, sinT * 160, 6.5, 0.14, FRACTURE_PALETTE.cyanCore, 'circle');
      this.emit({ type: 'playerFired', weapon: w.id, x: mx, y: my });
      return;
    }

    if (w.id === 'cannon') {
      // Ráfaga alterna de doble cañón lateral; cada 3er tiro es de cierre más veloz y preciso
      this.cannonShotCount++;
      const isFinisher = this.cannonShotCount % 3 === 0;
      const lateralOffset = isFinisher ? 0 : (this.cannonShotCount % 2 === 0 ? 5.2 : -5.2);
      const sx = mx + perpX * lateralOffset;
      const sy = my + perpY * lateralOffset;
      const spreadRange = isFinisher ? w.spread * 0.35 : w.spread;
      const shotAngle = p.turretAngle + this.gameplayRng.range(-spreadRange, spreadRange);
      const speedMul = isFinisher ? 1.18 : 1;
      const shotDmg = Math.round(w.damage * driftDmgMul * (isFinisher ? 1.2 : 1));

      this.spawnProjectile({
        owner: 'player',
        weapon: w.id,
        x: sx,
        y: sy,
        vx: Math.cos(shotAngle) * w.projectileSpeed * speedMul,
        vy: Math.sin(shotAngle) * w.projectileSpeed * speedMul,
        radius: isFinisher ? w.projectileRadius * 1.18 : w.projectileRadius,
        damage: shotDmg,
        pierceLeft: w.pierce + extraPierce,
        blastRadius: 0,
        ttl: w.ttl,
        targetX: sx + Math.cos(shotAngle) * 280,
        targetY: sy + Math.sin(shotAngle) * 280,
      });
    } else if (w.id === 'rail') {
      // Lanza de arco: rastro ionizado y perforación extra durante derrape activo
      const shotAngle = p.turretAngle + this.gameplayRng.range(-w.spread, w.spread);
      const driftPierce = this.driftBonusActive ? 1 : 0;
      this.spawnProjectile({
        owner: 'player',
        weapon: w.id,
        x: mx,
        y: my,
        vx: Math.cos(shotAngle) * w.projectileSpeed,
        vy: Math.sin(shotAngle) * w.projectileSpeed,
        radius: this.driftBonusActive ? w.projectileRadius * 1.15 : w.projectileRadius,
        damage: Math.round(w.damage * driftDmgMul),
        pierceLeft: w.pierce + extraPierce + driftPierce,
        blastRadius: 0,
        ttl: w.ttl,
        targetX: mx + Math.cos(shotAngle) * 380,
        targetY: my + Math.sin(shotAngle) * 380,
      });
      if (!this.reducedMotion) {
        for (let k = 1; k <= 3; k++) {
          this.spawnParticle(
            mx + Math.cos(shotAngle) * (k * 16),
            my + Math.sin(shotAngle) * (k * 16),
            Math.cos(shotAngle) * 90 + this.presentationRng.range(-30, 30),
            Math.sin(shotAngle) * 90 + this.presentationRng.range(-30, 30),
            2.8,
            0.16,
            FRACTURE_PALETTE.cyanCore,
            'shard',
          );
        }
      }
    } else if (w.id === 'scatter') {
      // Escopeta de escoria: alterna entre abanico cerrado penetrante y abanico ancho
      this.scatterCycle++;
      const isTight = this.scatterCycle % 2 === 1;
      const effectiveSpread = isTight ? w.spread * 0.62 : w.spread * 1.18;
      const burst = Math.max(1, w.burstCount);
      for (let i = 0; i < burst; i++) {
        const fanOffset =
          ((i / (burst - 1)) - 0.5) * effectiveSpread + this.gameplayRng.range(-0.02, 0.02);
        const shotAngle = p.turretAngle + fanOffset;
        const spdMul = isTight ? this.gameplayRng.range(1.0, 1.12) : this.gameplayRng.range(0.88, 1.02);
        this.spawnProjectile({
          owner: 'player',
          weapon: w.id,
          x: mx,
          y: my,
          vx: Math.cos(shotAngle) * w.projectileSpeed * spdMul,
          vy: Math.sin(shotAngle) * w.projectileSpeed * spdMul,
          radius: isTight ? w.projectileRadius * 1.08 : w.projectileRadius,
          damage: Math.round(w.damage * driftDmgMul * (isTight ? 1.08 : 0.96)),
          pierceLeft: w.pierce + extraPierce + (isTight && i === Math.floor(burst / 2) ? 1 : 0),
          blastRadius: 0,
          ttl: isTight ? w.ttl * 1.08 : w.ttl * 0.94,
          targetX: mx + Math.cos(shotAngle) * 240,
          targetY: my + Math.sin(shotAngle) * 240,
        });
      }
      p.vx -= cosT * (isTight ? 36 : 28);
      p.vy -= sinT * (isTight ? 36 : 28);
    } else {
      // Mortero (y fallback genérico): al detonar libera 3 submuniciones cortas
      const shotAngle = p.turretAngle + this.gameplayRng.range(-w.spread, w.spread);
      this.spawnProjectile({
        owner: 'player',
        weapon: w.id,
        x: mx,
        y: my,
        vx: Math.cos(shotAngle) * w.projectileSpeed,
        vy: Math.sin(shotAngle) * w.projectileSpeed,
        radius: w.projectileRadius,
        damage: Math.round(w.damage * driftDmgMul),
        pierceLeft: w.pierce + extraPierce,
        blastRadius: w.blastRadius > 0 ? Math.round(w.blastRadius * blastMul) : 0,
        ttl: w.ttl,
        targetX: mx + Math.cos(shotAngle) * 280,
        targetY: my + Math.sin(shotAngle) * 280,
        submunition: false,
      });
    }

    // Retroceso visual mínimo de cámara y partículas de boca de cañón
    if (!this.reducedMotion) {
      this.camera.shake = Math.max(
        this.camera.shake,
        w.id === 'rail' ? 5.2 : w.id === 'mortar' ? 4.4 : w.id === 'scatter' ? 3.8 : 1.6,
      );
    }
    this.spawnParticle(
      mx,
      my,
      cosT * 140,
      sinT * 140,
      w.id === 'rail' ? 7 : w.id === 'scatter' ? 6 : 4.5,
      0.12,
      w.id === 'rail' || this.driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot,
      'circle',
    );

    this.emit({ type: 'playerFired', weapon: w.id, x: mx, y: my });
  }

  private spawnMortarSubmunitions(x: number, y: number, baseDamage: number): void {
    const baseAngle = this.gameplayRng.range(0, Math.PI * 2);
    const blastMul = this.hasModule('blast_expander') ? 1.2 : 1;
    for (let k = 0; k < 3; k++) {
      const ang = baseAngle + (Math.PI * 2 * k) / 3 + this.gameplayRng.range(-0.18, 0.18);
      const spd = this.gameplayRng.range(185, 240);
      this.spawnProjectile({
        owner: 'player',
        weapon: 'mortar',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 4.5,
        damage: Math.max(8, Math.round(baseDamage * 0.42)),
        pierceLeft: 0,
        blastRadius: Math.round(48 * blastMul),
        ttl: 0.34,
        targetX: x + Math.cos(ang) * 75,
        targetY: y + Math.sin(ang) * 75,
        submunition: true,
      });
    }
  }

  private fireTeslaArc(mx: number, my: number, angle: number, baseDamage: number, maxJumps: number): void {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const range = 390;
    const hitEnemyIds = new Set<number>();
    const hitBarrelIds = new Set<number>();
    const points: Array<{ x: number; y: number }> = [{ x: mx, y: my }];

    let curX = mx;
    let curY = my;
    let dmg = baseDamage;
    let hitBoss = false;

    for (let jump = 0; jump < maxJumps; jump++) {
      let bestDist = jump === 0 ? range : 210;
      let targetKind: 'enemy' | 'barrel' | 'boss' | null = null;
      let bestEnemy: FractureEnemy | null = null;
      let bestBarrel: FractureBarrel | null = null;

      for (const e of this.enemies) {
        if (hitEnemyIds.has(e.id)) continue;
        const dx = e.x - curX;
        const dy = e.y - curY;
        const d = Math.hypot(dx, dy);
        if (d > bestDist || d < 1) continue;
        if (jump === 0) {
          const align = (dx * dirX + dy * dirY) / d;
          if (align < 0.72) continue;
        }
        bestDist = d;
        targetKind = 'enemy';
        bestEnemy = e;
      }

      for (const b of this.barrels) {
        if (b.destroyed || hitBarrelIds.has(b.id)) continue;
        const dx = b.x - curX;
        const dy = b.y - curY;
        const d = Math.hypot(dx, dy);
        if (d > bestDist || d < 1) continue;
        if (jump === 0) {
          const align = (dx * dirX + dy * dirY) / d;
          if (align < 0.78) continue;
        }
        bestDist = d;
        targetKind = 'barrel';
        bestBarrel = b;
        bestEnemy = null;
      }

      if (this.boss && !hitBoss) {
        const dx = this.boss.x - curX;
        const dy = this.boss.y - curY;
        const d = Math.hypot(dx, dy);
        if (d <= bestDist + this.boss.radius && d > 1) {
          if (jump > 0 || (dx * dirX + dy * dirY) / d >= 0.72) {
            bestDist = d;
            targetKind = 'boss';
            bestEnemy = null;
            bestBarrel = null;
          }
        }
      }

      if (!targetKind) {
        if (jump === 0) {
          points.push({ x: mx + dirX * 260, y: my + dirY * 260 });
        }
        break;
      }

      if (targetKind === 'enemy' && bestEnemy) {
        hitEnemyIds.add(bestEnemy.id);
        curX = bestEnemy.x;
        curY = bestEnemy.y;
        points.push({ x: curX, y: curY });
        // La bobina Tesla ignora escudos frontales
        this.damageEnemy(bestEnemy, Math.round(dmg), 0, 0);
        this.spawnImpactSparks(curX, curY, FRACTURE_PALETTE.cyanCore, 5);
      } else if (targetKind === 'barrel' && bestBarrel) {
        hitBarrelIds.add(bestBarrel.id);
        curX = bestBarrel.x;
        curY = bestBarrel.y;
        points.push({ x: curX, y: curY });
        bestBarrel.hp -= Math.round(dmg);
        bestBarrel.flashTimer = 0.08;
        if (bestBarrel.hp <= 0) this.detonateBarrel(bestBarrel, getMessages().sim.barrelArc);
      } else if (targetKind === 'boss' && this.boss) {
        hitBoss = true;
        curX = this.boss.x;
        curY = this.boss.y;
        points.push({ x: curX, y: curY });
        this.damageBoss(Math.round(dmg));
        this.spawnImpactSparks(curX, curY, FRACTURE_PALETTE.cyanCore, 6);
      }
      dmg *= 0.76;
    }

    // Añadir un quiebre determinista intermedio por segmento para estética eléctrica
    const jagged: Array<{ x: number; y: number }> = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const mxSeg = (a.x + b.x) * 0.5 + this.presentationRng.range(-14, 14);
      const mySeg = (a.y + b.y) * 0.5 + this.presentationRng.range(-14, 14);
      jagged.push({ x: mxSeg, y: mySeg }, b);
    }
    this.lightningArcs.push({ points: jagged, life: 0.14, maxLife: 0.14 });
  }

  private updateProjectiles(dt: number): void {
    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      proj.prevX = proj.x;
      proj.prevY = proj.y;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.ttl -= dt;

      if (
        proj.ttl <= 0 ||
        proj.x < 24 ||
        proj.x > ARENA_WIDTH - 24 ||
        proj.y < 24 ||
        proj.y > ARENA_HEIGHT - 24
      ) {
        if (proj.blastRadius > 0) {
          this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, proj.owner === 'player');
          if (proj.owner === 'player' && proj.weapon === 'mortar' && !proj.submunition) {
            this.spawnMortarSubmunitions(proj.x, proj.y, proj.damage);
          }
        }
        proj.active = false;
        continue;
      }

      // Colisión contra obstáculos sólidos
      let hitWall = false;
      for (const obs of this.obstacles) {
        if (
          proj.x + proj.radius > obs.x &&
          proj.x - proj.radius < obs.x + obs.w &&
          proj.y + proj.radius > obs.y &&
          proj.y - proj.radius < obs.y + obs.h
        ) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        if (proj.blastRadius > 0) {
          this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, proj.owner === 'player');
          if (proj.owner === 'player' && proj.weapon === 'mortar' && !proj.submunition) {
            this.spawnMortarSubmunitions(proj.x, proj.y, proj.damage);
          }
        } else {
          this.spawnImpactSparks(proj.x, proj.y, proj.owner === 'player' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber, 5);
        }
        proj.active = false;
        continue;
      }

      if (proj.owner === 'player') {
        // Barriles reactivos
        let consumed = false;
        for (const b of this.barrels) {
          if (b.destroyed) continue;
          if (Math.hypot(proj.x - b.x, proj.y - b.y) <= proj.radius + b.radius) {
            b.hp -= proj.damage;
            b.flashTimer = 0.08;
            if (b.hp <= 0) {
              this.detonateBarrel(b, getMessages().sim.barrelChain);
            }
            if (proj.blastRadius > 0) {
              this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, true);
              if (proj.weapon === 'mortar' && !proj.submunition) {
                this.spawnMortarSubmunitions(proj.x, proj.y, proj.damage);
              }
              consumed = true;
              break;
            }
            if (proj.pierceLeft <= 0) {
              consumed = true;
              break;
            }
            proj.pierceLeft--;
          }
        }
        if (consumed) {
          proj.active = false;
          continue;
        }

        // Enemigos
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (proj.hitIds.includes(e.id)) continue;
          if (Math.hypot(proj.x - e.x, proj.y - e.y) <= proj.radius + e.radius) {
            proj.hitIds.push(e.id);
            if (proj.blastRadius > 0) {
              this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, true);
              if (proj.weapon === 'mortar' && !proj.submunition) {
                this.spawnMortarSubmunitions(proj.x, proj.y, proj.damage);
              }
              proj.active = false;
              break;
            }
            // Escudo de choque: bloquea impactos frontales sin perforación usando el semiángulo unificado
            if (e.role === 'shield' && e.shieldArc && proj.weapon !== 'rail' && proj.pierceLeft <= 0) {
              const incomingAngle = Math.atan2(proj.y - e.y, proj.x - e.x);
              const diff = Math.abs(normalizeAngle(incomingAngle - e.angle));
              if (diff <= getShieldHalfArc(e.shieldArc)) {
                this.spawnImpactSparks(proj.x, proj.y, FRACTURE_PALETTE.cyanCore, 5);
                this.addFloatingText(e.x, e.y - e.radius - 10, getMessages().sim.blocked, FRACTURE_PALETTE.trimSteel);
                this.emit({ type: 'shieldDeflect', x: proj.x, y: proj.y });
                proj.active = false;
                break;
              }
            }
            this.damageEnemy(e, proj.damage, proj.vx * 0.1, proj.vy * 0.1);
            this.spawnImpactSparks(proj.x, proj.y, proj.weapon === 'rail' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber, 6);
            if (proj.pierceLeft <= 0) {
              proj.active = false;
              break;
            }
            proj.pierceLeft--;
          }
        }

        // Jefe del sector y nodos vulnerables destructibles (Soberano de Escoria Mk-V)
        if (proj.active && this.boss) {
          let hitNode = false;
          if (this.boss.weakNodes.length > 0) {
            for (const node of this.boss.weakNodes) {
              if (node.destroyed) continue;
              const nx = this.boss.x + Math.cos(node.angle) * (this.boss.radius + 14);
              const ny = this.boss.y + Math.sin(node.angle) * (this.boss.radius + 14);
              if (Math.hypot(proj.x - nx, proj.y - ny) <= proj.radius + 15) {
                this.damageBossWeakNode(node, proj.damage);
                this.spawnImpactSparks(nx, ny, FRACTURE_PALETTE.cyanCore, 8);
                hitNode = true;
                if (proj.pierceLeft <= 0) {
                  proj.active = false;
                } else {
                  proj.pierceLeft--;
                }
                break;
              }
            }
          }
          if (!hitNode && proj.active && !proj.hitIds.includes(this.boss.id)) {
            if (Math.hypot(proj.x - this.boss.x, proj.y - this.boss.y) <= proj.radius + this.boss.radius) {
              proj.hitIds.push(this.boss.id);
              if (proj.blastRadius > 0) {
                this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, true);
                if (proj.weapon === 'mortar' && !proj.submunition) {
                  this.spawnMortarSubmunitions(proj.x, proj.y, proj.damage);
                }
                proj.active = false;
              } else {
                this.damageBoss(proj.damage);
                this.spawnImpactSparks(proj.x, proj.y, proj.weapon === 'rail' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber, 7);
                if (proj.pierceLeft <= 0) {
                  proj.active = false;
                } else {
                  proj.pierceLeft--;
                }
              }
            }
          }
        }
      } else {
        // Proyectil enemigo contra jugador
        if (proj.weapon === 'enemy_mortar') {
          if (proj.ttl <= 0.05 || Math.hypot(proj.x - proj.targetX, proj.y - proj.targetY) < 16) {
            this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, false);
            proj.active = false;
          }
        } else if (Math.hypot(proj.x - this.player.x, proj.y - this.player.y) <= proj.radius + this.player.radius) {
          this.damagePlayer(proj.damage);
          this.spawnImpactSparks(proj.x, proj.y, FRACTURE_PALETTE.rust, 8);
          proj.active = false;
        }
      }
    }
  }

  private segmentIntersectsRect(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rect: FractureObstacle,
    pad = 0,
  ): boolean {
    return intersectSegmentRectT(x1, y1, x2, y2, rect, pad) !== null;
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number, pad = 2): boolean {
    for (const obs of this.obstacles) {
      if (this.segmentIntersectsRect(x1, y1, x2, y2, obs, pad)) return false;
    }
    return true;
  }

  private applyBarrelAvoidance(e: FractureEnemy, desiredAngle: number): number {
    let avoidX = 0;
    let avoidY = 0;
    for (const b of this.barrels) {
      if (b.destroyed) continue;
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const d = Math.hypot(dx, dy);
      const safeR = e.radius + b.radius + 58;
      if (d < safeR && d > 0.001) {
        const w = (safeR - d) / safeR;
        avoidX += (dx / d) * w;
        avoidY += (dy / d) * w;
      }
    }
    if (avoidX === 0 && avoidY === 0) return desiredAngle;
    const blendX = Math.cos(desiredAngle) + avoidX * 1.15;
    const blendY = Math.sin(desiredAngle) + avoidY * 1.15;
    if (Math.hypot(blendX, blendY) < 0.001) return desiredAngle;
    return Math.atan2(blendY, blendX);
  }

  private computeObstacleAwareAngle(e: FractureEnemy, desiredAngle: number, probeDist: number): number {
    const biased = this.applyBarrelAvoidance(e, desiredAngle);
    const candidates = [0, 0.55, -0.55, 1.05, -1.05, 1.55, -1.55, Math.PI];
    const margin = e.radius + 18;
    for (const offset of candidates) {
      const a = biased + offset;
      const px = e.x + Math.cos(a) * probeDist;
      const py = e.y + Math.sin(a) * probeDist;
      if (px < margin || px > ARENA_WIDTH - margin || py < margin || py > ARENA_HEIGHT - margin) {
        continue;
      }
      if (!this.pointInsideAnyObstacle(px, py, e.radius + 10)) {
        return a;
      }
    }
    return biased;
  }

  private applyStallRecovery(
    e: FractureEnemy,
    desiredAngle: number,
    wantsToMove: boolean,
    dirToPlayer: number,
    dt: number,
  ): number {
    if ((e.unstickTimer ?? 0) > 0) {
      e.unstickTimer = Math.max(0, (e.unstickTimer ?? 0) - dt);
      e.lastPosX = e.x;
      e.lastPosY = e.y;
      return this.computeObstacleAwareAngle(e, e.unstickAngle ?? desiredAngle, 86);
    }

    if (!wantsToMove) {
      e.stallTimer = 0;
      e.lastPosX = e.x;
      e.lastPosY = e.y;
      return this.computeObstacleAwareAngle(e, desiredAngle, 82);
    }

    const lastX = e.lastPosX ?? e.x;
    const lastY = e.lastPosY ?? e.y;
    const moved = Math.hypot(e.x - lastX, e.y - lastY);
    if (moved < 8) {
      e.stallTimer = (e.stallTimer ?? 0) + dt;
    } else {
      e.stallTimer = Math.max(0, (e.stallTimer ?? 0) - dt * 1.5);
      e.lastPosX = e.x;
      e.lastPosY = e.y;
    }

    if ((e.stallTimer ?? 0) >= 0.6) {
      const sign: 1 | -1 = e.flankSign ?? (e.id % 2 === 0 ? 1 : -1);
      e.flankSign = (sign === 1 ? -1 : 1) as 1 | -1;
      e.unstickAngle = dirToPlayer + sign * 1.48;
      e.unstickTimer = 0.75;
      e.stallTimer = 0;
      e.lastPosX = e.x;
      e.lastPosY = e.y;
      return this.computeObstacleAwareAngle(e, e.unstickAngle, 88);
    }

    return this.computeObstacleAwareAngle(e, desiredAngle, 82);
  }

  private applyAgileDodge(e: FractureEnemy, dt: number): void {
    e.dodgeCooldown = Math.max(0, (e.dodgeCooldown ?? 0) - dt);
    if (e.dodgeCooldown > 0) return;

    let bestDist = 210;
    let dodgeX = 0;
    let dodgeY = 0;
    for (const proj of this.projectiles) {
      if (!proj.active || proj.owner !== 'player') continue;
      const pSpd = Math.hypot(proj.vx, proj.vy);
      if (pSpd < 120) continue;
      const relX = e.x - proj.x;
      const relY = e.y - proj.y;
      const d = Math.hypot(relX, relY);
      if (d > bestDist || d < 8) continue;
      const dirX = proj.vx / pSpd;
      const dirY = proj.vy / pSpd;
      const forwardDot = relX * dirX + relY * dirY;
      if (forwardDot <= 0) continue;
      const perpDist = relX * -dirY + relY * dirX;
      if (Math.abs(perpDist) > e.radius + 36) continue;
      bestDist = d;
      const side = perpDist >= 0 ? 1 : -1;
      dodgeX = -dirY * side;
      dodgeY = dirX * side;
    }

    if (dodgeX !== 0 || dodgeY !== 0) {
      const impulse = e.role === 'drone' ? 132 : e.role === 'miner' ? 102 : 112;
      e.vx += dodgeX * impulse;
      e.vy += dodgeY * impulse;
      e.dodgeCooldown = e.role === 'drone' ? 0.85 : 1.15;
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const playerSpeed = Math.hypot(p.vx, p.vy);
    const enemySpdMul = this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1;
    // #15 Presión de cierre: cuando quedan <= 2 hostiles sin jefe, reducimos enfriamientos
    const pressureMul = this.enemies.length <= 2 && !this.boss ? 0.78 : 1;

    // #9 Flanqueo de pinza: ranuras angulares + signos alternos para drones y arietes
    const droneSlots = new Map<number, number>();
    const activeDrones = this.enemies
      .filter((en) => en.role === 'drone')
      .sort(
        (a, b) =>
          Math.atan2(a.y - p.y, a.x - p.x) - Math.atan2(b.y - p.y, b.x - p.x) || a.id - b.id,
      );
    if (activeDrones.length > 0) {
      const anchorAng = Math.atan2(activeDrones[0].y - p.y, activeDrones[0].x - p.x);
      for (let idx = 0; idx < activeDrones.length; idx++) {
        droneSlots.set(activeDrones[idx].id, anchorAng + (Math.PI * 2 * idx) / activeDrones.length);
        activeDrones[idx].flankSign = idx % 2 === 0 ? 1 : -1;
      }
    }

    const activeRammers = this.enemies
      .filter((en) => en.role === 'rammer')
      .sort((a, b) => a.id - b.id);
    for (let idx = 0; idx < activeRammers.length; idx++) {
      activeRammers[idx].flankSign = idx % 2 === 0 ? 1 : -1;
    }

    // #8 Director de fichas de ataque: agresivo pero justo (máx. 2 pesados + 2 drones a la vez)
    const tokenSet = new Set<number>();
    if (this.enemies.length <= 2 && !this.boss) {
      for (const en of this.enemies) tokenSet.add(en.id);
    } else {
      const maxHeavy = 2;
      const maxDrone = 2;
      let activeHeavy = 0;
      let activeDrone = 0;
      for (const en of this.enemies) {
        if (en.state === 'telegraph' || en.state === 'attack') {
          tokenSet.add(en.id);
          if (en.role === 'drone') activeDrone++;
          else if (en.role !== 'miner') activeHeavy++;
        }
      }
      const heavyCandidates = this.enemies
        .filter((en) => en.role !== 'drone' && en.role !== 'miner' && en.state === 'idle')
        .sort((a, b) => a.stateTimer - b.stateTimer || a.id - b.id);
      for (const cand of heavyCandidates) {
        if (activeHeavy >= maxHeavy) break;
        if (cand.stateTimer <= 0.15) {
          tokenSet.add(cand.id);
          activeHeavy++;
        }
      }
      const droneCandidates = this.enemies
        .filter((en) => en.role === 'drone' && en.state === 'idle')
        .sort((a, b) => (a.attackCooldown ?? 0) - (b.attackCooldown ?? 0) || a.id - b.id);
      for (const cand of droneCandidates) {
        if (activeDrone >= maxDrone) break;
        if ((cand.attackCooldown ?? 0) <= 0.15) {
          tokenSet.add(cand.id);
          activeDrone++;
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const hasToken = tokenSet.has(e.id);
      e.hasAttackToken = hasToken;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const dirToPlayer = Math.atan2(dy, dx);
      const hasLoS = this.hasLineOfSight(e.x, e.y, p.x, p.y, 4);
      e.blockedTimer = hasLoS ? Math.max(0, (e.blockedTimer ?? 0) - dt * 1.4) : (e.blockedTimer ?? 0) + dt;
      e.attackCooldown = Math.max(0, (e.attackCooldown ?? 0) - dt);

      if (e.role === 'drone') {
        const speed = (162 + Math.min(72, this.wave * 8)) * enemySpdMul;
        const slotAng = droneSlots.get(e.id);
        const flankSign = e.flankSign ?? 1;
        e.stateTimer -= dt;

        if (e.state === 'idle') {
          let rawAng = dirToPlayer;
          if (slotAng !== undefined && activeDrones.length >= 2) {
            const desiredRing = dist > 260 ? Math.max(150, dist - 140) : 148;
            const targetX = p.x + Math.cos(slotAng) * desiredRing;
            const targetY = p.y + Math.sin(slotAng) * desiredRing;
            rawAng = Math.atan2(targetY - e.y, targetX - e.x);
          } else {
            const angSweep = Math.sin(this.elapsedSec * 1.25 + e.id) * 0.45 * flankSign;
            rawAng = dirToPlayer + angSweep;
          }
          const steerAng = this.applyStallRecovery(e, rawAng, true, dirToPlayer, dt);
          e.vx += (Math.cos(steerAng) * speed - e.vx) * Math.min(1, dt * 4.4);
          e.vy += (Math.sin(steerAng) * speed - e.vy) * Math.min(1, dt * 4.4);
          this.applyAgileDodge(e, dt);
          e.angle = dirToPlayer;

          // #1 Embestida telegrafiada o #2 ráfaga corta de respaldo si lleva rato bloqueado/lejos
          if (hasToken && (e.attackCooldown ?? 0) <= 0) {
            if (dist < 260 && hasLoS) {
              e.state = 'telegraph';
              e.aiAttackKind = 'dive';
              e.telegraphDuration = 0.42;
              e.stateTimer = e.telegraphDuration;
              e.telegraphAngle = dirToPlayer;
              e.vx *= 0.25;
              e.vy *= 0.25;
              this.emit({ type: 'enemyTelegraph', role: 'drone', x: e.x, y: e.y });
            } else if (hasLoS && ((e.blockedTimer ?? 0) >= 0.4 || (dist >= 240 && dist <= 620))) {
              e.state = 'telegraph';
              e.aiAttackKind = 'bolt';
              e.telegraphDuration = 0.38;
              e.stateTimer = e.telegraphDuration;
              e.telegraphAngle = computeLeadAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 460);
              e.vx *= 0.35;
              e.vy *= 0.35;
              this.emit({ type: 'enemyTelegraph', role: 'drone', x: e.x, y: e.y });
            }
          }
        } else if (e.state === 'telegraph') {
          e.vx *= 0.84;
          e.vy *= 0.84;
          if (e.aiAttackKind === 'dive') {
            if (e.stateTimer > 0.14) {
              const diff = normalizeAngle(dirToPlayer - e.telegraphAngle);
              e.telegraphAngle = normalizeAngle(e.telegraphAngle + clamp(diff, -dt * 2.4, dt * 2.4));
            }
            e.angle = e.telegraphAngle;
            if (e.stateTimer <= 0) {
              e.state = 'attack';
              e.stateTimer = 0.36;
              e.vx = Math.cos(e.telegraphAngle) * 430 * enemySpdMul;
              e.vy = Math.sin(e.telegraphAngle) * 430 * enemySpdMul;
            }
          } else {
            e.angle = e.telegraphAngle;
            if (e.stateTimer <= 0) {
              const a = e.telegraphAngle;
              this.spawnProjectile({
                owner: 'enemy',
                weapon: 'enemy_bolt',
                x: e.x + Math.cos(a) * 18,
                y: e.y + Math.sin(a) * 18,
                vx: Math.cos(a) * 460,
                vy: Math.sin(a) * 460,
                radius: 4.5,
                damage: 8,
                pierceLeft: 0,
                blastRadius: 0,
                ttl: 1.5,
                targetX: p.x,
                targetY: p.y,
              });
              e.state = 'recover';
              e.stateTimer = 0.35;
              e.attackCooldown = 2.0 * pressureMul;
              e.aiAttackKind = undefined;
            }
          }
        } else if (e.state === 'attack') {
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = 2.15 * pressureMul;
          }
        } else {
          // recover
          e.vx *= 0.9;
          e.vy *= 0.9;
          this.applyAgileDodge(e, dt);
          e.angle = dirToPlayer;
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.aiAttackKind = undefined;
            e.stateTimer = 0.2;
          }
        }
      } else if (e.role === 'turret') {
        // #14 Seguimiento progresivo con lock-on final + #4/#6 reposición lateral sin LoS
        e.stateTimer -= dt;
        const patternCount = this.wave >= 3 ? 3 : this.wave >= 2 ? 2 : 1;
        const curPattern = (e.patternIndex ?? 0) % patternCount;
        const shotSpeed = curPattern === 2 ? 640 : 520;
        const leadAng = computeLeadAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, shotSpeed);

        if (e.state === 'idle') {
          const needsReposition = !hasLoS || dist > 780;
          if (needsReposition) {
            const strafeAng = hasLoS ? dirToPlayer : dirToPlayer + (e.flankSign ?? 1) * 1.15;
            const moveAng = this.applyStallRecovery(e, strafeAng, true, dirToPlayer, dt);
            const creepSpd = 58 * enemySpdMul;
            e.vx += (Math.cos(moveAng) * creepSpd - e.vx) * Math.min(1, dt * 3.2);
            e.vy += (Math.sin(moveAng) * creepSpd - e.vy) * Math.min(1, dt * 3.2);
          } else {
            e.vx *= 0.8;
            e.vy *= 0.8;
            e.lastPosX = e.x;
            e.lastPosY = e.y;
          }
          e.angle = leadAng;
          e.lockOn = false;
          if (e.stateTimer <= 0 && hasToken && hasLoS && dist < 820) {
            e.state = 'telegraph';
            e.aiAttackKind = 'burst';
            e.telegraphDuration = curPattern === 2 ? 0.62 : curPattern === 1 ? 0.86 : 0.75;
            e.stateTimer = e.telegraphDuration;
            e.telegraphAngle = leadAng;
            e.vx *= 0.25;
            e.vy *= 0.25;
            this.emit({ type: 'enemyTelegraph', role: 'turret', x: e.x, y: e.y });
          }
        } else if (e.state === 'telegraph') {
          e.vx *= 0.8;
          e.vy *= 0.8;
          if (e.stateTimer > 0.22) {
            const diff = normalizeAngle(leadAng - e.telegraphAngle);
            e.telegraphAngle = normalizeAngle(e.telegraphAngle + clamp(diff, -dt * 1.15, dt * 1.15));
            e.lockOn = false;
          } else {
            e.lockOn = true;
          }
          e.angle = e.telegraphAngle;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.25;
            e.lockOn = false;
            const offsets = getTurretPatternOffsets(curPattern, this.wave);
            for (const off of offsets) {
              const a = e.telegraphAngle + off;
              this.spawnProjectile({
                owner: 'enemy',
                weapon: 'enemy_bolt',
                x: e.x + Math.cos(a) * 26,
                y: e.y + Math.sin(a) * 26,
                vx: Math.cos(a) * shotSpeed,
                vy: Math.sin(a) * shotSpeed,
                radius: curPattern === 2 ? 5 : 5.5,
                damage: curPattern === 1 ? 9 : curPattern === 2 ? 13 : 11,
                pierceLeft: 0,
                blastRadius: 0,
                ttl: 1.9,
                targetX: p.x,
                targetY: p.y,
              });
            }
            e.patternIndex = (curPattern + 1) % patternCount;
          }
        } else {
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.aiAttackKind = undefined;
            e.stateTimer = 1.48 * pressureMul;
          }
        }
      } else if (e.role === 'rammer') {
        e.stateTimer -= dt;
        if (e.state === 'stun') {
          e.stunTimer = Math.max(0, (e.stunTimer ?? e.stateTimer) - dt);
          e.vx *= 0.86;
          e.vy *= 0.86;
          if (e.stateTimer <= 0 || (e.stunTimer ?? 0) <= 0) {
            e.state = 'idle';
            e.aiAttackKind = undefined;
            e.stunTimer = 0;
            e.stateTimer = 0.65 * pressureMul;
          }
        } else if (e.state === 'idle') {
          // #4/#5/#9 Persecución activa con flanqueo y evasión de obstáculos
          const flankOffset = dist > 230 ? (e.flankSign ?? 1) * 0.34 : 0;
          const steerAng = this.applyStallRecovery(e, dirToPlayer + flankOffset, true, dirToPlayer, dt);
          const approachSpeed = (dist > 560 ? 148 : 118) * enemySpdMul;
          e.vx += (Math.cos(steerAng) * approachSpeed - e.vx) * Math.min(1, dt * 3.4);
          e.vy += (Math.sin(steerAng) * approachSpeed - e.vy) * Math.min(1, dt * 3.4);
          this.applyAgileDodge(e, dt);
          e.angle = dirToPlayer;
          if (e.stateTimer <= 0 && hasToken && dist < 640 && hasLoS) {
            e.state = 'telegraph';
            e.aiAttackKind = 'charge';
            e.telegraphDuration = 0.68;
            e.stateTimer = e.telegraphDuration;
            e.telegraphAngle = dirToPlayer;
            e.vx *= 0.2;
            e.vy *= 0.2;
            this.emit({ type: 'enemyTelegraph', role: 'rammer', x: e.x, y: e.y });
          }
        } else if (e.state === 'telegraph') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          e.angle = e.telegraphAngle;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.62;
            e.vx = Math.cos(e.telegraphAngle) * 540;
            e.vy = Math.sin(e.telegraphAngle) * 540;
          }
        } else if (e.state === 'attack') {
          if (this.presentationTick % 2 === 0 && !this.reducedMotion) {
            this.spawnParticle(e.x, e.y, -e.vx * 0.2, -e.vy * 0.2, 5, 0.25, FRACTURE_PALETTE.amber, 'circle');
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.78 * pressureMul;
          }
        } else {
          e.vx *= 0.9;
          e.vy *= 0.9;
          this.applyAgileDodge(e, dt);
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.aiAttackKind = undefined;
            e.stateTimer = 0.75 * pressureMul;
          }
        }
      } else if (e.role === 'artillery') {
        // #4/#5/#10 Mantiene rango ideal y avanza si queda lejos
        const desiredDist = 420;
        const artSpd = 104 * enemySpdMul;
        let rawAng = dirToPlayer;
        let moveMul = 0;
        if (dist > desiredDist + 40) {
          rawAng = dirToPlayer;
          moveMul = dist > 860 ? 1.25 : 1;
        } else if (dist < desiredDist - 40) {
          rawAng = dirToPlayer + Math.PI;
          moveMul = 0.95;
        } else {
          rawAng = dirToPlayer + (e.id % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          moveMul = 0.58;
        }
        if (moveMul > 0) {
          const safeAng = this.applyStallRecovery(e, rawAng, true, dirToPlayer, dt);
          e.vx += (Math.cos(safeAng) * artSpd * moveMul - e.vx) * Math.min(1, dt * 3.4);
          e.vy += (Math.sin(safeAng) * artSpd * moveMul - e.vy) * Math.min(1, dt * 3.4);
        } else {
          e.vx *= 0.9;
          e.vy *= 0.9;
        }
        e.angle = dirToPlayer;
        e.stateTimer -= dt;
        if (e.state === 'idle' && e.stateTimer <= 0 && hasToken && dist < 880) {
          e.state = 'telegraph';
          e.telegraphDuration = 0.9;
          e.stateTimer = e.telegraphDuration;
          // #13 Alternar predicción directa y cierre de salida de derrape
          const pat = (e.patternIndex ?? 0) % 2;
          let tx = p.x + p.vx * 0.42;
          let ty = p.y + p.vy * 0.42;
          if (pat === 1 && playerSpeed > 110) {
            const velAng = Math.atan2(p.vy, p.vx);
            const slipSign = p.slipAngle >= 0 ? 1 : -1;
            const exitAng = velAng + (p.isDrifting ? slipSign * 0.42 : 0);
            tx = p.x + Math.cos(exitAng) * clamp(playerSpeed * 0.62, 70, 210);
            ty = p.y + Math.sin(exitAng) * clamp(playerSpeed * 0.62, 70, 210);
          }
          e.targetX = clamp(tx, 100, ARENA_WIDTH - 100);
          e.targetY = clamp(ty, 100, ARENA_HEIGHT - 100);
          e.patternIndex = (pat + 1) % 2;
          this.emit({ type: 'enemyTelegraph', role: 'artillery', x: e.x, y: e.y });
        } else if (e.state === 'telegraph' && e.stateTimer <= 0) {
          const flightTime = 0.72;
          this.spawnProjectile({
            owner: 'enemy',
            weapon: 'enemy_mortar',
            x: e.x,
            y: e.y,
            vx: (e.targetX - e.x) / flightTime,
            vy: (e.targetY - e.y) / flightTime,
            radius: 7,
            damage: 18,
            pierceLeft: 0,
            blastRadius: 78,
            ttl: flightTime,
            targetX: e.targetX,
            targetY: e.targetY,
          });
          e.state = 'idle';
          e.stateTimer = 2.15 * pressureMul;
        }
      } else if (e.role === 'miner') {
        // #3/#5/#7 Minador: orbita con evasión de obstáculos y siempre tiene acción de respaldo
        const orbitAngle = dirToPlayer + (e.flankSign ?? 1) * 1.1;
        const rawAng = dist < 210 ? dirToPlayer + Math.PI : dist > 420 ? dirToPlayer : orbitAngle;
        const steerAng = this.applyStallRecovery(e, rawAng, true, dirToPlayer, dt);
        const speed = 116 * enemySpdMul;
        e.vx += (Math.cos(steerAng) * speed - e.vx) * Math.min(1, dt * 3.5);
        e.vy += (Math.sin(steerAng) * speed - e.vy) * Math.min(1, dt * 3.5);
        this.applyAgileDodge(e, dt);
        e.angle = Math.atan2(e.vy, e.vx);
        e.stateTimer -= dt;

        if (e.state === 'idle' && e.stateTimer <= 0) {
          e.state = 'telegraph';
          e.aiAttackKind = 'mine';
          e.telegraphDuration = 0.36;
          e.stateTimer = e.telegraphDuration;
          e.telegraphAngle = dirToPlayer;
          this.emit({ type: 'enemyTelegraph', role: 'miner', x: e.x, y: e.y });
        } else if (e.state === 'telegraph' && e.stateTimer <= 0) {
          const isFallback = this.mines.length >= 14 || dist < 240;
          if (this.mines.length >= 16) {
            this.mines.shift();
          }
          let mx = e.x;
          let my = e.y;
          if (isFallback) {
            const leadDist = clamp(dist * 0.48, 56, 175);
            const aimX = p.x + p.vx * 0.28 - e.x;
            const aimY = p.y + p.vy * 0.28 - e.y;
            const aimAng = Math.atan2(aimY, aimX);
            mx = clamp(e.x + Math.cos(aimAng) * leadDist, 90, ARENA_WIDTH - 90);
            my = clamp(e.y + Math.sin(aimAng) * leadDist, 90, ARENA_HEIGHT - 90);
            if (this.pointInsideAnyObstacle(mx, my, 18)) {
              mx = e.x;
              my = e.y;
            }
          }
          this.mines.push({
            id: this.nextEntityId++,
            x: mx,
            y: my,
            radius: 13,
            blastRadius: isFallback ? 86 : 92,
            armTimer: isFallback ? 0.38 : 0.72,
            fuseTimer: isFallback ? 0.55 : 0.65,
            maxFuse: isFallback ? 0.55 : 0.65,
            triggered: false,
            ttl: isFallback ? 9 : 13,
          });
          this.emit({ type: 'mineDeployed', x: mx, y: my });
          e.state = 'idle';
          e.aiAttackKind = undefined;
          e.stateTimer = (isFallback ? 2.4 : 2.85) * pressureMul;
        }
      } else if (e.role === 'shield') {
        // #12 Escudo táctico: avance con obstáculos + embestida corta o abanico ancho
        e.stateTimer -= dt;
        const turnRate = e.state === 'telegraph' ? 1.05 : 1.7;
        if (e.state !== 'attack') {
          const diff = normalizeAngle(dirToPlayer - e.angle);
          e.angle = normalizeAngle(e.angle + clamp(diff, -dt * turnRate, dt * turnRate));
        }

        if (e.state === 'idle') {
          const rawAng = !hasLoS ? dirToPlayer + (e.flankSign ?? 1) * 0.95 : dirToPlayer;
          const steerAng = this.applyStallRecovery(e, rawAng, dist > 130 || !hasLoS, dirToPlayer, dt);
          const approachSpd = (dist > 480 ? 128 : dist > 150 ? 104 : 42) * enemySpdMul;
          e.vx += (Math.cos(steerAng) * approachSpd - e.vx) * Math.min(1, dt * 3.1);
          e.vy += (Math.sin(steerAng) * approachSpd - e.vy) * Math.min(1, dt * 3.1);
          if (e.stateTimer <= 0 && hasToken && hasLoS && dist < 500) {
            e.state = 'telegraph';
            e.aiAttackKind = dist < 250 ? 'lunge' : 'burst';
            e.telegraphDuration = e.aiAttackKind === 'lunge' ? 0.56 : 0.62;
            e.stateTimer = e.telegraphDuration;
            e.telegraphAngle = e.angle;
            this.emit({ type: 'enemyTelegraph', role: 'shield', x: e.x, y: e.y });
          }
        } else if (e.state === 'telegraph') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          e.telegraphAngle = e.angle;
          if (e.stateTimer <= 0) {
            if (e.aiAttackKind === 'lunge') {
              e.state = 'attack';
              e.stateTimer = 0.28;
              e.vx = Math.cos(e.angle) * 320 * enemySpdMul;
              e.vy = Math.sin(e.angle) * 320 * enemySpdMul;
              for (const off of [-0.32, 0, 0.32]) {
                const a = e.angle + off;
                this.spawnProjectile({
                  owner: 'enemy',
                  weapon: 'enemy_bolt',
                  x: e.x + Math.cos(a) * 24,
                  y: e.y + Math.sin(a) * 24,
                  vx: Math.cos(a) * 430,
                  vy: Math.sin(a) * 430,
                  radius: 5.5,
                  damage: 10,
                  pierceLeft: 0,
                  blastRadius: 0,
                  ttl: 1.4,
                  targetX: p.x,
                  targetY: p.y,
                });
              }
            } else {
              e.state = 'idle';
              e.aiAttackKind = undefined;
              e.stateTimer = 1.95 * pressureMul;
              for (const off of [-0.26, 0, 0.26]) {
                const a = e.angle + off;
                this.spawnProjectile({
                  owner: 'enemy',
                  weapon: 'enemy_bolt',
                  x: e.x + Math.cos(a) * 24,
                  y: e.y + Math.sin(a) * 24,
                  vx: Math.cos(a) * 440,
                  vy: Math.sin(a) * 440,
                  radius: 5.5,
                  damage: 11,
                  pierceLeft: 0,
                  blastRadius: 0,
                  ttl: 1.5,
                  targetX: p.x,
                  targetY: p.y,
                });
              }
            }
          }
        } else {
          e.vx *= 0.92;
          e.vy *= 0.92;
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.aiAttackKind = undefined;
            e.stateTimer = 1.8 * pressureMul;
          }
        }
      }

      // Separación entre enemigos para evitar apilamiento
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const sd = Math.hypot(sdx, sdy);
        const minD = e.radius + other.radius + 4;
        if (sd < minD && sd > 0.001) {
          const push = (minD - sd) * 0.5;
          const nx = sdx / sd;
          const ny = sdy / sd;
          e.x += nx * push;
          e.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }

      // Separación enemigo-jefe para evitar solapamientos (especialmente escoltas recién invocadas)
      if (this.boss) {
        const bdx = e.x - this.boss.x;
        const bdy = e.y - this.boss.y;
        const bd = Math.hypot(bdx, bdy);
        const minBossD = e.radius + this.boss.radius + 10;
        if (bd < minBossD) {
          const nx = bd > 0.001 ? bdx / bd : Math.cos(e.id);
          const ny = bd > 0.001 ? bdy / bd : Math.sin(e.id);
          e.x = this.boss.x + nx * minBossD;
          e.y = this.boss.y + ny * minBossD;
          e.vx += nx * 40;
          e.vy += ny * 40;
        }
      }

      const rawNextX = e.x + e.vx * dt;
      const rawNextY = e.y + e.vy * dt;
      const hitWall =
        rawNextX < 40 || rawNextX > ARENA_WIDTH - 40 || rawNextY < 40 || rawNextY > ARENA_HEIGHT - 40;
      e.x = clamp(rawNextX, 40, ARENA_WIDTH - 40);
      e.y = clamp(rawNextY, 40, ARENA_HEIGHT - 40);
      let hitObs = false;
      for (const obs of this.obstacles) {
        if (this.resolveCircleRect(e, obs, 0.25)) hitObs = true;
      }

      // #11 Aturdimiento del ariete al chocar cargando contra un búnker o el perímetro
      if (e.role === 'rammer' && e.state === 'attack' && (hitObs || hitWall)) {
        e.state = 'stun';
        e.stunTimer = 0.78;
        e.stateTimer = 0.78;
        e.vx *= -0.28;
        e.vy *= -0.28;
        this.spawnImpactSparks(e.x, e.y, FRACTURE_PALETTE.amberHot, 9);
        this.addFloatingText(e.x, e.y - e.radius - 12, getMessages().sim.stunned, '#3DDC97');
      }

      // Contacto enemigo-jugador (recompensa embestida con turbo o roce lateral en derrape)
      const cd = Math.hypot(p.x - e.x, p.y - e.y);
      if (cd < p.radius + e.radius) {
        const nx = cd > 0.001 ? (p.x - e.x) / cd : 1;
        const ny = cd > 0.001 ? (p.y - e.y) / cd : 0;
        const sep = p.radius + e.radius - cd;
        p.x += nx * sep * 0.5;
        p.y += ny * sep * 0.5;
        e.x -= nx * sep * 0.5;
        e.y -= ny * sep * 0.5;

        if (p.isTurbo || (playerSpeed > 280 && p.chassis.id === 'siege')) {
          this.damageEnemy(e, p.chassis.ramDamage, -nx * 240, -ny * 240);
          this.triggerHitStop(38, HitStopPriority.NORMAL);
          p.vx += nx * 80;
          p.vy += ny * 80;
        } else {
          const contactDmg =
            e.role === 'rammer' && e.state === 'attack'
              ? 22
              : e.role === 'drone' && e.state === 'attack'
                ? 14
                : 12;
          const isDriftGraze = p.isDrifting && Math.abs(p.slipAngle) > 0.28;
          if (isDriftGraze) {
            const reducedDmg = Math.max(1, Math.round(contactDmg * 0.55));
            this.driftGrazes++;
            this.damagePlayer(reducedDmg);
            // Desvío lateral suave para mantener el flujo de derrape
            p.vx += (-ny * (p.slipAngle >= 0 ? 1 : -1) + nx * 0.6) * 95;
            p.vy += (nx * (p.slipAngle >= 0 ? 1 : -1) + ny * 0.6) * 95;
            this.spawnImpactSparks(p.x - nx * p.radius, p.y - ny * p.radius, FRACTURE_PALETTE.cyanCore, 7);
            this.addFloatingText(p.x, p.y - 38, getMessages().sim.graze, FRACTURE_PALETTE.cyanCore);
            this.emit({ type: 'driftGraze', x: p.x, y: p.y });
          } else {
            this.damagePlayer(contactDmg);
          }
          this.damageEnemy(e, 8, -nx * 140, -ny * 140);
        }
      }
    }
  }

  private damageEnemy(enemy: FractureEnemy, dmg: number, knockVx: number, knockVy: number): void {
    const finalDmg = enemy.state === 'stun' ? Math.round(dmg * 1.4) : dmg;
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.09;
    enemy.vx += knockVx * 0.4;
    enemy.vy += knockVy * 0.4;

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);

      this.kills++;
      this.combo = Math.min(25, this.combo + 1);
      this.comboTimer = 3.2;
      if (this.driftBonusActive) {
        // Recompensa activa por eliminar hostiles en pleno derrape
        this.player.turbo = Math.min(this.player.turboMax, this.player.turbo + 3.5);
        this.comboTimer = Math.min(4.0, this.comboTimer + 0.5);
      }
      const gained = this.addScore(enemy.scoreValue * Math.max(1, Math.min(6, 1 + Math.floor(this.combo / 3))));
      this.addFloatingText(enemy.x, enemy.y - 12, `+${gained}`, FRACTURE_PALETTE.amberHot);

      this.spawnExplosionParticles(enemy.x, enemy.y, 14, FRACTURE_PALETTE.amber);
      this.blastRings.push({
        x: enemy.x,
        y: enemy.y,
        radius: 10,
        maxRadius: enemy.radius * 2.4,
        life: 0.28,
        maxLife: 0.28,
        color: FRACTURE_PALETTE.amber,
      });

      this.triggerHitStop(enemy.role === 'drone' ? 22 : 42, enemy.role === 'drone' ? HitStopPriority.LOW : HitStopPriority.NORMAL);
      if (!this.reducedMotion) {
        this.camera.shake = Math.max(this.camera.shake, enemy.role === 'drone' ? 3 : 6);
      }

      // Soltar chatarra y ocasionalmente reparación o turbo
      const scrapDrops = enemy.role === 'drone' ? 1 : 2;
      for (let s = 0; s < scrapDrops; s++) {
        this.spawnPickup(enemy.x, enemy.y, 'scrap', 10);
      }
      const roll = this.gameplayRng.next();
      if (roll < 0.14) this.spawnPickup(enemy.x, enemy.y, 'repair', 18);
      else if (roll < 0.28) this.spawnPickup(enemy.x, enemy.y, 'turbo', 36);

      this.emit({ type: 'enemyKilled', role: enemy.role, x: enemy.x, y: enemy.y });
    }
  }

  private updateMines(dt: number): void {
    const p = this.player;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.ttl -= dt;
      if (m.armTimer > 0) {
        m.armTimer = Math.max(0, m.armTimer - dt);
      } else if (!m.triggered && Math.hypot(p.x - m.x, p.y - m.y) < m.blastRadius * 0.72) {
        m.triggered = true;
        this.emit({ type: 'enemyTelegraph', role: 'miner', x: m.x, y: m.y });
      }

      if (m.triggered) {
        m.fuseTimer -= dt;
        if (m.fuseTimer <= 0) {
          this.triggerExplosion(m.x, m.y, m.blastRadius, 22, false);
          this.mines.splice(i, 1);
          continue;
        }
      } else if (m.ttl <= 0) {
        this.mines.splice(i, 1);
      }
    }
  }

  private updateElectricZones(dt: number): void {
    const p = this.player;
    for (let i = this.electricZones.length - 1; i >= 0; i--) {
      const z = this.electricZones[i];
      z.life -= dt;
      z.tickTimer -= dt;
      if (z.life <= 0) {
        this.electricZones.splice(i, 1);
        continue;
      }
      if (z.tickTimer <= 0 && Math.hypot(p.x - z.x, p.y - z.y) <= z.radius + p.radius * 0.45) {
        z.tickTimer = 0.55;
        this.damagePlayer(10);
      }
    }
  }

  private detonateBarrel(barrel: FractureBarrel, label: string): void {
    if (barrel.destroyed) return;

    // Detonación en cadena real usando computeChainDetonations de @arcadekernel/gameplay-kit
    const candidates = this.barrels.filter((b) => !b.destroyed && b.id !== barrel.id);
    const blasts = computeChainDetonations(
      { x: barrel.x, y: barrel.y, radius: barrel.blastRadius },
      candidates,
      (t) => t.destroyed,
    );

    barrel.destroyed = true;
    this.tutorialBarrelBoom = true;
    for (const blast of blasts) {
      for (const other of this.barrels) {
        if (!other.destroyed && Math.hypot(other.x - blast.x, other.y - blast.y) < 4) {
          other.destroyed = true;
        }
      }
      this.triggerExplosion(blast.x, blast.y, blast.radius, 86, true);
    }

    if (blasts.length > 1) {
      this.chainDetonations += blasts.length;
      const bonus = this.addScore(blasts.length * 150);
      this.addFloatingText(barrel.x, barrel.y - 26, `${label} x${blasts.length} · +${bonus}`, FRACTURE_PALETTE.amber);
      this.setNotice(formatText(getMessages().sim.chainDetonation, { count: blasts.length }));
      this.triggerHitStop(68, HitStopPriority.HIGH);
      this.emit({ type: 'chainBlast', count: blasts.length, x: barrel.x, y: barrel.y });
    } else {
      this.emit({ type: 'barrelExploded', x: barrel.x, y: barrel.y });
    }
  }

  private triggerExplosion(x: number, y: number, radius: number, damage: number, fromPlayer: boolean): void {
    this.blastRings.push({
      x,
      y,
      radius: 14,
      maxRadius: radius,
      life: 0.36,
      maxLife: 0.36,
      color: fromPlayer ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.rust,
    });
    this.spawnExplosionParticles(x, y, 18, fromPlayer ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.rust);
    if (!this.reducedMotion) {
      this.camera.shake = Math.max(this.camera.shake, 9.5);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= radius + e.radius) {
        const falloff = 1 - (d / (radius + e.radius)) * 0.45;
        const ang = Math.atan2(e.y - y, e.x - x);
        this.damageEnemy(e, Math.round(damage * falloff * (fromPlayer ? 1 : 0.6)), Math.cos(ang) * 240, Math.sin(ang) * 240);
      }
    }

    if (this.boss && fromPlayer) {
      const db = Math.hypot(this.boss.x - x, this.boss.y - y);
      if (db <= radius + this.boss.radius) {
        const falloff = 1 - (db / (radius + this.boss.radius)) * 0.4;
        this.damageBoss(Math.round(damage * falloff));
      }
    }

    if (!fromPlayer) {
      const dp = Math.hypot(this.player.x - x, this.player.y - y);
      if (dp <= radius + this.player.radius * 0.6) {
        this.damagePlayer(Math.round(damage * 0.85));
      }
    }
  }

  private getBossSpecForSector(sector: number): { kind: BossKind; name: string; radius: number; hpBase: number; phase1Label: string } {
    if (sector === 6) {
      return {
        kind: 'slag_sovereign',
        name: 'Soberano de Escoria Mk-V',
        radius: 54,
        hpBase: 1450,
        phase1Label: 'Doble barrido y nodos',
      };
    }
    if (sector >= 9 && (sector / 3) % 2 === 1) {
      return {
        kind: 'voltaic_guardian',
        name: 'Guardiana Voltáica K-9',
        radius: 40,
        hpBase: 1320,
        phase1Label: 'Embestida eléctrica',
      };
    }
    if (sector >= 12 && (sector / 3) % 2 === 0) {
      return {
        kind: 'slag_sovereign',
        name: 'Soberano de Escoria Mk-V',
        radius: 54,
        hpBase: 1550,
        phase1Label: 'Doble barrido y nodos',
      };
    }
    return {
      kind: 'dredger_mk3',
      name: 'Núcleo Dragador Mk-III',
      radius: 48,
      hpBase: 900,
      phase1Label: 'Barrido láser',
    };
  }

  private openRouteChoice(): void {
    const nextSector = this.sector + 1;
    const nextIsBoss = nextSector % 3 === 0;
    const nextBossName = nextIsBoss ? this.getBossSpecForSector(nextSector).name : undefined;
    const unowned = MODULE_CATALOG.filter((m) => !this.hasModule(m.id));
    const pool = unowned.length >= 2 ? unowned : MODULE_CATALOG;

    const firstIdx = this.gameplayRng.rangeInt(0, pool.length - 1);
    let secondIdx = this.gameplayRng.rangeInt(0, pool.length - 1);
    if (secondIdx === firstIdx && pool.length > 1) {
      secondIdx = (firstIdx + 1) % pool.length;
    }

    const riskyMod = pool[firstIdx];
    const safeMod = pool[secondIdx];
    const riskIdx = this.gameplayRng.rangeInt(0, RISK_ROUTES.length - 1);
    const safeIdx = this.gameplayRng.rangeInt(0, SAFE_ROUTES.length - 1);
    const msgs = getMessages();
    const riskTemplate = msgs.riskRoutes[riskIdx] ?? RISK_ROUTES[riskIdx];
    const safeTemplate = msgs.safeRoutes[safeIdx] ?? SAFE_ROUTES[safeIdx];
    const riskyModLoc = getLocalizedModule(riskyMod.id);
    const safeModLoc = getLocalizedModule(safeMod.id);

    const riskScrap = 120 + this.sector * 35;
    const safeScrap = 55 + this.sector * 18;
    const nextMulBase = 1 + (nextSector - 1) * 0.08;

    this.routeChoices = [
      {
        id: `route-risk-${nextSector}`,
        routeName: riskTemplate.name,
        riskTier: nextIsBoss ? 'Crítico' : 'Alto',
        rewardSummary: formatText(msgs.choice.rewardSummary, { scrap: riskScrap, healPct: 14, barrels: 14 }),
        description: riskTemplate.desc,
        moduleId: riskyMod.id,
        moduleName: riskyModLoc.name,
        moduleEffect: riskyModLoc.effect,
        scrapBonus: riskScrap,
        healRatio: 0.14,
        barrelCount: 14,
        enemyMultiplier: Number((nextMulBase + 0.18).toFixed(2)),
        nextIsBoss,
        nextBossName,
        routeTemplateKind: 'risk',
        routeTemplateIndex: riskIdx,
      },
      {
        id: `route-safe-${nextSector}`,
        routeName: safeTemplate.name,
        riskTier: 'Moderado',
        rewardSummary: formatText(msgs.choice.rewardSummary, { scrap: safeScrap, healPct: 34, barrels: 9 }),
        description: safeTemplate.desc,
        moduleId: safeMod.id,
        moduleName: safeModLoc.name,
        moduleEffect: safeModLoc.effect,
        scrapBonus: safeScrap,
        healRatio: 0.34,
        barrelCount: 9,
        enemyMultiplier: Number(nextMulBase.toFixed(2)),
        nextIsBoss,
        nextBossName,
        routeTemplateKind: 'safe',
        routeTemplateIndex: safeIdx,
      },
    ];

    this.phase = 'CHOICE';
    this.setNotice(formatText(msgs.sim.sectorClearedChoose, { sector: this.sector }));
  }

  public selectRoute(choiceId: string): void {
    if (this.phase !== 'CHOICE') return;
    const choice = this.routeChoices.find((c) => c.id === choiceId);
    if (!choice) return;

    this.scrap += choice.scrapBonus;
    this.addScore(choice.scrapBonus * 2);
    const heal = Math.round(this.player.maxHp * choice.healRatio);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);

    if (!this.hasModule(choice.moduleId)) {
      this.activeModules.push({ id: choice.moduleId, name: choice.moduleName });
    } else {
      this.scrap += 60;
    }

    this.activeRouteName = choice.routeName;
    this.sector++;
    this.wave++;
    this.enemyMultiplier = Math.max(this.enemyMultiplier, choice.enemyMultiplier);
    this.barrelTargetCount = choice.barrelCount;
    this.routeChoices = [];
    this.mines = [];
    this.electricZones = [];
    this.waveBannerTimer = 2.6;

    // Actualizar bioma visual al cambiar de franja de sector
    const nextBiome = getBiomeForSector(this.sector);
    if (nextBiome.id !== this.biomeId) {
      this.biomeId = nextBiome.id;
      this.biomeBannerTimer = 3.2;
      this.emit({ type: 'biomeChanged', biomeId: nextBiome.id });
    }

    // Reponer barriles reactivos según la ruta elegida
    const aliveBarrels = this.barrels.filter((b) => !b.destroyed).length;
    const needed = Math.max(0, this.barrelTargetCount - aliveBarrels);
    const clusters = Math.ceil(needed / 2);
    for (let i = 0; i < clusters; i++) {
      const bx = this.gameplayRng.range(240, ARENA_WIDTH - 240);
      const by = this.gameplayRng.range(220, ARENA_HEIGHT - 200);
      this.spawnBarrelCluster(bx, by, 2);
    }

    const msgs = getMessages();
    const localizedBiome = getLocalizedBiome(nextBiome.id);
    if (this.sector % 3 === 0) {
      this.spawnBoss();
      const bossName = this.boss ? getLocalizedBossName(this.boss.kind) : msgs.sim.bossGeneric;
      this.addFloatingText(this.player.x, this.player.y - 36, formatText(msgs.sim.bossIncoming, { name: bossName, heal }), FRACTURE_PALETTE.amber);
      this.setNotice(formatText(msgs.sim.bossAlertNotice, { name: bossName }));
    } else {
      this.spawnWave(this.wave);
      this.addFloatingText(this.player.x, this.player.y - 36, formatText(msgs.sim.sectorHealFloat, { biome: localizedBiome.name, sector: this.sector, heal }), FRACTURE_PALETTE.cyan);
      this.setNotice(formatText(msgs.sim.sectorNotice, { biome: localizedBiome.name, sector: this.sector }));
    }

    this.phase = 'PLAYING';
    this.emit({ type: 'routeSelected', wave: this.wave });
    this.emit({ type: 'waveStarted', wave: this.wave });
  }

  public spawnBoss(overrideKind?: BossKind): void {
    const spec = overrideKind
      ? overrideKind === 'slag_sovereign'
        ? { kind: 'slag_sovereign' as BossKind, name: 'Soberano de Escoria Mk-V', radius: 54, hpBase: 1450, phase1Label: 'Doble barrido y nodos' }
        : overrideKind === 'voltaic_guardian'
          ? { kind: 'voltaic_guardian' as BossKind, name: 'Guardiana Voltáica K-9', radius: 40, hpBase: 1320, phase1Label: 'Embestida eléctrica' }
          : { kind: 'dredger_mk3' as BossKind, name: 'Núcleo Dragador Mk-III', radius: 48, hpBase: 900, phase1Label: 'Barrido láser' }
      : this.getBossSpecForSector(this.sector);

    const tier = Math.max(1, Math.floor(this.sector / 3));
    const maxHp = Math.round(spec.hpBase * (1 + Math.max(0, tier - 2) * 0.28));
    const weakNodes: BossWeakNode[] =
      spec.kind === 'slag_sovereign'
        ? [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle) => ({
            angle,
            hp: 150,
            maxHp: 150,
            destroyed: false,
            hitFlash: 0,
          }))
        : [];

    this.boss = {
      id: this.nextEntityId++,
      kind: spec.kind,
      name: spec.name,
      x: ARENA_WIDTH / 2,
      y: 230,
      vx: 0,
      vy: 0,
      radius: spec.radius,
      hp: maxHp,
      maxHp,
      phase: 1,
      phaseLabel: spec.phase1Label,
      state: 'idle',
      stateTimer: 1.2,
      laserAngle: Math.PI / 2,
      laserSweepDir: 1,
      dashTargetX: ARENA_WIDTH / 2,
      dashTargetY: ARENA_HEIGHT / 2,
      summonTimer: 6.0,
      mortarTimer: 3.4,
      ringTimer: 4.5,
      hitFlash: 0,
      weakNodesActive: spec.kind === 'slag_sovereign' ? 3 : 2,
      weakNodes,
      transitionFlash: 0.9,
    };
    this.blastRings.push({
      x: this.boss.x,
      y: this.boss.y,
      radius: 24,
      maxRadius: 210,
      life: 0.5,
      maxLife: 0.5,
      color: spec.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber,
    });
    this.emit({ type: 'bossPhase', bossKind: spec.kind, x: this.boss.x, y: this.boss.y, count: 1 });
  }

  private damageBossWeakNode(node: BossWeakNode, rawDmg: number): void {
    if (!this.boss || node.destroyed) return;
    node.hp = Math.max(0, node.hp - rawDmg);
    node.hitFlash = 0.09;
    this.damageBoss(Math.round(rawDmg * 0.6));
    if (node.hp <= 0 && this.boss) {
      node.destroyed = true;
      this.boss.weakNodesActive = Math.max(0, this.boss.weakNodes.filter((n) => !n.destroyed).length);
      this.addFloatingText(this.boss.x, this.boss.y - this.boss.radius - 18, getMessages().sim.nodeDestroyed, FRACTURE_PALETTE.cyan);
      this.triggerHitStop(60, HitStopPriority.HIGH);
      this.spawnExplosionParticles(
        this.boss.x + Math.cos(node.angle) * (this.boss.radius + 12),
        this.boss.y + Math.sin(node.angle) * (this.boss.radius + 12),
        16,
        FRACTURE_PALETTE.cyan,
      );
      this.damageBoss(110);
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    const p = this.player;
    const rage = clamp(1 - b.hp / Math.max(1, b.maxHp), 0, 1);

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.transitionFlash > 0) b.transitionFlash = Math.max(0, b.transitionFlash - dt);
    for (const n of b.weakNodes) {
      n.angle = normalizeAngle(n.angle + dt * (0.72 + rage * 0.5));
      if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
    }

    if (b.kind === 'voltaic_guardian') {
      this.updateVoltaicBoss(b, dt, rage);
    } else {
      // Patrulla lateral con escalado continuo según HP perdida
      const patrolSpeed = 0.55 + rage * 0.62;
      const targetX = ARENA_WIDTH / 2 + Math.sin(this.elapsedSec * patrolSpeed) * 380;
      const targetY = 235 + Math.sin(this.elapsedSec * patrolSpeed * 1.6) * 55;
      b.vx = (targetX - b.x) * 1.6;
      b.vy = (targetY - b.y) * 1.6;
      b.x = clamp(b.x + b.vx * dt, 180, ARENA_WIDTH - 180);
      b.y = clamp(b.y + b.vy * dt, 140, 420);

      // Invocación de drones escolta (tope de 4 simultáneos) con separación segura
      b.summonTimer -= dt;
      if (b.summonTimer <= 0) {
        b.summonTimer = 9.0 - rage * 2.8;
        const aliveDrones = this.enemies.filter((e) => e.role === 'drone').length;
        if (aliveDrones < 4) {
          const spawnCount = Math.min(b.phase === 1 ? 1 : 2, 4 - aliveDrones);
          for (let i = 0; i < spawnCount; i++) {
            this.spawnEnemy('drone', this.wave);
            const spawned = this.enemies[this.enemies.length - 1];
            const safeDist = b.radius + spawned.radius + 36;
            const baseAng = i === 0 ? Math.PI * 0.72 : Math.PI * 0.28;
            let sx = clamp(b.x + Math.cos(baseAng) * safeDist, 120, ARENA_WIDTH - 120);
            let sy = clamp(b.y + Math.sin(baseAng) * safeDist, 120, ARENA_HEIGHT - 120);
            for (let attempt = 0; attempt < 6; attempt++) {
              const ang = baseAng + attempt * 0.45 * (i === 0 ? 1 : -1);
              const cx = clamp(b.x + Math.cos(ang) * (safeDist + attempt * 14), 120, ARENA_WIDTH - 120);
              const cy = clamp(b.y + Math.sin(ang) * (safeDist + attempt * 14), 120, ARENA_HEIGHT - 120);
              const overlapsEnemy = this.enemies.some(
                (other) => other !== spawned && Math.hypot(other.x - cx, other.y - cy) < other.radius + spawned.radius + 16,
              );
              if (!overlapsEnemy && !this.pointInsideAnyObstacle(cx, cy, spawned.radius + 12)) {
                sx = cx;
                sy = cy;
                break;
              }
            }
            spawned.x = sx;
            spawned.y = sy;
          }
        }
      }

      // Anillo de choque térmico exclusivo del Soberano de Escoria Mk-V (con telegrafiado previo)
      if (b.kind === 'slag_sovereign') {
        b.ringTimer -= dt;
        if (
          b.ringTimer <= 0 &&
          (b.state === 'idle' || b.state === 'barrage' || b.state === 'overdrive')
        ) {
          b.ringTimer = 4.9 - rage * 1.8;
          b.state = 'shock_ring';
          b.stateTimer = 0.78;
          this.emit({ type: 'enemyTelegraph', role: 'artillery', x: b.x, y: b.y });
        }
      }

      // Descarga de morteros perimetrales en fases 2 y 3 (cadencia interpolada por rage)
      if (b.phase >= 2) {
        b.mortarTimer -= dt;
        if (b.mortarTimer <= 0) {
          b.mortarTimer = 4.0 - rage * 1.7;
          const shells = b.kind === 'slag_sovereign' ? (b.phase === 3 ? 5 : 4) : (b.phase === 3 ? 4 : 3);
          for (let i = 0; i < shells; i++) {
            const offsetAng = (Math.PI * 2 * i) / shells + this.gameplayRng.range(-0.35, 0.35);
            const spread = i === 0 ? 45 : this.gameplayRng.range(110, 210);
            const tx = clamp(p.x + p.vx * 0.25 + Math.cos(offsetAng) * spread, 120, ARENA_WIDTH - 120);
            const ty = clamp(p.y + p.vy * 0.25 + Math.sin(offsetAng) * spread, 120, ARENA_HEIGHT - 120);
            const flightTime = 0.92;
            this.spawnProjectile({
              owner: 'enemy',
              weapon: 'enemy_mortar',
              x: b.x,
              y: b.y,
              vx: (tx - b.x) / flightTime,
              vy: (ty - b.y) / flightTime,
              radius: 8,
              damage: 18,
              pierceLeft: 0,
              blastRadius: 84,
              ttl: flightTime,
              targetX: tx,
              targetY: ty,
            });
          }
          this.emit({ type: 'enemyTelegraph', role: 'artillery', x: b.x, y: b.y });
        }
      }

      // Máquina de estados de ataque principal con interpolación continua por rage
      b.stateTimer -= dt;
      if (b.state === 'idle' || b.state === 'barrage' || b.state === 'overdrive') {
        if (b.stateTimer <= 0) {
          b.state = 'telegraph_laser';
          b.stateTimer = 0.88 - rage * 0.32;
          const toPlayer = Math.atan2(p.y - b.y, p.x - b.x);
          b.laserSweepDir = this.gameplayRng.nextBoolean() ? 1 : -1;
          b.laserAngle = toPlayer - b.laserSweepDir * 0.58;
          this.emit({ type: 'enemyTelegraph', role: 'turret', x: b.x, y: b.y });
        }
        if (b.phase === 3 && this.presentationTick % 3 === 0 && !this.reducedMotion) {
          const ang = this.presentationRng.range(0, Math.PI * 2);
          this.spawnParticle(
            b.x + Math.cos(ang) * (b.radius - 4),
            b.y + Math.sin(ang) * (b.radius - 4),
            Math.cos(ang) * 140,
            Math.sin(ang) * 140,
            4,
            0.25,
            FRACTURE_PALETTE.amberHot,
            'shard',
          );
        }
      } else if (b.state === 'telegraph_laser') {
        if (b.stateTimer <= 0) {
          b.state = 'laser';
          b.stateTimer = 1.38 - rage * 0.34;
          if (!this.reducedMotion) this.camera.shake = Math.max(this.camera.shake, 5);
        }
      } else if (b.state === 'shock_ring') {
        if (b.stateTimer <= 0) {
          this.blastRings.push({
            x: b.x,
            y: b.y,
            radius: b.radius,
            maxRadius: 290,
            life: 0.65,
            maxLife: 0.65,
            color: FRACTURE_PALETTE.rust,
          });
          if (Math.hypot(p.x - b.x, p.y - b.y) < 280) {
            this.damagePlayer(14);
          }
          this.emit({ type: 'barrelExploded', x: b.x, y: b.y });
          b.state = b.phase === 2 ? 'barrage' : b.phase === 3 ? 'overdrive' : 'idle';
          b.stateTimer = 1.15 - rage * 0.45;
        }
      } else if (b.state === 'laser') {
        const sweepSpeed = 0.88 + rage * 0.52;
        b.laserAngle += b.laserSweepDir * sweepSpeed * dt;
        const beamLen = 960;
        const hit1 = raycastObstacles(b.x, b.y, b.laserAngle, beamLen, this.obstacles, 0);
        let hitBeam = pointToSegmentDist(p.x, p.y, b.x, b.y, hit1.x, hit1.y) < p.radius + 11;
        // Soberano de Escoria Mk-V barre con un segundo láser en ángulo sincronizado
        if (b.kind === 'slag_sovereign') {
          const secondAng = b.laserAngle + getSlagSecondLaserOffset(rage);
          const hit2 = raycastObstacles(b.x, b.y, secondAng, beamLen, this.obstacles, 0);
          if (pointToSegmentDist(p.x, p.y, b.x, b.y, hit2.x, hit2.y) < p.radius + 11) hitBeam = true;
        }
        if (hitBeam) {
          this.damagePlayer(Math.round(15 + rage * 5));
        }
        if (b.stateTimer <= 0) {
          b.state = b.phase === 2 ? 'barrage' : b.phase === 3 ? 'overdrive' : 'idle';
          b.stateTimer = 1.58 - rage * 0.62;
        }
      }
    }

    // Colisión física jugador-jefe
    const cd = Math.hypot(p.x - b.x, p.y - b.y);
    const minD = p.radius + b.radius;
    if (cd < minD && cd > 0.001) {
      const nx = (p.x - b.x) / cd;
      const ny = (p.y - b.y) / cd;
      const prevSpeed = Math.hypot(p.vx, p.vy);
      p.x = b.x + nx * minD;
      p.y = b.y + ny * minD;
      p.vx = nx * 240;
      p.vy = ny * 240;
      if (p.isTurbo || (p.chassis.id === 'siege' && prevSpeed > 220)) {
        this.damageBoss(p.chassis.ramDamage);
      } else {
        this.damagePlayer(18);
      }
    }
  }

  private updateVoltaicBoss(b: FractureBossState, dt: number, rage: number): void {
    const p = this.player;
    b.stateTimer -= dt;
    b.ringTimer -= dt;

    if (b.state === 'idle' || b.state === 'barrage' || b.state === 'overdrive') {
      const ang = Math.atan2(p.y - b.y, p.x - b.x) + Math.PI * 0.35;
      const spd = 150 + rage * 65;
      b.vx += (Math.cos(ang) * spd - b.vx) * Math.min(1, dt * 3);
      b.vy += (Math.sin(ang) * spd - b.vy) * Math.min(1, dt * 3);
      b.x = clamp(b.x + b.vx * dt, 150, ARENA_WIDTH - 150);
      b.y = clamp(b.y + b.vy * dt, 150, ARENA_HEIGHT - 150);
      b.laserAngle = Math.atan2(p.y - b.y, p.x - b.x);
      if (b.stateTimer <= 0) {
        b.state = 'telegraph_dash';
        b.stateTimer = 0.74 - rage * 0.22;
        b.dashTargetX = clamp(p.x + p.vx * 0.25, 160, ARENA_WIDTH - 160);
        b.dashTargetY = clamp(p.y + p.vy * 0.25, 160, ARENA_HEIGHT - 160);
        b.laserAngle = Math.atan2(b.dashTargetY - b.y, b.dashTargetX - b.x);
        this.emit({ type: 'enemyTelegraph', role: 'rammer', x: b.x, y: b.y });
      }
    } else if (b.state === 'telegraph_dash') {
      b.vx *= 0.8;
      b.vy *= 0.8;
      if (b.stateTimer <= 0) {
        b.state = 'dash';
        b.stateTimer = 0.52;
        const speed = 600 + rage * 150;
        b.vx = Math.cos(b.laserAngle) * speed;
        b.vy = Math.sin(b.laserAngle) * speed;
      }
    } else if (b.state === 'dash') {
      b.x = clamp(b.x + b.vx * dt, 120, ARENA_WIDTH - 120);
      b.y = clamp(b.y + b.vy * dt, 120, ARENA_HEIGHT - 120);
      if (b.ringTimer <= 0 && this.electricZones.length < 12) {
        b.ringTimer = 0.14;
        this.electricZones.push({
          id: this.nextEntityId++,
          x: b.x,
          y: b.y,
          radius: 50 + rage * 16,
          life: 4.5,
          maxLife: 4.5,
          tickTimer: 0.25,
        });
      }
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = 1.68 - rage * 0.54;
      }
    }
  }

  public damageBoss(rawDmg: number): void {
    const b = this.boss;
    if (!b) return;
    const nodeArmor = b.weakNodes.some((n) => !n.destroyed) ? 0.62 : 1;
    // En Fase 3 (núcleo expuesto), el jefe recibe daño aumentado
    const dmg = Math.max(1, Math.round(rawDmg * nodeArmor * (b.phase === 3 ? 1.35 : 1)));
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.08;

    const ratio = b.hp / b.maxHp;
    if (b.phase === 1 && ratio <= 0.66 && b.hp > 0) {
      b.phase = 2;
      b.phaseLabel = b.kind === 'voltaic_guardian' ? 'Descargas en cadena' : 'Bombardeo perimetral';
      b.weakNodesActive = Math.max(0, b.weakNodes.filter((n) => !n.destroyed).length || 1);
      b.transitionFlash = 0.85;
      b.state = 'barrage';
      b.stateTimer = 1.4;
      this.blastRings.push({
        x: b.x,
        y: b.y,
        radius: 28,
        maxRadius: 230,
        life: 0.45,
        maxLife: 0.45,
        color: b.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber,
      });
      this.addFloatingText(b.x, b.y - b.radius - 16, formatText(getMessages().sim.bossPhase2Float, { label: getLocalizedBossPhaseLabel(b.kind, 2) }), FRACTURE_PALETTE.amber);
      this.setNotice(formatText(getMessages().sim.bossPhase2Notice, { name: getLocalizedBossName(b.kind) }));
      this.triggerHitStop(70, HitStopPriority.HIGH);
      this.emit({ type: 'bossPhase', bossKind: b.kind, x: b.x, y: b.y, count: 2 });
    } else if (b.phase === 2 && ratio <= 0.33 && b.hp > 0) {
      b.phase = 3;
      b.phaseLabel = getLocalizedBossPhaseLabel(b.kind, 3);
      b.weakNodesActive = Math.max(0, b.weakNodes.filter((n) => !n.destroyed).length);
      b.transitionFlash = 1.0;
      b.state = 'overdrive';
      b.stateTimer = 1.05;
      this.blastRings.push({
        x: b.x,
        y: b.y,
        radius: 30,
        maxRadius: 280,
        life: 0.55,
        maxLife: 0.55,
        color: b.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.rust,
      });
      this.addFloatingText(b.x, b.y - b.radius - 16, getMessages().sim.bossPhase3Float, FRACTURE_PALETTE.amberHot);
      this.setNotice(formatText(getMessages().sim.bossPhase3Notice, { name: getLocalizedBossName(b.kind) }));
      this.triggerHitStop(90, HitStopPriority.CRITICAL);
      this.emit({ type: 'bossPhase', bossKind: b.kind, x: b.x, y: b.y, count: 3 });
    }

    if (b.hp <= 0) {
      const bx = b.x;
      const by = b.y;
      const defeatedKind = b.kind;
      const defeatedName = getLocalizedBossName(defeatedKind);
      this.boss = null;
      this.electricZones = [];
      this.mines = [];
      this.kills++;
      const bossBonus = this.addScore(defeatedKind === 'slag_sovereign' ? 4000 : 2500);
      this.addFloatingText(bx, by - 20, formatText(getMessages().sim.bossDefeatedFloat, { name: defeatedName, bonus: bossBonus }), FRACTURE_PALETTE.amberHot);
      this.setNotice(getMessages().sim.bossDefeatedNotice);
      this.triggerHitStop(120, HitStopPriority.CRITICAL);
      if (!this.reducedMotion) this.camera.shake = Math.max(this.camera.shake, 16);

      for (let i = 0; i < 4; i++) {
        this.blastRings.push({
          x: bx + this.gameplayRng.range(-45, 45),
          y: by + this.gameplayRng.range(-45, 45),
          radius: 18,
          maxRadius: 140 + i * 50,
          life: 0.4 + i * 0.12,
          maxLife: 0.4 + i * 0.12,
          color: defeatedKind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : i % 2 === 0 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust,
        });
      }
      this.spawnExplosionParticles(bx, by, 38, defeatedKind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber);

      for (let i = 0; i < 6; i++) this.spawnPickup(bx, by, 'scrap', 20);
      this.spawnPickup(bx, by, 'repair', 32);
      this.spawnPickup(bx, by, 'repair', 32);
      this.spawnPickup(bx, by, 'turbo', 60);
      this.spawnPickup(bx, by, 'turbo', 60);

      for (const e of [...this.enemies]) {
        this.spawnExplosionParticles(e.x, e.y, 10, FRACTURE_PALETTE.amber);
        this.kills++;
      }
      this.enemies = [];

      this.emit({ type: 'bossDefeated', bossKind: defeatedKind, x: bx, y: by });

      // Cierre de campaña en Sector 6: Victoria con opción de modo infinito
      if (this.expeditionMode === 'campaign' && this.sector >= CAMPAIGN_FINAL_SECTOR && this.phase === 'PLAYING') {
        this.phase = 'VICTORY';
        if (this.score > this.bestScore) this.bestScore = this.score;
        if (this.wave > this.bestWave) this.bestWave = this.wave;
        this.emit({ type: 'campaignVictory', bossKind: defeatedKind, x: bx, y: by });
      }
    }
  }

  private damagePlayer(rawDmg: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || (this.phase !== 'PLAYING' && this.phase !== 'REPLAY')) return;
    const dmg = this.hasModule('reactive_armor') ? Math.max(1, Math.round(rawDmg * 0.8)) : rawDmg;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.55;
    p.hitFlash = 0.22;
    this.combo = 0;
    this.comboTimer = 0;
    if (!this.reducedMotion) {
      this.camera.shake = Math.max(this.camera.shake, 10);
    }
    this.triggerHitStop(55, HitStopPriority.HIGH);
    this.addFloatingText(p.x, p.y - 26, `-${dmg}`, FRACTURE_PALETTE.danger);
    this.emit({ type: 'playerHit', x: p.x, y: p.y, intensity: dmg });

    if (p.hp <= 0) {
      this.phase = 'GAME_OVER';
      if (this.score > this.bestScore) this.bestScore = this.score;
      if (this.wave > this.bestWave) this.bestWave = this.wave;
      this.emit({ type: 'gameOver', x: p.x, y: p.y });
    }
  }

  private spawnPickup(x: number, y: number, kind: 'scrap' | 'repair' | 'turbo', value: number): void {
    const ang = this.gameplayRng.range(0, Math.PI * 2);
    const spd = this.gameplayRng.range(50, 120);
    this.pickups.push({
      id: this.nextEntityId++,
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      value,
      kind,
      ttl: 14,
    });
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const hasMagnet = this.hasModule('scrap_magnet');
    const magnetRange = hasMagnet ? 310 : 190;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.ttl -= dt;
      if (item.ttl <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      // Atracción magnética real usando computeMagnetForce de @arcadekernel/gameplay-kit
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const force = computeMagnetForce(dx, dy, magnetRange, hasMagnet ? 1180 : 920, 1);
      item.vx += force.x * dt;
      item.vy += force.y * dt;
      item.vx *= Math.exp(-3.4 * dt);
      item.vy *= Math.exp(-3.4 * dt);
      item.x = clamp(item.x + item.vx * dt, 40, ARENA_WIDTH - 40);
      item.y = clamp(item.y + item.vy * dt, 40, ARENA_HEIGHT - 40);

      if (Math.hypot(p.x - item.x, p.y - item.y) <= p.radius + 16) {
        if (item.kind === 'scrap') {
          const gainedScrap = hasMagnet ? Math.round(item.value * 1.5) : item.value;
          this.scrap += gainedScrap;
          this.addScore(gainedScrap * 5);
        } else if (item.kind === 'repair') {
          p.hp = Math.min(p.maxHp, p.hp + item.value);
          this.addFloatingText(p.x, p.y - 22, formatText(getMessages().sim.integrityPickup, { value: item.value }), FRACTURE_PALETTE.repair);
        } else {
          p.turbo = Math.min(p.turboMax, p.turbo + item.value);
          this.addFloatingText(p.x, p.y - 22, formatText(getMessages().sim.turboPickup, { value: item.value }), FRACTURE_PALETTE.cyan);
        }
        this.emit({ type: 'pickupCollected', kind: item.kind, x: item.x, y: item.y });
        this.pickups.splice(i, 1);
      }
    }
  }

  /**
   * Solicita hit-stop únicamente a la autoridad central del motor (F-07).
   * Nunca activa un temporizador local de respaldo ante rechazo de política.
   */
  public requestHitStopWithOutcome(durationMs: number, priority: HitStopPriority): HitStopRequestOutcome {
    if (!isWorldHitStopRegistered(this.world)) {
      this.lastHitStopOutcome = 'system-unavailable';
      console.warn('[FRACTURE][hit-stop] HitStopSystem no está registrado en World.');
      return 'system-unavailable';
    }
    const accepted = requestHitStopOnWorld(this.world, durationMs, priority);
    this.lastHitStopOutcome = accepted ? 'accepted' : 'rejected-by-policy';
    return this.lastHitStopOutcome;
  }

  private triggerHitStop(durationMs: number, priority: HitStopPriority): void {
    this.requestHitStopWithOutcome(durationMs, priority);
  }

  private spawnProjectile(data: Omit<FractureProjectile, 'active' | 'id' | 'prevX' | 'prevY' | 'maxTtl' | 'hitIds'>): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.id = this.nextEntityId++;
    slot.owner = data.owner;
    slot.weapon = data.weapon;
    slot.x = data.x;
    slot.y = data.y;
    slot.prevX = data.x;
    slot.prevY = data.y;
    slot.vx = data.vx;
    slot.vy = data.vy;
    slot.radius = data.radius;
    slot.damage = data.damage;
    slot.pierceLeft = data.pierceLeft;
    slot.blastRadius = data.blastRadius;
    slot.ttl = data.ttl;
    slot.maxTtl = data.ttl;
    slot.hitIds.length = 0;
    slot.targetX = data.targetX;
    slot.targetY = data.targetY;
    slot.submunition = Boolean(data.submunition);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: string,
    shape: 'circle' | 'shard' | 'ring',
  ): void {
    const slot = this.particles.find((pt) => !pt.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.size = size;
    slot.life = life;
    slot.maxLife = life;
    slot.color = color;
    slot.shape = shape;
  }

  private spawnImpactSparks(x: number, y: number, color: string, count: number): void {
    const actual = this.reducedMotion ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < actual; i++) {
      const ang = this.presentationRng.range(0, Math.PI * 2);
      const spd = this.presentationRng.range(80, 260);
      this.spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, this.presentationRng.range(2.2, 4.2), this.presentationRng.range(0.14, 0.28), color, 'shard');
    }
  }

  private spawnExplosionParticles(x: number, y: number, count: number, color: string): void {
    const actual = this.reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < actual; i++) {
      const ang = this.presentationRng.range(0, Math.PI * 2);
      const spd = this.presentationRng.range(70, 320);
      const isDust = i % 3 === 0;
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        isDust ? this.presentationRng.range(8, 14) : this.presentationRng.range(3, 6),
        isDust ? this.presentationRng.range(0.35, 0.65) : this.presentationRng.range(0.2, 0.42),
        isDust ? FRACTURE_PALETTE.arenaDust : i % 2 === 0 ? color : FRACTURE_PALETTE.amberHot,
        isDust ? 'circle' : 'shard',
      );
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-3.6 * dt);
      pt.vy *= Math.exp(-3.6 * dt);
    }
  }

  private updateBlastRings(dt: number): void {
    for (let i = this.blastRings.length - 1; i >= 0; i--) {
      const r = this.blastRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.blastRings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.radius = r.maxRadius * (1 - Math.pow(1 - t, 3));
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, vy: -38, text, color, life: 0.9, maxLife: 0.9 });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number, input: FractureInput): void {
    const p = this.player;
    const aimLeadX = clamp((input.aimWorldX - p.x) * 0.16, -95, 95);
    const aimLeadY = clamp((input.aimWorldY - p.y) * 0.16, -65, 65);
    const targetX = p.x + p.vx * 0.22 + aimLeadX;
    const targetY = p.y + p.vy * 0.22 + aimLeadY;
    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 6.5);
    this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 6.5);
    this.camera.x = clamp(this.camera.x, 260, ARENA_WIDTH - 260);
    this.camera.y = clamp(this.camera.y, 180, ARENA_HEIGHT - 180);
  }

  private pointInsideAnyObstacle(x: number, y: number, margin: number): boolean {
    for (const obs of this.obstacles) {
      if (
        x > obs.x - margin &&
        x < obs.x + obs.w + margin &&
        y > obs.y - margin &&
        y < obs.y + obs.h + margin
      ) {
        return true;
      }
    }
    return false;
  }

  private resolveCircleRect(
    body: { x: number; y: number; vx: number; vy: number; radius: number },
    rect: FractureObstacle,
    bounceFactor: number,
  ): boolean {
    const closestX = clamp(body.x, rect.x, rect.x + rect.w);
    const closestY = clamp(body.y, rect.y, rect.y + rect.h);
    const dx = body.x - closestX;
    const dy = body.y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= body.radius * body.radius) return false;

    const dist = Math.sqrt(distSq);
    let nx = 0;
    let ny = -1;
    let pen = body.radius - dist;
    if (dist > 0.001) {
      nx = dx / dist;
      ny = dy / dist;
    } else {
      const left = body.x - rect.x;
      const right = rect.x + rect.w - body.x;
      const top = body.y - rect.y;
      const bottom = rect.y + rect.h - body.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) { nx = -1; ny = 0; }
      else if (m === right) { nx = 1; ny = 0; }
      else if (m === top) { nx = 0; ny = -1; }
      else { nx = 0; ny = 1; }
      pen = body.radius + m;
    }

    body.x += nx * pen;
    body.y += ny * pen;
    const vn = body.vx * nx + body.vy * ny;
    if (vn < 0) {
      const r = reflectVelocity(body.vx, body.vy, nx, ny);
      body.vx = body.vx + (r.x - body.vx) * (0.5 + bounceFactor * 0.5);
      body.vy = body.vy + (r.y - body.vy) * (0.5 + bounceFactor * 0.5);
    }
    return true;
  }

  public getHudSnapshot(): FractureHudSnapshot {
    const p = this.player;
    const hpRatio = p.hp / p.maxHp;
    const hpLabel: FractureHudSnapshot['hpLabel'] =
      hpRatio > 0.72 ? 'Óptimo' : hpRatio > 0.42 ? 'Estable' : hpRatio > 0.2 ? 'Daño' : 'Crítico';
    return {
      phase: this.phase,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      hpLabel,
      turbo: Math.round(p.turbo),
      turboMax: p.turboMax,
      speedKmh: Math.round(Math.hypot(p.vx, p.vy) * 0.34),
      isDrifting: p.isDrifting,
      isTurbo: p.isTurbo,
      driftBonusActive: this.driftBonusActive,
      driftGrazes: this.driftGrazes,
      slipDeg: Math.round(Math.abs((p.slipAngle * 180) / Math.PI)),
      scrap: this.scrap,
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      wave: this.wave,
      enemiesRemaining: this.enemies.length + (this.boss ? 1 : 0),
      kills: this.kills,
      chainDetonations: this.chainDetonations,
      elapsedSec: this.elapsedSec,
      weaponCooldownRatio: (() => {
        const effCooldown = p.weapon.cooldown * (this.hasModule('rapid_loader') ? 0.78 : 1);
        return effCooldown > 0 ? clamp(1 - p.fireCooldown / effCooldown, 0, 1) : 1;
      })(),
      weaponId: p.weapon.id,
      chassisId: p.chassis.id,
      seed: this.seedString,
      bestScore: Math.max(this.bestScore, this.score),
      bestWave: Math.max(this.bestWave, this.wave),
      fps: this.fpsEstimate,
      hitStopActive: isWorldHitStopActive(this.world),
      muted: this.muted,
      lastEventText: this.lastEventText,
      waveBannerTimer: this.waveBannerTimer,
      integrityAlert: hpRatio <= 0.28,
      sector: this.sector,
      expeditionMode: this.expeditionMode,
      biomeId: this.biomeId,
      biomeName: getLocalizedBiome(this.biomeId).name,
      biomeSubtitle: getLocalizedBiome(this.biomeId).subtitle,
      biomeBannerTimer: this.biomeBannerTimer,
      activeRouteName: this.activeRouteName,
      activeModules: this.activeModules.map((m) => ({
        id: m.id,
        name: getLocalizedModule(m.id).name,
      })),
      routeChoices: this.routeChoices.map((c) => {
        const msgs = getMessages();
        const modLoc = getLocalizedModule(c.moduleId);
        const tpl =
          c.routeTemplateKind === 'risk' && typeof c.routeTemplateIndex === 'number'
            ? msgs.riskRoutes[c.routeTemplateIndex]
            : c.routeTemplateKind === 'safe' && typeof c.routeTemplateIndex === 'number'
              ? msgs.safeRoutes[c.routeTemplateIndex]
              : undefined;
        const healPct = Math.round(c.healRatio * 100);
        return {
          ...c,
          routeName: tpl?.name ?? c.routeName,
          description: tpl?.desc ?? c.description,
          moduleName: modLoc.name,
          moduleEffect: modLoc.effect,
          rewardSummary: formatText(msgs.choice.rewardSummary, {
            scrap: c.scrapBonus,
            healPct,
            barrels: c.barrelCount,
          }),
          nextBossName: c.nextIsBoss
            ? getLocalizedBossName(this.getBossSpecForSector(this.sector + 1).kind)
            : c.nextBossName,
        };
      }),
      tutorialStep: this.getTutorialStepState(),
      boss: this.boss
        ? {
            kind: this.boss.kind,
            name: getLocalizedBossName(this.boss.kind),
            hp: Math.ceil(this.boss.hp),
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            phaseLabel: getLocalizedBossPhaseLabel(this.boss.kind, this.boss.phase),
            state: this.boss.state,
            weakNodesAlive: this.boss.weakNodes.filter((n) => !n.destroyed).length,
          }
        : null,
      scoreMultiplier: this.scoreMultiplier,
      activeMutators: this.activeMutators,
      replayProgress: this.replayProgress,
      replaySpeed: this.replaySpeed,
      replayLabel: this.replayLabel,
      ghostActive: this.ghostActive,
    };
  }
}
