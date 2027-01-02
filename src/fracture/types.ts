import type { BiomeId } from './biomes';
import type { FractureLocale } from './i18n';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'CHOICE'
  | 'REPLAY'
  | 'VICTORY'
  | 'GAME_OVER';
export type ExpeditionMode =
  | 'campaign'
  | 'endless'
  | 'tutorial'
  | 'time_trial'
  | 'drift_challenge'
  | 'slalom';
export type AppView = 'play' | 'garage' | 'contracts' | 'guide';
export type BossKind = 'dredger_mk3' | 'slag_sovereign' | 'voltaic_guardian';

export const CAMPAIGN_FINAL_SECTOR = 6;

export type SectorModuleId =
  | 'overdrive_turbo'
  | 'pierce_rounds'
  | 'reactive_armor'
  | 'blast_expander'
  | 'scrap_magnet'
  | 'rapid_loader'
  | 'drifter_core'
  | 'ramrunner_rig'
  | 'stormrunner_coil'
  | 'mobile_gunner';

export type ImpactTier = 'normal' | 'critical' | 'weak_point' | 'kill' | 'chain' | 'boss_phase';

export type SectorEventKind = 'convoy' | 'ambush';
export type SectorEventPhase = 'warning' | 'active' | 'resolved';
export type SectorEventOutcome = 'intercepted' | 'escaped' | 'cleared' | 'expired';

export interface SectorEventState {
  kind: SectorEventKind;
  phase: SectorEventPhase;
  timer: number;
  maxTimer: number;
  outcome?: SectorEventOutcome;
  targetId?: number;
  waypoints: Array<{ x: number; y: number }>;
  waypointIndex: number;
  escortIds: number[];
}

export type CosmeticCategory = 'livery' | 'trail' | 'reticle';
export type LiveryId = 'industrial' | 'amber_oxide' | 'voltaic_frost' | 'charcoal_night';
export type TrailCosmeticId = 'tactical_rubber' | 'solar_ember' | 'cyan_arc' | 'acid_emerald';
export type ReticleCosmeticId = 'standard' | 'industrial_cross' | 'cyan_diamond' | 'mortar_ring';
export type CosmeticId = LiveryId | TrailCosmeticId | ReticleCosmeticId;

export interface EquippedCosmetics {
  livery: LiveryId;
  trail: TrailCosmeticId;
  reticle: ReticleCosmeticId;
}

export interface CosmeticItem {
  id: CosmeticId;
  category: CosmeticCategory;
  price: number;
  isBase: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
}

export type WeatherKind = 'sandstorm' | 'crosswind' | 'rain';
export type WeatherPhase = 'warning' | 'active' | 'clearing';

export interface WeatherState {
  kind: WeatherKind;
  phase: WeatherPhase;
  timer: number;
  duration: number;
  intensity: number;
  windAngle: number;
}

export type SynergyId =
  | 'voltaic_drift'
  | 'overcharged_ram'
  | 'scrap_storm'
  | 'storm_magnet';

export interface SynergyDefinition {
  id: SynergyId;
  modules: readonly [SectorModuleId, SectorModuleId];
}

export type StoryPropKind =
  | 'abandoned_wreck'
  | 'signal_relay'
  | 'warning_beacon'
  | 'black_box_cache'
  | 'valve_pump';

export type TransponderFragmentId =
  | 'frag_static_echo'
  | 'frag_squad_callsign'
  | 'frag_foundry_stamp'
  | 'frag_full_warning';

export type DischargePhase = 'idle' | 'warning' | 'surge' | 'interrupted';

export interface CoreDischargeState {
  phase: DischargePhase;
  timer: number;
  maxTimer: number;
  cycleCount: number;
  intensity: number;
}

export interface ReplayFactionTerritory {
  standings: Record<FactionId, FactionStanding>;
  valveRemovedAtStart: boolean;
  delayedRouteAtStart: boolean;
  activeOperationId: OperationId | null;
  evacuationBonus: number;
  transponderFragmentsAtStart: TransponderFragmentId[];
}

export type RelicId =
  | 'experimental_core'
  | 'military_log'
  | 'industrial_blueprint'
  | 'black_box'
  | 'unknown_tech';

export type WorldFlagId =
  | 'convoy_disrupted'
  | 'foundry_sabotaged'
  | 'salt_beacon_decoded'
  | 'dredger_cleared'
  | 'sovereign_fallen'
  | 'warden_opened'
  | 'line_sealed'
  | 'trusted_contact';

export type OperationId =
  | 'op_last_convoy'
  | 'op_unsigned_fire'
  | 'op_salt_echo'
  | 'op_dir_lockdown'
  | 'op_nom_convoy_corridor'
  | 'op_sal_bypass_rig'
  | 'op_rem_signal_ledger';

export type OperationCategory = 'story_core' | 'faction_exclusive';

export interface StoryProp {
  id: number;
  kind: StoryPropKind;
  x: number;
  y: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  scanProgress: number;
  scanned: boolean;
  destroyed: boolean;
  relicId?: RelicId;
  fragmentId?: TransponderFragmentId;
  holdProgress?: number;
  valveStatus?: ValveStatus;
  hitFlash: number;
}

export interface ChallengeGate {
  id: number;
  x: number;
  y: number;
  angle: number;
  width: number;
  passed: boolean;
  index: number;
}

export interface ChallengeState {
  mode: 'time_trial' | 'drift_challenge' | 'slalom';
  gates: ChallengeGate[];
  currentGateIndex: number;
  timeRemaining: number;
  targetScore: number;
  score: number;
  completed: boolean;
  bestTimeSec?: number;
  gatesPassed: number;
  gatesTotal: number;
}

export interface RouteChoiceOption {
  id: string;
  routeName: string;
  riskTier: 'Moderado' | 'Alto' | 'Crítico';
  rewardSummary: string;
  description: string;
  moduleId: SectorModuleId;
  moduleName: string;
  moduleEffect: string;
  scrapBonus: number;
  healRatio: number;
  barrelCount: number;
  enemyMultiplier: number;
  nextIsBoss: boolean;
  nextBossName?: string;
  routeTemplateKind?: 'risk' | 'safe';
  routeTemplateIndex?: number;
  completesSynergyId?: SynergyId;
}

export interface BossWeakNode {
  angle: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface FractureBossState {
  id: number;
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  phaseLabel: string;
  state: 'idle' | 'telegraph_laser' | 'laser' | 'barrage' | 'overdrive' | 'telegraph_dash' | 'dash' | 'shock_ring';
  stateTimer: number;
  laserAngle: number;
  laserSweepDir: 1 | -1;
  dashTargetX: number;
  dashTargetY: number;
  summonTimer: number;
  mortarTimer: number;
  ringTimer: number;
  hitFlash: number;
  weakNodesActive: number;
  weakNodes: BossWeakNode[];
  transitionFlash: number;
}

export interface FractureMine {
  id: number;
  x: number;
  y: number;
  radius: number;
  blastRadius: number;
  armTimer: number;
  fuseTimer: number;
  maxFuse: number;
  triggered: boolean;
  ttl: number;
}

export interface FractureElectricZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface LightningArcFX {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

export interface TutorialStepState {
  index: number;
  total: number;
  title: string;
  instruction: string;
  progress: number;
  completed: boolean;
}

export type ChassisId = 'interceptor' | 'siege' | 'harpoon';
export type WeaponId = 'cannon' | 'rail' | 'mortar' | 'scatter' | 'tesla';
export type EnemyRole =
  | 'drone'
  | 'turret'
  | 'rammer'
  | 'artillery'
  | 'miner'
  | 'shield'
  | 'repairer'
  | 'hunter';
export type EnemyState = 'idle' | 'telegraph' | 'attack' | 'recover' | 'stun';
export type EnemyAttackKind = 'dive' | 'bolt' | 'charge' | 'lunge' | 'burst' | 'mine' | 'heal' | 'intercept';

export interface ChassisSpec {
  id: ChassisId;
  name: string;
  code: string;
  role: string;
  description: string;
  maxHp: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  turnRate: number;
  driftGrip: number;
  normalGrip: number;
  turboPower: number;
  turboMax: number;
  turboDriftCharge: number;
  turboDrainRate: number;
  turboRegenRate: number;
  turboMinThreshold: number;
  radius: number;
  ramDamage: number;
  stats: {
    speed: number;
    drift: number;
    armor: number;
    turbo: number;
  };
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  role: string;
  description: string;
  cooldown: number;
  damage: number;
  projectileSpeed: number;
  projectileRadius: number;
  spread: number;
  burstCount: number;
  pierce: number;
  blastRadius: number;
  ttl: number;
  telegraphCharge: number;
  stats: {
    damage: number;
    cadence: number;
    control: number;
  };
}

export const CHASSIS_LIST: ChassisSpec[] = [
  {
    id: 'interceptor',
    name: 'Interceptor K-4',
    code: 'K-4',
    role: 'Velocidad y derrape ágil',
    description: 'Chasis ligero pensado para cruzar líneas de fuego derrapando sin perder inercia.',
    maxHp: 90,
    maxSpeed: 390,
    reverseSpeed: 155,
    accel: 640,
    turnRate: 3.35,
    driftGrip: 1.55,
    normalGrip: 7.4,
    turboPower: 1.48,
    turboMax: 100,
    turboDriftCharge: 26,
    turboDrainRate: 27,
    turboRegenRate: 14.5,
    turboMinThreshold: 3,
    radius: 19,
    ramDamage: 18,
    stats: { speed: 94, drift: 92, armor: 52, turbo: 84 },
  },
  {
    id: 'siege',
    name: 'Asedio B-9',
    code: 'B-9',
    role: 'Blindaje pesado y embestida',
    description: 'Plataforma acorazada con doble margen de integridad y empuje demoledor contra enjambres.',
    maxHp: 145,
    maxSpeed: 310,
    reverseSpeed: 130,
    accel: 470,
    turnRate: 2.55,
    driftGrip: 2.05,
    normalGrip: 6.4,
    turboPower: 1.42,
    turboMax: 120,
    turboDriftCharge: 20,
    turboDrainRate: 44,
    turboRegenRate: 9.2,
    turboMinThreshold: 8,
    radius: 23,
    ramDamage: 42,
    stats: { speed: 68, drift: 62, armor: 96, turbo: 72 },
  },
  {
    id: 'harpoon',
    name: 'Arponero V-2',
    code: 'V-2',
    role: 'Equilibrio y turbo por derrape',
    description: 'Recupera turbo rápido al encadenar curvas abiertas y castiga los flancos enemigos.',
    maxHp: 112,
    maxSpeed: 350,
    reverseSpeed: 142,
    accel: 560,
    turnRate: 2.95,
    driftGrip: 1.72,
    normalGrip: 7.0,
    turboPower: 1.44,
    turboMax: 110,
    turboDriftCharge: 42,
    turboDrainRate: 33,
    turboRegenRate: 11.2,
    turboMinThreshold: 4,
    radius: 21,
    ramDamage: 28,
    stats: { speed: 82, drift: 86, armor: 72, turbo: 95 },
  },
];

export const WEAPON_LIST: WeaponSpec[] = [
  {
    id: 'cannon',
    name: 'Cañón rotativo de chatarra',
    shortName: 'Cañón rotativo',
    role: 'Cadencia alta contra enjambres',
    description: 'Ráfaga continua de dispersión moderada para barrer drones y activar barriles cercanos.',
    cooldown: 0.135,
    damage: 14,
    projectileSpeed: 760,
    projectileRadius: 4.5,
    spread: 0.08,
    burstCount: 1,
    pierce: 0,
    blastRadius: 0,
    ttl: 1.15,
    telegraphCharge: 0,
    stats: { damage: 58, cadence: 94, control: 68 },
  },
  {
    id: 'rail',
    name: 'Lanza de arco',
    shortName: 'Lanza de arco',
    role: 'Perforante contra armadura',
    description: 'Descarga eléctrica veloz que atraviesa múltiples objetivos y rompe torretas en línea.',
    cooldown: 0.58,
    damage: 54,
    projectileSpeed: 1180,
    projectileRadius: 6,
    spread: 0.008,
    burstCount: 1,
    pierce: 3,
    blastRadius: 0,
    ttl: 0.95,
    telegraphCharge: 0.12,
    stats: { damage: 95, cadence: 46, control: 72 },
  },
  {
    id: 'mortar',
    name: 'Mortero de fragmentación',
    shortName: 'Mortero',
    role: 'Control de zona y cadenas',
    description: 'Proyectil pesado de impacto explosivo que desata reacciones en cadena entre barriles.',
    cooldown: 0.72,
    damage: 44,
    projectileSpeed: 470,
    projectileRadius: 8,
    spread: 0.04,
    burstCount: 1,
    pierce: 0,
    blastRadius: 96,
    ttl: 1.35,
    telegraphCharge: 0,
    stats: { damage: 84, cadence: 38, control: 96 },
  },
  {
    id: 'scatter',
    name: 'Escopeta de escoria',
    shortName: 'Escopeta',
    role: 'Abanico pesado a corta distancia',
    description: 'Dispara 5 postas incandescentes en cono cerrado con alto empuje y castigo letal en derrape cercano.',
    cooldown: 0.48,
    damage: 14,
    projectileSpeed: 690,
    projectileRadius: 4.5,
    spread: 0.34,
    burstCount: 5,
    pierce: 0,
    blastRadius: 0,
    ttl: 0.46,
    telegraphCharge: 0,
    stats: { damage: 90, cadence: 58, control: 82 },
  },
  {
    id: 'tesla',
    name: 'Bobina Tesla',
    shortName: 'Tesla',
    role: 'Arco eléctrico en cadena',
    description: 'Lanza un arco instantáneo que salta entre hasta 3 hostiles o barriles próximos e ignora blindajes frontales.',
    cooldown: 0.42,
    damage: 28,
    projectileSpeed: 980,
    projectileRadius: 5,
    spread: 0.02,
    burstCount: 1,
    pierce: 2,
    blastRadius: 0,
    ttl: 0.45,
    telegraphCharge: 0,
    stats: { damage: 76, cadence: 64, control: 92 },
  },
];

export function getChassisSpec(id: ChassisId): ChassisSpec {
  return CHASSIS_LIST.find((c) => c.id === id) ?? CHASSIS_LIST[0];
}

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return WEAPON_LIST.find((w) => w.id === id) ?? WEAPON_LIST[0];
}

export interface FractureInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  drift: boolean;
  turbo: boolean;
  fire: boolean;
  aimWorldX: number;
  aimWorldY: number;
  interact?: boolean;
}

export interface FractureObstacle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'wall' | 'bunker' | 'pillar' | 'barricade';
  material?: 'concrete' | 'metal' | 'scrap';
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
}

export interface FractureBarrel {
  id: number;
  x: number;
  y: number;
  radius: number;
  blastRadius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  flashTimer: number;
}

export interface FracturePickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  kind: 'scrap' | 'repair' | 'turbo';
  ttl: number;
}

export interface FractureEnemy {
  id: number;
  role: EnemyRole;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  state: EnemyState;
  stateTimer: number;
  telegraphDuration: number;
  telegraphAngle: number;
  targetX: number;
  targetY: number;
  hitFlash: number;
  scoreValue: number;
  /** Escudo direccional opcional para el arquetipo Escudo de choque */
  shieldArc?: number;
  /** Enfriamiento interno de evasión lateral para roles ágiles */
  dodgeCooldown?: number;
  /** Índice de patrón de ataque para torretas (0: abanico 3, 1: abanico 5, 2: par rápido) */
  patternIndex?: number;
  /** Subtipo de ataque activo o telegrafiado (determinista) */
  aiAttackKind?: EnemyAttackKind;
  /** Dirección preferente de flanqueo (+1 / -1) para pinzas reales */
  flankSign?: 1 | -1;
  /** Tiempo acumulado sin línea de visión directa hacia el jugador */
  blockedTimer?: number;
  /** Tiempo acumulado casi inmóvil mientras intenta desplazarse */
  stallTimer?: number;
  /** Última posición muestreada para detección anti-atasco */
  lastPosX?: number;
  lastPosY?: number;
  /** Temporizador y ángulo de maniobra de desbloqueo determinista */
  unstickTimer?: number;
  unstickAngle?: number;
  /** Temporizador de aturdimiento por choque de ariete contra muro/búnker */
  stunTimer?: number;
  /** Enfriamiento específico de ataque (separado del timer de estado cuando aplica) */
  attackCooldown?: number;
  /** Indica si la torreta ya fijó ángulo antes de disparar */
  lockOn?: boolean;
  /** Indica si posee ficha activa del coordinador de escuadrón */
  hasAttackToken?: boolean;
  /** ID de aliado actualmente curado por el enemigo repairer */
  healTargetId?: number;
  /** Punto de intercepción predicho por el enemigo hunter */
  interceptX?: number;
  interceptY?: number;
  /** Marca cuando un enemigo sale despedido por embestida del jugador para cadenas */
  launchedByRam?: number;
  launchedCauseId?: number;
  /** Marca si es el transporte de un evento de convoy */
  isConvoyTarget?: boolean;
}

export interface FractureProjectile {
  active: boolean;
  id: number;
  owner: 'player' | 'enemy';
  weapon: WeaponId | 'enemy_bolt' | 'enemy_mortar';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  blastRadius: number;
  ttl: number;
  maxTtl: number;
  hitIds: number[];
  targetX: number;
  targetY: number;
  submunition?: boolean;
}

export interface FractureParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'shard' | 'ring';
}

export interface FractureFloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface FractureBlastRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FractureHudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  hpLabel: 'Óptimo' | 'Estable' | 'Daño' | 'Crítico';
  turbo: number;
  turboMax: number;
  speedKmh: number;
  isDrifting: boolean;
  isTurbo: boolean;
  driftBonusActive?: boolean;
  driftGrazes?: number;
  nearMisses?: number;
  slipDeg: number;
  scrap: number;
  score: number;
  combo: number;
  comboTimer: number;
  wave: number;
  enemiesRemaining: number;
  kills: number;
  chainDetonations: number;
  elapsedSec: number;
  weaponCooldownRatio: number;
  weaponId: WeaponId;
  chassisId: ChassisId;
  seed: string;
  bestScore: number;
  bestWave: number;
  fps: number;
  hitStopActive: boolean;
  muted: boolean;
  lastEventText: string;
  waveBannerTimer: number;
  integrityAlert: boolean;
  sector: number;
  expeditionMode: ExpeditionMode;
  biomeId: BiomeId;
  biomeName: string;
  biomeSubtitle: string;
  biomeBannerTimer: number;
  activeRouteName: string;
  activeModules: Array<{ id: SectorModuleId; name: string }>;
  routeChoices: RouteChoiceOption[];
  tutorialStep: TutorialStepState | null;
  boss: {
    kind: BossKind;
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    phaseLabel: string;
    state: FractureBossState['state'];
    weakNodesAlive: number;
  } | null;
  scoreMultiplier: number;
  activeMutators: string[];
  replayProgress: number;
  replaySpeed: 1 | 2;
  replayLabel: string;
  ghostActive: boolean;
  sectorEvent?: {
    kind: SectorEventKind;
    phase: SectorEventPhase;
    timer: number;
    maxTimer: number;
    outcome?: SectorEventOutcome;
  } | null;
  challenge?: {
    mode: 'time_trial' | 'drift_challenge' | 'slalom';
    currentGateIndex: number;
    gatesPassed: number;
    gatesTotal: number;
    timeRemaining: number;
    score: number;
    targetScore: number;
    completed: boolean;
  } | null;
  weather?: WeatherState | null;
  activeSynergies?: SynergyId[];
  storyProps?: StoryProp[];
  transponder?: {
    fragments: number;
    totalFragments: number;
    signalStrength: number;
    delayed: boolean;
    lastFragmentId: TransponderFragmentId | null;
  };
  discharge?: CoreDischargeState | null;
  valveInteract?: {
    propId: number;
    status: ValveStatus;
    holdProgress: number;
    inRange: boolean;
  } | null;
  evacuationInSector?: {
    delivered: number;
    alliedEscort: boolean;
    hostilesBoosted: boolean;
  } | null;
  valveStatus?: ValveStatus;
  delayedRoute?: boolean;
  campaignFinalePending?: boolean;
  factionTerritory?: ReplayFactionTerritory | null;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  isDrifting: boolean;
  isTurbo: boolean;
  chassisId?: ChassisId;
  weaponId?: WeaponId;
}

export interface ReplayVerificationResult {
  verified: boolean;
  divergenceTick: number;
  finalHash: string;
  totalTicks: number;
}

export type StorageReadError = 'missing' | 'corrupt' | 'unsupported-version' | 'storage-unavailable';
export type StorageWriteError = 'quota-exceeded' | 'storage-unavailable';

export type StorageResult<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E; detail?: string };

export type SaveReplayOutcome = 'saved' | 'saved-compact' | 'failed';

export type HitStopRequestOutcome = 'accepted' | 'rejected-by-policy' | 'system-unavailable';

export interface SavedReplayEntry {
  id: string;
  version?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
  createdAt: string;
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  expeditionMode?: ExpeditionMode;
  activeMutators: string[];
  territory?: ReplayFactionTerritory;
  score: number;
  sector: number;
  durationSec: number;
  totalTicks: number;
  finalHash: string;
  divergenceTick: number;
  routeChoicesByTick: Record<string, number>;
  inputs: Array<{ t: number; b: number; a?: [number, number] }>;
  ghost: GhostSample[];
}

export interface FractureMutatorInfo {
  id: string;
  name: string;
  description: string;
  polarity: 'beneficial' | 'risk';
  scoreDelta: number;
  rarity: string;
}

export interface PilotAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export type TouchControlsMode = 'auto' | 'on' | 'off';

export type FactionId = 'directorate' | 'iron_nomads' | 'salvagers_union' | 'remnants';
export type FactionStanding = 'hostile' | 'cautious' | 'neutral' | 'allied';
export type NarrativeChapterId =
  | 'chapter_1'
  | 'chapter_2'
  | 'chapter_3'
  | 'chapter_4'
  | 'chapter_5'
  | 'chapter_6';
export type NarrativeLogId =
  | 'patio_manifest'
  | 'patio_convoy_ping'
  | 'patio_dredger_box'
  | 'foundry_ignition'
  | 'foundry_armor_order'
  | 'foundry_sovereign_tape'
  | 'salt_carrier_wave'
  | 'salt_quarantine_seal'
  | 'salt_master_archive'
  | 'fac_directorate_memo'
  | 'fac_nomads_chart'
  | 'fac_salvagers_spec'
  | 'fac_remnants_oath';
export type NarrativeDilemmaId =
  | 'dilemma_first_event'
  | 'dilemma_dredger_box'
  | 'dilemma_sovereign_ledger'
  | 'dilemma_salt_truth';
export type ValveStatus = 'pending' | 'intact' | 'dismantled';
export type IlanMemoryLevel = 'full' | 'faded';
export type FinalGateChoice = 'open' | 'seal';
export type CampaignFinaleStage =
  | 'CAMPAIGN_RUNNING'
  | 'K9_DEFEATED'
  | 'FINAL_CONVERSATION'
  | 'CONFESS_OR_REMAIN_SILENT'
  | 'OPEN_OR_SEAL'
  | 'ENDING_SCENE'
  | 'EPILOGUE'
  | 'CAMPAIGN_COMPLETED';
export type EndingKey = 'open_confess' | 'open_silent' | 'seal_confess' | 'seal_silent';
export type EvacuationLevel = 'minimal' | 'partial' | 'broad';
export type EpisodeBeat = 'intrigue' | 'discovery' | 'revelation' | 'anticipation';
export type OpenQuestionId =
  | 'q_who_is_calling'
  | 'q_valve_price'
  | 'q_foundry_supplies'
  | 'q_who_closed_gate'
  | 'q_full_signal'
  | 'q_after_the_turn';

export interface NarrativeEpisodeState {
  episodeNumber: number;
  intrigueShown: boolean;
  discoveryUnlocked: boolean;
  revelationUnlocked: boolean;
  anticipationPending: boolean;
  openQuestionId: OpenQuestionId;
  lastOutcome: 'victory' | 'defeat' | null;
}

export type NarrativeSpeakerId =
  | 'vela'
  | 'sora'
  | 'brask'
  | 'maren'
  | 'kael'
  | 'ilan'
  | 'k9'
  | 'custodian'
  | 'dredger_mk3'
  | 'slag_sovereign'
  | 'voltaic_guardian'
  | FactionId;

export interface NarrativeTransmission {
  id: string;
  speaker: NarrativeSpeakerId;
  faction?: FactionId;
  channel:
    | 'boss_pre'
    | 'boss_post'
    | 'biome'
    | 'event'
    | 'ending'
    | 'prop'
    | 'relic'
    | 'operation'
    | 'episode'
    | 'canon_scene';
  titleKey: string;
  bodyKey: string;
  durationMs: number;
  epilogueFaction?: FactionId;
  relicId?: RelicId;
  propKind?: StoryPropKind;
  operationId?: OperationId;
  priority?: 1 | 2 | 3;
}

export interface NarrativeState {
  unlockedChapters: NarrativeChapterId[];
  unlockedLogs: NarrativeLogId[];
  factionReputation: Record<FactionId, number>;
  resolvedDilemmas: Record<string, 0 | 1>;
  pendingDilemmaId: NarrativeDilemmaId | null;
  lastDecisionByFaction: Partial<Record<FactionId, NarrativeDilemmaId>>;
  transmissionsSeen: string[];
  sectorEventsResolved: number;
  /** @deprecated Legacy field tolerated on save migration; does not drive canon endings. */
  epilogueFaction: FactionId | null;
  activeOperationId: OperationId | null;
  operationStepProgress: Partial<Record<OperationId, number[]>>;
  completedOperationIds: OperationId[];
  recoveredRelics: RelicId[];
  claimedRelicRewards: RelicId[];
  worldFlags: WorldFlagId[];
  storyPropsInteracted: number;
  episode: NarrativeEpisodeState;
  valveStatus: ValveStatus;
  valveFactionId: FactionId;
  detourTaken: boolean;
  ilanMemoryLevel: IlanMemoryLevel;
  confessedToIlan: boolean | null;
  finalGateChoice: FinalGateChoice | null;
  chapter2Resolved: boolean;
  chapter4Seen: boolean;
  chapter5Seen: boolean;
  commonEpilogueSeen: boolean;
  lastRunAnticipationReady: boolean;
  transponderFragments: TransponderFragmentId[];
  evacuationProgress: number;
  truthRevealedToSora: boolean;
  dischargeInterruptsSeen: number;
  finaleStage: CampaignFinaleStage;
}

export interface LastSignalState {
  transponderFragments: number;
  secondaryValveRemoved: boolean;
  tookDelayedRoute: boolean;
  evacuationProgress: number;
  truthRevealedToSora: boolean;
  truthConfessedToIlan: boolean;
  finalDecision: 'opened' | 'sealed' | null;
}

export interface FractureStoredProgress {
  bestScore: number;
  bestTimeSec: number;
  bestWave: number;
  totalScrap: number;
  runsCompleted: number;
  campaignWins: number;
  bossesDefeated: number;
  bossKindsDefeated: BossKind[];
  biomesVisited: BiomeId[];
  newWeaponsUsed: WeaponId[];
  importedReplaysCount: number;
  tutorialCompleted: boolean;
  maxChainSeen: number;
  verifiedReplaysCount: number;
  selectedChassis: ChassisId;
  selectedWeapon: WeaponId;
  activeMutators: string[];
  activeGhostId: string | null;
  lastSeed: string;
  muted: boolean;
  touchMode: TouchControlsMode;
  reducedMotion: boolean;
  locale?: FractureLocale;
  steerSensitivity?: number;
  touchCountersteerAssist?: boolean;
  unlockedCosmetics?: string[];
  equippedCosmetics?: EquippedCosmetics;
  narrative?: NarrativeState;
}

export type FractureEventName =
  | 'playerFired'
  | 'enemyKilled'
  | 'enemyTelegraph'
  | 'playerHit'
  | 'chainBlast'
  | 'barrelExploded'
  | 'mineDeployed'
  | 'shieldDeflect'
  | 'driftGraze'
  | 'driftExit'
  | 'nearMiss'
  | 'maneuver'
  | 'surfaceChange'
  | 'collisionImpact'
  | 'barricadeDamaged'
  | 'barricadeDestroyed'
  | 'tractionRecovered'
  | 'impactSeverity'
  | 'chainReaction'
  | 'sectorEventStarted'
  | 'sectorEventResolved'
  | 'challengeGatePassed'
  | 'challengeCompleted'
  | 'weatherChanged'
  | 'weatherEnded'
  | 'synergyUnlocked'
  | 'synergyTriggered'
  | 'storyPropScanned'
  | 'storyPropDestroyed'
  | 'relicRecovered'
  | 'fragmentRecovered'
  | 'valveHoldProgress'
  | 'valveDismantled'
  | 'valveHoldCancelled'
  | 'evacuationConvoyResolved'
  | 'dischargeCyclePhase'
  | 'pickupCollected'
  | 'driftStart'
  | 'turboStart'
  | 'waveStarted'
  | 'routeSelected'
  | 'biomeChanged'
  | 'bossPhase'
  | 'bossDefeated'
  | 'campaignVictory'
  | 'tutorialCompleted'
  | 'gameOver';

export interface FractureEventPayload {
  type: FractureEventName;
  x?: number;
  y?: number;
  weapon?: WeaponId;
  role?: EnemyRole;
  bossKind?: BossKind;
  biomeId?: BiomeId;
  count?: number;
  kind?: 'scrap' | 'repair' | 'turbo';
  intensity?: number;
  wave?: number;
  quality?: 'none' | 'poor' | 'stable' | 'excellent';
  maneuver?:
    | 'handbrake_turn'
    | 'power_slide'
    | 'j_turn'
    | 'countersteer'
    | 'slalom'
    | 'drift_cancel';
  surface?: 'asphalt' | 'sand' | 'oil' | 'slag' | 'brine' | 'scrap' | 'coolant';
  material?: 'concrete' | 'metal' | 'scrap';
  severity?: number;
  tangential?: boolean;
  flowChain?: number;
  impactTier?: ImpactTier;
  causeId?: number;
  chainDepth?: number;
  sectorEventKind?: SectorEventKind;
  sectorEventOutcome?: SectorEventOutcome;
  gateIndex?: number;
  challengeMode?: 'time_trial' | 'drift_challenge' | 'slalom';
  weatherKind?: WeatherKind;
  weatherPhase?: WeatherPhase;
  windAngle?: number;
  synergyId?: SynergyId;
  propKind?: StoryPropKind;
  relicId?: RelicId;
  fragmentId?: TransponderFragmentId;
  valveHoldProgress?: number;
  dischargePhase?: DischargePhase;
  evacuationDelta?: number;
  territoryFaction?: FactionId;
}
