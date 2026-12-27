export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'CHOICE' | 'REPLAY' | 'GAME_OVER';
export type AppView = 'play' | 'garage' | 'contracts' | 'guide';

export type SectorModuleId =
  | 'overdrive_turbo'
  | 'pierce_rounds'
  | 'reactive_armor'
  | 'blast_expander'
  | 'scrap_magnet'
  | 'rapid_loader';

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
}

export interface FractureBossState {
  id: number;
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
  state: 'idle' | 'telegraph_laser' | 'laser' | 'barrage' | 'overdrive';
  stateTimer: number;
  laserAngle: number;
  laserSweepDir: 1 | -1;
  summonTimer: number;
  mortarTimer: number;
  hitFlash: number;
  weakNodesActive: number;
  transitionFlash: number;
}

export type ChassisId = 'interceptor' | 'siege' | 'harpoon';
export type WeaponId = 'cannon' | 'rail' | 'mortar';
export type EnemyRole = 'drone' | 'turret' | 'rammer' | 'artillery';
export type EnemyState = 'idle' | 'telegraph' | 'attack' | 'recover';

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
    turboPower: 1.38,
    turboMax: 115,
    turboDriftCharge: 20,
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
    turboDriftCharge: 38,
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
}

export interface FractureObstacle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'wall' | 'bunker' | 'pillar';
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
  activeRouteName: string;
  activeModules: Array<{ id: SectorModuleId; name: string }>;
  routeChoices: RouteChoiceOption[];
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    phaseLabel: string;
    state: FractureBossState['state'];
  } | null;
  scoreMultiplier: number;
  activeMutators: string[];
  replayProgress: number;
  replaySpeed: 1 | 2;
  replayLabel: string;
  ghostActive: boolean;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  isDrifting: boolean;
  isTurbo: boolean;
}

export interface ReplayVerificationResult {
  verified: boolean;
  divergenceTick: number;
  finalHash: string;
  totalTicks: number;
}

export interface SavedReplayEntry {
  id: string;
  createdAt: string;
  seed: string;
  chassisId: ChassisId;
  weaponId: WeaponId;
  activeMutators: string[];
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

export interface FractureStoredProgress {
  bestScore: number;
  bestTimeSec: number;
  bestWave: number;
  totalScrap: number;
  runsCompleted: number;
  bossesDefeated: number;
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
}

export type FractureEventName =
  | 'playerFired'
  | 'enemyKilled'
  | 'enemyTelegraph'
  | 'playerHit'
  | 'chainBlast'
  | 'barrelExploded'
  | 'pickupCollected'
  | 'driftStart'
  | 'turboStart'
  | 'waveStarted'
  | 'routeSelected'
  | 'bossPhase'
  | 'bossDefeated'
  | 'gameOver';

export interface FractureEventPayload {
  type: FractureEventName;
  x?: number;
  y?: number;
  weapon?: WeaponId;
  role?: EnemyRole;
  count?: number;
  kind?: 'scrap' | 'repair' | 'turbo';
  intensity?: number;
  wave?: number;
}
