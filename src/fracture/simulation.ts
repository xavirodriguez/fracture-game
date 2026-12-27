import {
  EventBus,
  SeededRandom,
  World,
  createTrailComponent,
  hashWorldSnapshot,
  type TrailComponent,
} from '@arcadekernel/core';
import {
  HitStopPriority,
  computeChainDetonations,
  computeLeadAngle,
  computeMagnetForce,
  isHitStopActive,
  reflectVelocity,
  registerHitStopSystem,
  requestHitStop,
} from '@arcadekernel/gameplay-kit';
import { computeScoreMultiplier, sanitizeMutatorIds } from './mutators';
import { FRACTURE_PALETTE } from './palette';
import { hashSeedToUint32 } from './storage';
import {
  type ChassisId,
  type ChassisSpec,
  type EnemyRole,
  type FractureBarrel,
  type FractureBlastRing,
  type FractureBossState,
  type FractureEnemy,
  type FractureEventPayload,
  type FractureFloatingText,
  type FractureHudSnapshot,
  type FractureInput,
  type FractureObstacle,
  type FractureParticle,
  type FracturePickup,
  type FractureProjectile,
  type GamePhase,
  type GhostSample,
  type RouteChoiceOption,
  type SectorModuleId,
  type WeaponId,
  type WeaponSpec,
  getChassisSpec,
  getWeaponSpec,
} from './types';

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

export interface FractureSimulationOptions {
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  activeMutators?: string[];
  reducedMotion?: boolean;
  bestScore?: number;
  bestWave?: number;
  muted?: boolean;
}

/**
 * Simulación pura de FRACTURE (sin imports de DOM/React/Canvas).
 * Consume directamente @arcadekernel/core (World, EventBus, SeededRandom, TrailComponent)
 * y @arcadekernel/gameplay-kit (HitStopSystem, computeChainDetonations, computeLeadAngle,
 * computeMagnetForce, reflectVelocity).
 */
export class FractureSimulation {
  public readonly world: World;
  public readonly eventBus: EventBus<FractureEventsMap>;
  public rng: SeededRandom;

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
  public tickCount = 0;
  public simTick = 0;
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
  private barrelRespawnTimer = 0;
  private barrelTargetCount = 12;
  private enemyMultiplier = 1;
  private hitStopFallbackTimer = 0;
  private demoAngle = 0;

  constructor(options: FractureSimulationOptions) {
    this.seedString = options.seed;
    this.activeMutators = sanitizeMutatorIds(options.activeMutators);
    this.scoreMultiplier = computeScoreMultiplier(this.activeMutators);
    this.reducedMotion = Boolean(options.reducedMotion);
    this.bestScore = options.bestScore ?? 0;
    this.bestWave = options.bestWave ?? 0;
    this.muted = Boolean(options.muted);

    this.world = new World();
    const worldBus = this.world.getEventBus() as unknown as EventBus<FractureEventsMap> | undefined;
    this.eventBus = worldBus ?? new EventBus<FractureEventsMap>();
    this.rng = new SeededRandom(hashSeedToUint32(this.seedString));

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

  public emit(payload: FractureEventPayload): void {
    try {
      this.eventBus.emit('fracture', payload);
    } catch {
      // No romper simulación si algún listener falla
    }
  }

  public resetRun(options: FractureSimulationOptions): void {
    this.seedString = options.seed;
    this.activeMutators = sanitizeMutatorIds(options.activeMutators);
    this.scoreMultiplier = computeScoreMultiplier(this.activeMutators);
    this.reducedMotion = Boolean(options.reducedMotion);
    this.muted = Boolean(options.muted);
    this.bestScore = Math.max(this.bestScore, options.bestScore ?? 0);
    this.bestWave = Math.max(this.bestWave, options.bestWave ?? 0);

    this.world.clear();
    registerHitStopOnWorld(this.world);
    this.rng = new SeededRandom(hashSeedToUint32(this.seedString));

    this.obstacles = [];
    this.barrels = [];
    this.pickups = [];
    this.enemies = [];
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
    this.activeRouteName = 'Sector inicial';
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
    this.tickCount = 0;
    this.simTick = 0;
    this.replayProgress = 0;
    this.replayLabel = '';
    this.ghostState = null;
    this.lastEventText = '';
    this.lastEventTimer = 0;
    this.wasDrifting = false;
    this.wasTurbo = false;
    this.barrelRespawnTimer = 0;
    this.barrelTargetCount = 12;
    this.enemyMultiplier = 1;
    this.hitStopFallbackTimer = 0;
    this.nextEntityId = 1;

    this.player = this.createPlayerState(options.chassisId, options.weaponId);
    this.camera = { x: this.player.x, y: this.player.y, shake: 0 };

    this.generateSector();
    this.spawnWave(1);
    this.phase = 'PLAYING';
    this.emit({ type: 'waveStarted', wave: 1 });
    this.setNotice('Sector activo · Oleada 1');
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
  }

  public setNotice(text: string): void {
    this.lastEventText = text;
    this.lastEventTimer = 2.4;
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
   * Calcula un hash determinista FNV-1a sobre el estado cuantizado usando
   * hashWorldSnapshot() real de @arcadekernel/core.
   */
  public computeDeterministicHash(): string {
    const p = this.player;
    const rngState = (this.rng as unknown as { getState?: () => number }).getState?.() ?? 0;
    const snap = {
      version: 1,
      tick: this.simTick,
      seed: hashSeedToUint32(this.seedString),
      rngState,
      entities: [1],
      componentData: {
        fractureState: {
          1: {
            px: Math.round(p.x * 10),
            py: Math.round(p.y * 10),
            vx: Math.round(p.vx * 10),
            vy: Math.round(p.vy * 10),
            hp: Math.round(p.hp),
            turbo: Math.round(p.turbo * 10),
            score: this.score,
            scrap: this.scrap,
            sector: this.sector,
            wave: this.wave,
            enemies: this.enemies.length,
            bossHp: this.boss ? Math.round(this.boss.hp) : 0,
          },
        },
      },
    };
    return hashWorldSnapshot(snap as unknown as Parameters<typeof hashWorldSnapshot>[0]);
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
      const jitterX = this.rng.range(-48, 48);
      const jitterY = this.rng.range(-36, 36);
      const horizontal = this.rng.nextBoolean();
      const w = horizontal ? this.rng.range(150, 210) : this.rng.range(64, 88);
      const h = horizontal ? this.rng.range(64, 88) : this.rng.range(150, 210);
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
      const size = this.rng.range(54, 72);
      this.obstacles.push({
        id: this.nextEntityId++,
        x: pp.x + this.rng.range(-25, 25) - size / 2,
        y: pp.y + this.rng.range(-30, 30) - size / 2,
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
      const ang = (Math.PI * 2 * i) / count + this.rng.range(-0.35, 0.35);
      const dist = i === 0 ? 0 : this.rng.range(42, 68);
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
    const drones = 3 + Math.min(8, waveNum * 2);
    const turrets = waveNum >= 1 ? Math.min(4, 1 + Math.floor(waveNum / 2)) : 0;
    const rammers = waveNum >= 2 ? Math.min(4, Math.floor((waveNum + 1) / 2)) : 1;
    const artilleries = waveNum >= 3 ? Math.min(3, Math.floor((waveNum - 1) / 2)) : 0;

    for (let i = 0; i < drones; i++) this.spawnEnemy('drone', waveNum);
    for (let i = 0; i < turrets; i++) this.spawnEnemy('turret', waveNum);
    for (let i = 0; i < rammers; i++) this.spawnEnemy('rammer', waveNum);
    for (let i = 0; i < artilleries; i++) this.spawnEnemy('artillery', waveNum);
  }

  private spawnEnemy(role: EnemyRole, waveNum: number): void {
    let x = 200;
    let y = 200;
    for (let attempt = 0; attempt < 18; attempt++) {
      const edge = this.rng.rangeInt(0, 3);
      if (edge === 0) {
        x = this.rng.range(120, ARENA_WIDTH - 120);
        y = this.rng.range(80, 170);
      } else if (edge === 1) {
        x = this.rng.range(ARENA_WIDTH - 170, ARENA_WIDTH - 80);
        y = this.rng.range(120, ARENA_HEIGHT - 120);
      } else if (edge === 2) {
        x = this.rng.range(120, ARENA_WIDTH - 120);
        y = this.rng.range(ARENA_HEIGHT - 170, ARENA_HEIGHT - 80);
      } else {
        x = this.rng.range(80, 170);
        y = this.rng.range(120, ARENA_HEIGHT - 120);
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
    };
    const radiusMap: Record<EnemyRole, number> = {
      drone: 14,
      turret: 22,
      rammer: 21,
      artillery: 20,
    };
    const scoreMap: Record<EnemyRole, number> = {
      drone: 100,
      turret: 240,
      rammer: 220,
      artillery: 280,
    };

    const enemyMutScale = this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1;
    const maxHp = Math.round(baseHp[role] * hpScale * this.enemyMultiplier * enemyMutScale);
    this.enemies.push({
      id: this.nextEntityId++,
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
      stateTimer: this.rng.range(0.8, 1.8),
      telegraphDuration: 0.7,
      telegraphAngle: 0,
      targetX: this.player.x,
      targetY: this.player.y,
      hitFlash: 0,
      scoreValue: scoreMap[role],
    });
  }

  public step(dt: number, input: FractureInput): void {
    const safeDt = Math.min(dt, 0.05);
    this.tickCount++;

    if (this.lastEventTimer > 0) {
      this.lastEventTimer = Math.max(0, this.lastEventTimer - safeDt);
      if (this.lastEventTimer === 0) this.lastEventText = '';
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - safeDt);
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

    this.simTick++;

    // Actualizar reloj de @arcadekernel/core World (gestiona HitStopSystem con propietario único)
    this.world.update(safeDt);
    if (this.hitStopFallbackTimer > 0) {
      this.hitStopFallbackTimer = Math.max(0, this.hitStopFallbackTimer - safeDt);
    }

    const frozen = isWorldHitStopActive(this.world) || this.hitStopFallbackTimer > 0;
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
    this.updateBoss(safeDt);
    this.updatePickups(safeDt);
    this.updateParticles(safeDt);
    this.updateBlastRings(safeDt);
    this.updateFloatingTexts(safeDt);
    this.updateCamera(safeDt, input);

    // Desvanecimiento suave de marcas de derrape
    for (let i = this.skidHistory.length - 1; i >= 0; i--) {
      this.skidHistory[i].alpha -= safeDt * 0.08;
      if (this.skidHistory[i].alpha <= 0) this.skidHistory.splice(i, 1);
    }
    if (this.skidHistory.length > 260) {
      this.skidHistory.splice(0, this.skidHistory.length - 260);
    }

    // Reponer barriles reactivos si quedan pocos
    const aliveBarrels = this.barrels.filter((b) => !b.destroyed).length;
    if (aliveBarrels < 4) {
      this.barrelRespawnTimer += safeDt;
      if (this.barrelRespawnTimer > 9) {
        this.barrelRespawnTimer = 0;
        const bx = this.rng.range(240, ARENA_WIDTH - 240);
        const by = this.rng.range(200, ARENA_HEIGHT - 200);
        this.spawnBarrelCluster(bx, by, 2);
      }
    }

    // Progresión de sector: encrucijada de 2 rutas bifurcadas (GDR-005)
    if (this.enemies.length === 0 && !this.boss) {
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

    // Turbo (Shift) con posible módulo Overdrive
    const hasOverdrive = this.hasModule('overdrive_turbo');
    const wantsTurbo = input.turbo && p.turbo > 4 && (input.throttle >= 0 || speed > 50);
    p.isTurbo = wantsTurbo;
    if (wantsTurbo) {
      p.turbo = Math.max(0, p.turbo - dt * (hasOverdrive ? 28 : 34));
      if (!this.wasTurbo) {
        this.emit({ type: 'turboStart', x: p.x, y: p.y });
      }
    } else {
      p.turbo = Math.min(p.turboMax, p.turbo + dt * (hasOverdrive ? 15.5 : 11));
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

    // Cargar turbo al derrapar con ángulo significativo
    if (drifting && Math.abs(p.slipAngle) > 0.22) {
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
          this.detonateBarrel(b, 'Embestida');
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
      // Polvo y chispas solarizadas
      if (this.tickCount % 2 === 0 && !this.reducedMotion) {
        this.spawnParticle(rlX, rlY, -p.vx * 0.15 + this.rng.range(-45, 45), -p.vy * 0.15 + this.rng.range(-45, 45), 4.5, 0.36, FRACTURE_PALETTE.arenaDust, 'circle');
        this.spawnParticle(rrX, rrY, -p.vx * 0.15 + this.rng.range(-45, 45), -p.vy * 0.15 + this.rng.range(-45, 45), 3.2, 0.22, FRACTURE_PALETTE.amber, 'shard');
      }
    } else if (this.driftTrailLeft.count > 0 && this.tickCount % 3 === 0) {
      // Decaer suavemente la cinta de derrape al recuperar tracción
      this.driftTrailLeft.count = Math.max(0, this.driftTrailLeft.count - 1);
      this.driftTrailRight.count = Math.max(0, this.driftTrailRight.count - 1);
    }

    if (wantsTurbo) {
      const exhaustX = p.x + nfx * (-c.radius - 2);
      const exhaustY = p.y + nfy * (-c.radius - 2);
      pushTrailPoint(this.turboTrail, exhaustX, exhaustY);
      if (this.tickCount % 2 === 0) {
        this.spawnParticle(exhaustX, exhaustY, -nfx * 160 + this.rng.range(-40, 40), -nfy * 160 + this.rng.range(-40, 40), 5, 0.25, FRACTURE_PALETTE.cyan, 'circle');
      }
    } else if (this.turboTrail.count > 0 && this.tickCount % 2 === 0) {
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

    p.fireCooldown = w.cooldown * rapidMul;
    p.muzzleFlash = 0.08;

    const muzzleDist = p.radius + 14;
    const mx = p.x + Math.cos(p.turretAngle) * muzzleDist;
    const my = p.y + Math.sin(p.turretAngle) * muzzleDist;

    const spreadOffset = this.rng.range(-w.spread, w.spread);
    const shotAngle = p.turretAngle + spreadOffset;

    this.spawnProjectile({
      owner: 'player',
      weapon: w.id,
      x: mx,
      y: my,
      vx: Math.cos(shotAngle) * w.projectileSpeed,
      vy: Math.sin(shotAngle) * w.projectileSpeed,
      radius: w.projectileRadius,
      damage: w.damage,
      pierceLeft: w.pierce + extraPierce,
      blastRadius: w.blastRadius > 0 ? Math.round(w.blastRadius * blastMul) : 0,
      ttl: w.ttl,
      targetX: mx + Math.cos(shotAngle) * 280,
      targetY: my + Math.sin(shotAngle) * 280,
    });

    // Retroceso visual mínimo de cámara y partículas de boca de cañón
    if (!this.reducedMotion) {
      this.camera.shake = Math.max(this.camera.shake, w.id === 'rail' ? 5.2 : w.id === 'mortar' ? 4.4 : 1.6);
    }
    this.spawnParticle(mx, my, Math.cos(shotAngle) * 140, Math.sin(shotAngle) * 140, w.id === 'rail' ? 7 : 4.5, 0.12, w.id === 'rail' ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot, 'circle');

    this.emit({ type: 'playerFired', weapon: w.id, x: mx, y: my });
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
              this.detonateBarrel(b, 'Cadena');
            }
            if (proj.blastRadius > 0) {
              this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, true);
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
              proj.active = false;
              break;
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

        // Jefe Núcleo Dragador Mk-III
        if (proj.active && this.boss && !proj.hitIds.includes(this.boss.id)) {
          if (Math.hypot(proj.x - this.boss.x, proj.y - this.boss.y) <= proj.radius + this.boss.radius) {
            proj.hitIds.push(this.boss.id);
            if (proj.blastRadius > 0) {
              this.triggerExplosion(proj.x, proj.y, proj.blastRadius, proj.damage, true);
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

  private updateEnemies(dt: number): void {
    const p = this.player;
    const playerSpeed = Math.hypot(p.vx, p.vy);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const dirToPlayer = Math.atan2(dy, dx);

      if (e.role === 'drone') {
        // Flanqueo ágil en grupo
        const flankOffset = (e.id % 2 === 0 ? 1 : -1) * (dist > 220 ? 0.35 : 0.72);
        const moveAng = dirToPlayer + flankOffset;
        const enemySpdMul = this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1;
        const speed = (155 + Math.min(70, this.wave * 8)) * enemySpdMul;
        e.vx += (Math.cos(moveAng) * speed - e.vx) * Math.min(1, dt * 4);
        e.vy += (Math.sin(moveAng) * speed - e.vy) * Math.min(1, dt * 4);
        e.angle = dirToPlayer;
      } else if (e.role === 'turret') {
        // Telegrafiado láser con predicción real (computeLeadAngle)
        e.vx *= 0.8;
        e.vy *= 0.8;
        e.stateTimer -= dt;
        const leadAng = computeLeadAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 520);
        if (e.state === 'idle') {
          e.angle = leadAng;
          if (e.stateTimer <= 0 && dist < 820) {
            e.state = 'telegraph';
            e.telegraphDuration = 0.75;
            e.stateTimer = e.telegraphDuration;
            e.telegraphAngle = leadAng;
            this.emit({ type: 'enemyTelegraph', role: 'turret', x: e.x, y: e.y });
          }
        } else if (e.state === 'telegraph') {
          const diff = normalizeAngle(leadAng - e.telegraphAngle);
          e.telegraphAngle += clamp(diff, -dt * 0.9, dt * 0.9);
          e.angle = e.telegraphAngle;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.25;
            for (const off of [-0.06, 0, 0.06]) {
              const a = e.telegraphAngle + off;
              this.spawnProjectile({
                owner: 'enemy',
                weapon: 'enemy_bolt',
                x: e.x + Math.cos(a) * 26,
                y: e.y + Math.sin(a) * 26,
                vx: Math.cos(a) * 520,
                vy: Math.sin(a) * 520,
                radius: 5.5,
                damage: 11,
                pierceLeft: 0,
                blastRadius: 0,
                ttl: 1.9,
                targetX: p.x,
                targetY: p.y,
              });
            }
          }
        } else {
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.stateTimer = 1.65;
          }
        }
      } else if (e.role === 'rammer') {
        // Carga hidráulica con carril de aviso en suelo
        e.stateTimer -= dt;
        if (e.state === 'idle') {
          const approachSpeed = 95 * (this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1);
          e.vx += (Math.cos(dirToPlayer) * approachSpeed - e.vx) * Math.min(1, dt * 3);
          e.vy += (Math.sin(dirToPlayer) * approachSpeed - e.vy) * Math.min(1, dt * 3);
          e.angle = dirToPlayer;
          if (e.stateTimer <= 0 && dist < 560) {
            e.state = 'telegraph';
            e.telegraphDuration = 0.72;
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
          if (this.tickCount % 2 === 0 && !this.reducedMotion) {
            this.spawnParticle(e.x, e.y, -e.vx * 0.2, -e.vy * 0.2, 5, 0.25, FRACTURE_PALETTE.amber, 'circle');
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.85;
          }
        } else {
          e.vx *= 0.9;
          e.vy *= 0.9;
          if (e.stateTimer <= 0) {
            e.state = 'idle';
            e.stateTimer = 0.9;
          }
        }
      } else if (e.role === 'artillery') {
        // Mantiene distancia y niega área con mortero telegráfico
        const desiredDist = 420;
        const radial = dist > desiredDist + 40 ? 1 : dist < desiredDist - 40 ? -0.7 : 0;
        const artSpd = 90 * (this.hasMutator('fracture_overclock_enemies') ? 1.18 : 1);
        e.vx += (Math.cos(dirToPlayer) * artSpd * radial - e.vx) * Math.min(1, dt * 3);
        e.vy += (Math.sin(dirToPlayer) * artSpd * radial - e.vy) * Math.min(1, dt * 3);
        e.angle = dirToPlayer;
        e.stateTimer -= dt;
        if (e.state === 'idle' && e.stateTimer <= 0 && dist < 860) {
          e.state = 'telegraph';
          e.telegraphDuration = 0.95;
          e.stateTimer = e.telegraphDuration;
          e.targetX = clamp(p.x + p.vx * 0.35, 100, ARENA_WIDTH - 100);
          e.targetY = clamp(p.y + p.vy * 0.35, 100, ARENA_HEIGHT - 100);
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
          e.stateTimer = 2.4;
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

      e.x = clamp(e.x + e.vx * dt, 40, ARENA_WIDTH - 40);
      e.y = clamp(e.y + e.vy * dt, 40, ARENA_HEIGHT - 40);
      for (const obs of this.obstacles) {
        this.resolveCircleRect(e, obs, 0.25);
      }

      // Contacto enemigo-jugador (recompensa embestida con turbo o chasis pesado)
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
          const contactDmg = e.role === 'rammer' && e.state === 'attack' ? 22 : 12;
          this.damagePlayer(contactDmg);
          this.damageEnemy(e, 8, -nx * 140, -ny * 140);
        }
      }
    }
  }

  private damageEnemy(enemy: FractureEnemy, dmg: number, knockVx: number, knockVy: number): void {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.09;
    enemy.vx += knockVx * 0.4;
    enemy.vy += knockVy * 0.4;

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);

      this.kills++;
      this.combo = Math.min(25, this.combo + 1);
      this.comboTimer = 3.2;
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
      const roll = this.rng.next();
      if (roll < 0.14) this.spawnPickup(enemy.x, enemy.y, 'repair', 18);
      else if (roll < 0.28) this.spawnPickup(enemy.x, enemy.y, 'turbo', 36);

      this.emit({ type: 'enemyKilled', role: enemy.role, x: enemy.x, y: enemy.y });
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
      this.setNotice(`Detonación en cadena x${blasts.length}`);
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

  private openRouteChoice(): void {
    const nextSector = this.sector + 1;
    const nextIsBoss = nextSector % 3 === 0;
    const unowned = MODULE_CATALOG.filter((m) => !this.hasModule(m.id));
    const pool = unowned.length >= 2 ? unowned : MODULE_CATALOG;

    const firstIdx = this.rng.rangeInt(0, pool.length - 1);
    let secondIdx = this.rng.rangeInt(0, pool.length - 1);
    if (secondIdx === firstIdx && pool.length > 1) {
      secondIdx = (firstIdx + 1) % pool.length;
    }

    const riskyMod = pool[firstIdx];
    const safeMod = pool[secondIdx];
    const riskTemplate = RISK_ROUTES[this.rng.rangeInt(0, RISK_ROUTES.length - 1)];
    const safeTemplate = SAFE_ROUTES[this.rng.rangeInt(0, SAFE_ROUTES.length - 1)];

    const riskScrap = 120 + this.sector * 35;
    const safeScrap = 55 + this.sector * 18;
    const nextMulBase = 1 + (nextSector - 1) * 0.08;

    this.routeChoices = [
      {
        id: `route-risk-${nextSector}`,
        routeName: riskTemplate.name,
        riskTier: nextIsBoss ? 'Crítico' : 'Alto',
        rewardSummary: `+${riskScrap} chatarra · +14% casco · 14 barriles`,
        description: riskTemplate.desc,
        moduleId: riskyMod.id,
        moduleName: riskyMod.name,
        moduleEffect: riskyMod.effect,
        scrapBonus: riskScrap,
        healRatio: 0.14,
        barrelCount: 14,
        enemyMultiplier: Number((nextMulBase + 0.18).toFixed(2)),
        nextIsBoss,
      },
      {
        id: `route-safe-${nextSector}`,
        routeName: safeTemplate.name,
        riskTier: 'Moderado',
        rewardSummary: `+${safeScrap} chatarra · +34% casco · 9 barriles`,
        description: safeTemplate.desc,
        moduleId: safeMod.id,
        moduleName: safeMod.name,
        moduleEffect: safeMod.effect,
        scrapBonus: safeScrap,
        healRatio: 0.34,
        barrelCount: 9,
        enemyMultiplier: Number(nextMulBase.toFixed(2)),
        nextIsBoss,
      },
    ];

    this.phase = 'CHOICE';
    this.setNotice(`Sector ${this.sector} despejado · Elige ruta`);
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
      // Bonus adicional si ya poseía el módulo
      this.scrap += 60;
    }

    this.activeRouteName = choice.routeName;
    this.sector++;
    this.wave++;
    this.enemyMultiplier = Math.max(this.enemyMultiplier, choice.enemyMultiplier);
    this.barrelTargetCount = choice.barrelCount;
    this.routeChoices = [];
    this.waveBannerTimer = 2.6;

    // Reponer barriles reactivos según la ruta elegida
    const aliveBarrels = this.barrels.filter((b) => !b.destroyed).length;
    const needed = Math.max(0, this.barrelTargetCount - aliveBarrels);
    const clusters = Math.ceil(needed / 2);
    for (let i = 0; i < clusters; i++) {
      const bx = this.rng.range(240, ARENA_WIDTH - 240);
      const by = this.rng.range(220, ARENA_HEIGHT - 200);
      this.spawnBarrelCluster(bx, by, 2);
    }

    if (this.sector % 3 === 0) {
      this.spawnBoss();
      this.addFloatingText(this.player.x, this.player.y - 36, `Jefe: Núcleo Dragador Mk-III · +${heal} casco`, FRACTURE_PALETTE.amber);
      this.setNotice('Alerta: Núcleo Dragador Mk-III en el sector');
    } else {
      this.spawnWave(this.wave);
      this.addFloatingText(this.player.x, this.player.y - 36, `Sector ${this.sector} · +${heal} casco`, FRACTURE_PALETTE.cyan);
      this.setNotice(`Sector ${this.sector} · ${choice.routeName}`);
    }

    this.phase = 'PLAYING';
    this.emit({ type: 'routeSelected', wave: this.wave });
    this.emit({ type: 'waveStarted', wave: this.wave });
  }

  public spawnBoss(): void {
    const tier = Math.max(1, Math.floor(this.sector / 3));
    const maxHp = Math.round(900 * (1 + (tier - 1) * 0.45));
    this.boss = {
      id: this.nextEntityId++,
      name: 'Núcleo Dragador Mk-III',
      x: ARENA_WIDTH / 2,
      y: 230,
      vx: 0,
      vy: 0,
      radius: 48,
      hp: maxHp,
      maxHp,
      phase: 1,
      phaseLabel: 'Barrido láser',
      state: 'idle',
      stateTimer: 1.2,
      laserAngle: Math.PI / 2,
      laserSweepDir: 1,
      summonTimer: 5.5,
      mortarTimer: 3.4,
      hitFlash: 0,
      weakNodesActive: 2,
      transitionFlash: 0.9,
    };
    this.blastRings.push({
      x: this.boss.x,
      y: this.boss.y,
      radius: 24,
      maxRadius: 210,
      life: 0.5,
      maxLife: 0.5,
      color: FRACTURE_PALETTE.amber,
    });
    this.emit({ type: 'bossPhase', x: this.boss.x, y: this.boss.y, count: 1 });
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    const p = this.player;

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.transitionFlash > 0) b.transitionFlash = Math.max(0, b.transitionFlash - dt);

    // Patrulla lateral suave en la franja superior-central de la arena
    const patrolSpeed = b.phase === 1 ? 0.55 : b.phase === 2 ? 0.85 : 1.15;
    const targetX = ARENA_WIDTH / 2 + Math.sin(this.elapsedSec * patrolSpeed) * 380;
    const targetY = 235 + Math.sin(this.elapsedSec * patrolSpeed * 1.6) * 55;
    b.vx = (targetX - b.x) * 1.6;
    b.vy = (targetY - b.y) * 1.6;
    b.x = clamp(b.x + b.vx * dt, 180, ARENA_WIDTH - 180);
    b.y = clamp(b.y + b.vy * dt, 140, 420);

    // Invocación de drones escolta (tope de 4 simultáneos)
    b.summonTimer -= dt;
    if (b.summonTimer <= 0) {
      b.summonTimer = b.phase === 3 ? 6.5 : 8.5;
      const aliveDrones = this.enemies.filter((e) => e.role === 'drone').length;
      if (aliveDrones < 4) {
        const spawnCount = Math.min(b.phase === 1 ? 1 : 2, 4 - aliveDrones);
        for (let i = 0; i < spawnCount; i++) {
          this.spawnEnemy('drone', this.wave);
          const spawned = this.enemies[this.enemies.length - 1];
          spawned.x = clamp(b.x + (i === 0 ? -90 : 90), 120, ARENA_WIDTH - 120);
          spawned.y = clamp(b.y + 70, 120, ARENA_HEIGHT - 120);
        }
      }
    }

    // Descarga de morteros perimetrales en fases 2 y 3
    if (b.phase >= 2) {
      b.mortarTimer -= dt;
      if (b.mortarTimer <= 0) {
        b.mortarTimer = b.phase === 3 ? 2.5 : 3.8;
        const shells = b.phase === 3 ? 4 : 3;
        for (let i = 0; i < shells; i++) {
          const offsetAng = (Math.PI * 2 * i) / shells + this.rng.range(-0.35, 0.35);
          const spread = i === 0 ? 45 : this.rng.range(110, 210);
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

    // Máquina de estados de ataque principal
    b.stateTimer -= dt;
    if (b.state === 'idle' || b.state === 'barrage' || b.state === 'overdrive') {
      if (b.stateTimer <= 0) {
        b.state = 'telegraph_laser';
        b.stateTimer = b.phase === 1 ? 0.85 : b.phase === 2 ? 0.68 : 0.56;
        const toPlayer = Math.atan2(p.y - b.y, p.x - b.x);
        b.laserSweepDir = this.rng.nextBoolean() ? 1 : -1;
        b.laserAngle = toPlayer - b.laserSweepDir * 0.58;
        this.emit({ type: 'enemyTelegraph', role: 'turret', x: b.x, y: b.y });
      }
      if (b.phase === 3 && this.tickCount % 3 === 0 && !this.reducedMotion) {
        const ang = this.rng.range(0, Math.PI * 2);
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
        b.stateTimer = b.phase === 1 ? 1.35 : b.phase === 2 ? 1.2 : 1.05;
        if (!this.reducedMotion) this.camera.shake = Math.max(this.camera.shake, 5);
      }
    } else if (b.state === 'laser') {
      const sweepSpeed = b.phase === 1 ? 0.92 : b.phase === 2 ? 1.15 : 1.38;
      b.laserAngle += b.laserSweepDir * sweepSpeed * dt;
      const beamLen = 960;
      const ex = b.x + Math.cos(b.laserAngle) * beamLen;
      const ey = b.y + Math.sin(b.laserAngle) * beamLen;
      const distToBeam = pointToSegmentDist(p.x, p.y, b.x, b.y, ex, ey);
      if (distToBeam < p.radius + 11) {
        this.damagePlayer(b.phase === 3 ? 20 : 16);
      }
      if (b.stateTimer <= 0) {
        b.state = b.phase === 2 ? 'barrage' : b.phase === 3 ? 'overdrive' : 'idle';
        b.stateTimer = b.phase === 1 ? 1.55 : b.phase === 2 ? 1.25 : 0.95;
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

  public damageBoss(rawDmg: number): void {
    const b = this.boss;
    if (!b) return;
    // En Fase 3 (núcleo expuesto), el jefe recibe daño aumentado
    const dmg = b.phase === 3 ? Math.round(rawDmg * 1.35) : rawDmg;
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.08;

    const ratio = b.hp / b.maxHp;
    if (b.phase === 1 && ratio <= 0.66 && b.hp > 0) {
      b.phase = 2;
      b.phaseLabel = 'Bombardeo perimetral';
      b.weakNodesActive = 1;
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
        color: FRACTURE_PALETTE.amber,
      });
      this.addFloatingText(b.x, b.y - b.radius - 16, 'Fase 2 · Bombardeo perimetral', FRACTURE_PALETTE.amber);
      this.setNotice('Núcleo Dragador Mk-III · Fase 2');
      this.triggerHitStop(70, HitStopPriority.HIGH);
      this.emit({ type: 'bossPhase', x: b.x, y: b.y, count: 2 });
    } else if (b.phase === 2 && ratio <= 0.33 && b.hp > 0) {
      b.phase = 3;
      b.phaseLabel = 'Sobrecarga crítica';
      b.weakNodesActive = 0;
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
        color: FRACTURE_PALETTE.rust,
      });
      this.addFloatingText(b.x, b.y - b.radius - 16, 'Fase 3 · Núcleo expuesto (+35% daño)', FRACTURE_PALETTE.amberHot);
      this.setNotice('Núcleo Dragador Mk-III · Sobrecarga crítica');
      this.triggerHitStop(90, HitStopPriority.CRITICAL);
      this.emit({ type: 'bossPhase', x: b.x, y: b.y, count: 3 });
    }

    if (b.hp <= 0) {
      const bx = b.x;
      const by = b.y;
      this.boss = null;
      this.kills++;
      const bossBonus = this.addScore(2500);
      this.addFloatingText(bx, by - 20, `Núcleo desmantelado · +${bossBonus}`, FRACTURE_PALETTE.amberHot);
      this.setNotice('Jefe neutralizado · Sector despejado');
      this.triggerHitStop(120, HitStopPriority.CRITICAL);
      if (!this.reducedMotion) this.camera.shake = Math.max(this.camera.shake, 16);

      for (let i = 0; i < 4; i++) {
        this.blastRings.push({
          x: bx + this.rng.range(-45, 45),
          y: by + this.rng.range(-45, 45),
          radius: 18,
          maxRadius: 140 + i * 50,
          life: 0.4 + i * 0.12,
          maxLife: 0.4 + i * 0.12,
          color: i % 2 === 0 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust,
        });
      }
      this.spawnExplosionParticles(bx, by, 38, FRACTURE_PALETTE.amber);

      for (let i = 0; i < 6; i++) this.spawnPickup(bx, by, 'scrap', 20);
      this.spawnPickup(bx, by, 'repair', 32);
      this.spawnPickup(bx, by, 'repair', 32);
      this.spawnPickup(bx, by, 'turbo', 60);
      this.spawnPickup(bx, by, 'turbo', 60);

      // Desmantelar drones escolta restantes para celebrar el despeje
      for (const e of [...this.enemies]) {
        this.spawnExplosionParticles(e.x, e.y, 10, FRACTURE_PALETTE.amber);
        this.kills++;
      }
      this.enemies = [];

      this.emit({ type: 'bossDefeated', x: bx, y: by });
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
    const ang = this.rng.range(0, Math.PI * 2);
    const spd = this.rng.range(50, 120);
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
          this.addFloatingText(p.x, p.y - 22, `+${item.value} integridad`, FRACTURE_PALETTE.repair);
        } else {
          p.turbo = Math.min(p.turboMax, p.turbo + item.value);
          this.addFloatingText(p.x, p.y - 22, `+${item.value} turbo`, FRACTURE_PALETTE.cyan);
        }
        this.emit({ type: 'pickupCollected', kind: item.kind, x: item.x, y: item.y });
        this.pickups.splice(i, 1);
      }
    }
  }

  private triggerHitStop(durationMs: number, priority: HitStopPriority): void {
    const accepted = requestHitStopOnWorld(this.world, durationMs, priority);
    if (!accepted && priority >= HitStopPriority.HIGH) {
      this.hitStopFallbackTimer = Math.max(this.hitStopFallbackTimer, durationMs / 1000);
    }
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
      const ang = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(80, 260);
      this.spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, this.rng.range(2.2, 4.2), this.rng.range(0.14, 0.28), color, 'shard');
    }
  }

  private spawnExplosionParticles(x: number, y: number, count: number, color: string): void {
    const actual = this.reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < actual; i++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(70, 320);
      const isDust = i % 3 === 0;
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        isDust ? this.rng.range(8, 14) : this.rng.range(3, 6),
        isDust ? this.rng.range(0.35, 0.65) : this.rng.range(0.2, 0.42),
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
  ): void {
    const closestX = clamp(body.x, rect.x, rect.x + rect.w);
    const closestY = clamp(body.y, rect.y, rect.y + rect.h);
    const dx = body.x - closestX;
    const dy = body.y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= body.radius * body.radius) return;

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
      hitStopActive: isWorldHitStopActive(this.world) || this.hitStopFallbackTimer > 0,
      muted: this.muted,
      lastEventText: this.lastEventText,
      waveBannerTimer: this.waveBannerTimer,
      integrityAlert: hpRatio <= 0.28,
      sector: this.sector,
      activeRouteName: this.activeRouteName,
      activeModules: this.activeModules,
      routeChoices: this.routeChoices,
      boss: this.boss
        ? {
            name: this.boss.name,
            hp: Math.ceil(this.boss.hp),
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
            phaseLabel: this.boss.phaseLabel,
            state: this.boss.state,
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
