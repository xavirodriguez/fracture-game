import { SeededRandom } from '@arcadekernel/core';
import { getBiomeById, type BiomeId } from './biomes';
import { hashSeedToUint32 } from './seed';
import type { ChassisId, FractureObstacle } from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export type SurfaceKind = 'asphalt' | 'sand' | 'oil' | 'slag' | 'brine' | 'scrap' | 'coolant';

export type DriftStage = 'none' | 'initiation' | 'sustain' | 'countersteer' | 'exit';

export type DriftQuality = 'none' | 'poor' | 'stable' | 'excellent';

export type ManeuverKind =
  | 'handbrake_turn'
  | 'power_slide'
  | 'j_turn'
  | 'countersteer'
  | 'slalom'
  | 'drift_cancel';

export type FlowCategory = 'drift_exit' | 'near_miss' | 'maneuver';

export type ObstacleMaterial = 'concrete' | 'metal' | 'scrap';

export interface ObstacleMaterialProfile {
  id: ObstacleMaterial;
  /** Restitución normal (elasticidad) del choque frontal [0..0.5] */
  restitution: number;
  /** Retención tangencial en roces laterales [0..1] (menor = frena más al raspar) */
  tangentRetention: number;
  /** Amortiguación normal extra en golpes frontales [0..1] */
  normalDamping: number;
  /** Daño base relativo que absorbe una barricada antes de ceder */
  ramResistance: number;
  /** Intensidad base de vibración/feedback al chocar */
  impactHardness: number;
}

export const OBSTACLE_MATERIAL_PROFILES: Record<ObstacleMaterial, ObstacleMaterialProfile> = {
  concrete: {
    id: 'concrete',
    restitution: 0.22,
    tangentRetention: 0.84,
    normalDamping: 0.72,
    ramResistance: 1.0,
    impactHardness: 1.0,
  },
  metal: {
    id: 'metal',
    restitution: 0.36,
    tangentRetention: 0.91,
    normalDamping: 0.56,
    ramResistance: 1.0,
    impactHardness: 0.85,
  },
  scrap: {
    id: 'scrap',
    restitution: 0.14,
    tangentRetention: 0.76,
    normalDamping: 0.82,
    ramResistance: 0.55,
    impactHardness: 0.62,
  },
};

export function getObstacleMaterialProfile(material?: ObstacleMaterial): ObstacleMaterialProfile {
  return OBSTACLE_MATERIAL_PROFILES[material ?? 'concrete'];
}

export interface SurfaceProfile {
  id: SurfaceKind;
  /** Escala de aceleración y frenada longitudinal (1.0 = asfalto base) */
  longitudinalGrip: number;
  /** Escala de agarre lateral (menor = desliza más tiempo) */
  lateralGrip: number;
  /** Escala de arrastre natural de rodadura (mayor = frena más) */
  rollingDrag: number;
  /** Multiplicador de preservación/facilidad de derrape */
  driftFactor: number;
  /** Irregularidad determinista de tracción [0..0.2] */
  irregularity: number;
}

export const SURFACE_PROFILES: Record<SurfaceKind, SurfaceProfile> = {
  asphalt: {
    id: 'asphalt',
    longitudinalGrip: 1.0,
    lateralGrip: 1.0,
    rollingDrag: 1.0,
    driftFactor: 1.0,
    irregularity: 0.0,
  },
  sand: {
    id: 'sand',
    longitudinalGrip: 0.88,
    lateralGrip: 0.88,
    rollingDrag: 1.65,
    driftFactor: 1.1,
    irregularity: 0.03,
  },
  oil: {
    id: 'oil',
    longitudinalGrip: 0.9,
    lateralGrip: 0.56,
    rollingDrag: 0.88,
    driftFactor: 1.38,
    irregularity: 0.0,
  },
  slag: {
    id: 'slag',
    longitudinalGrip: 0.93,
    lateralGrip: 0.72,
    rollingDrag: 1.16,
    driftFactor: 1.24,
    irregularity: 0.14,
  },
  brine: {
    id: 'brine',
    longitudinalGrip: 0.92,
    lateralGrip: 0.64,
    rollingDrag: 0.92,
    driftFactor: 1.32,
    irregularity: 0.02,
  },
  scrap: {
    id: 'scrap',
    longitudinalGrip: 0.88,
    lateralGrip: 0.82,
    rollingDrag: 1.42,
    driftFactor: 1.16,
    irregularity: 0.09,
  },
  coolant: {
    id: 'coolant',
    longitudinalGrip: 0.92,
    lateralGrip: 0.7,
    rollingDrag: 0.95,
    driftFactor: 1.22,
    irregularity: 0.01,
  },
};

export interface SurfaceZone {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  points: Array<{ x: number; y: number }>;
  kind: Exclude<SurfaceKind, 'asphalt'>;
  /** true para charcos reflectantes heredados; false para parches secos (arena/chatarra) */
  isPuddle: boolean;
}

export interface ChassisDrivingProfile {
  /** Masa física relativa para colisiones y transferencia de momento */
  mass: number;
  /** Factor de inercia de respuesta de giro (mayor = más ágil al cambiar de dirección) */
  turnInertia: number;
  /** Multiplicador de daño al embestir barricadas destructibles */
  barricadeRamDamage: number;
  /** Velocidad retenida al atravesar/romper una barricada [0.35..0.95] */
  barricadePassSpeedRetention: number;
  /** Multiplicador de sinergia de carga de turbo en derrape/maniobras */
  turboSynergy: number;
  /** Velocidad (px/s) en la que la dirección alcanza su agilidad óptima */
  steerPeakSpeed: number;
  /** Retención de autoridad de giro a máxima velocidad [0.6..1] */
  steerHighSpeedRatio: number;
  /** Incremento de mordida al aplicar frenada fuerte a alta velocidad */
  heavyBrakeGripMul: number;
  /** Velocidad de recuperación progresiva de agarre lateral al soltar derrape */
  gripRecoveryRate: number;
  /** Fuerza con la que la contra-dirección estabiliza el ángulo de deslizamiento */
  countersteerStrength: number;
  /** Banda óptima de ángulo de deslizamiento (radianes) */
  optimalSlipMin: number;
  optimalSlipMax: number;
  /** Duración mínima (s) para premiar una salida limpia */
  cleanExitMinDuration: number;
  /** Impulso longitudinal acotado (px/s) tras una salida limpia excelente */
  cleanExitBoost: number;
  /** Carga puntual de turbo tras una salida limpia excelente */
  cleanExitTurboBonus: number;
  /** Mínima velocidad para entrar en derrape útil */
  driftMinSpeed: number;
}

export const CHASSIS_DRIVING_PROFILES: Record<ChassisId, ChassisDrivingProfile> = {
  interceptor: {
    mass: 1.0,
    turnInertia: 1.12,
    barricadeRamDamage: 24,
    barricadePassSpeedRetention: 0.62,
    turboSynergy: 1.08,
    steerPeakSpeed: 122,
    steerHighSpeedRatio: 0.89,
    heavyBrakeGripMul: 1.54,
    gripRecoveryRate: 9.6,
    countersteerStrength: 0.84,
    optimalSlipMin: 0.2,
    optimalSlipMax: 0.88,
    cleanExitMinDuration: 0.4,
    cleanExitBoost: 62,
    cleanExitTurboBonus: 9.5,
    driftMinSpeed: 98,
  },
  siege: {
    mass: 1.85,
    turnInertia: 0.84,
    barricadeRamDamage: 58,
    barricadePassSpeedRetention: 0.84,
    turboSynergy: 0.9,
    steerPeakSpeed: 152,
    steerHighSpeedRatio: 0.74,
    heavyBrakeGripMul: 1.32,
    gripRecoveryRate: 5.4,
    countersteerStrength: 0.58,
    optimalSlipMin: 0.18,
    optimalSlipMax: 0.74,
    cleanExitMinDuration: 0.54,
    cleanExitBoost: 38,
    cleanExitTurboBonus: 7.5,
    driftMinSpeed: 96,
  },
  harpoon: {
    mass: 1.28,
    turnInertia: 1.0,
    barricadeRamDamage: 36,
    barricadePassSpeedRetention: 0.72,
    turboSynergy: 1.26,
    steerPeakSpeed: 136,
    steerHighSpeedRatio: 0.82,
    heavyBrakeGripMul: 1.44,
    gripRecoveryRate: 7.4,
    countersteerStrength: 0.75,
    optimalSlipMin: 0.2,
    optimalSlipMax: 0.98,
    cleanExitMinDuration: 0.38,
    cleanExitBoost: 54,
    cleanExitTurboBonus: 13.5,
    driftMinSpeed: 98,
  },
};

export function getEnemyCollisionMass(role: string): number {
  switch (role) {
    case 'rammer':
      return 1.65;
    case 'shield':
      return 1.45;
    case 'artillery':
      return 1.3;
    case 'turret':
      return 1.8;
    case 'miner':
      return 1.1;
    case 'repairer':
      return 0.95;
    case 'hunter':
      return 0.9;
    default:
      return 0.75; // drone
  }
}

/**
 * Resuelve la velocidad tras un impacto contra una superficie con perfil de material.
 * Separa componente normal y tangencial garantizando que la energía cinética nunca aumente.
 */
export function resolveMaterialCollisionVelocity(
  vx: number,
  vy: number,
  nx: number,
  ny: number,
  material: ObstacleMaterial,
  bounceScale = 1.0,
): { vx: number; vy: number; impactSpeed: number; tangentialRatio: number } {
  const profile = OBSTACLE_MATERIAL_PROFILES[material];
  const vn = vx * nx + vy * ny;
  const speedSqBefore = vx * vx + vy * vy;
  if (vn >= 0) {
    return { vx, vy, impactSpeed: 0, tangentialRatio: 1 };
  }
  const tx = -ny;
  const ty = nx;
  const vt = vx * tx + vy * ty;
  const impactSpeed = Math.abs(vn);
  const speedBefore = Math.sqrt(speedSqBefore);
  const tangentialRatio = speedBefore > 0.001 ? clamp(Math.abs(vt) / speedBefore, 0, 1) : 0;

  const restitution = clamp(profile.restitution * bounceScale, 0, 0.45);
  const newVn = -vn * restitution;
  const tangentDrag = 1 - (1 - profile.tangentRetention) * clamp(impactSpeed / 260, 0.25, 1);
  const newVt = vt * tangentDrag;

  let outVx = nx * newVn + tx * newVt;
  let outVy = ny * newVn + ty * newVt;

  // Garantiza disipación de energía en todo impacto
  const speedSqAfter = outVx * outVx + outVy * outVy;
  if (speedSqAfter > speedSqBefore && speedSqAfter > 1e-6) {
    const k = Math.sqrt(speedSqBefore / speedSqAfter) * 0.99;
    outVx *= k;
    outVy *= k;
  }

  return { vx: outVx, vy: outVy, impactSpeed, tangentialRatio };
}

export const FLOW_CONSTANTS = {
  windowDuration: 4.5,
  maxStreak: 5,
  maxTurboBonusPerTick: 1.25,
  maxTurboBonusPerWindow: 26,
  /** Retornos decrecientes por repetir la misma categoría consecutivamente */
  repeatPenalty: 0.45,
  /** Bonificación por encadenar categorías distintas */
  varietyStepBonus: 0.25,
  nearMissBaseTurbo: 5.5,
  nearMissMinSpeed: 115,
  nearMissProjectileMargin: 28,
  nearMissEnemyMargin: 32,
  nearMissObstacleMargin: 26,
  maneuverBaseTurbo: 4.5,
  maneuverCooldownSec: 2.2,
} as const;

export function getChassisDrivingProfile(id: ChassisId): ChassisDrivingProfile {
  return CHASSIS_DRIVING_PROFILES[id];
}

function pointNearObstacleLocal(
  x: number,
  y: number,
  pad: number,
  obstacles: FractureObstacle[],
): boolean {
  for (const o of obstacles) {
    if (x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) {
      return true;
    }
  }
  return false;
}

/**
 * Fuente única determinista de zonas de superficie (charcos reflectantes + arena/chatarra suelta).
 * Consumida por FractureSimulation (física autoritativa), Web Canvas y Mobile Skia.
 */
export function generateSurfaceZones(
  seedString: string,
  width: number,
  height: number,
  obstacles: FractureObstacle[],
  biomeId: BiomeId,
): SurfaceZone[] {
  const biome = getBiomeById(biomeId);
  const rng = new SeededRandom(hashSeedToUint32(seedString + '_PUDDLES'));
  const zones: SurfaceZone[] = [];
  const pKind = biome.primaryPuddleKind;

  const puddleTargets: Array<{ cx: number; cy: number; kind: 'oil' | 'slag' | 'brine' | 'coolant' }> = [
    { cx: width * 0.36, cy: height * 0.56, kind: pKind },
    { cx: width * 0.64, cy: height * 0.44, kind: 'coolant' },
    { cx: width * 0.5, cy: height * 0.28, kind: pKind },
    { cx: width * 0.52, cy: height * 0.74, kind: pKind },
  ];

  for (const t of puddleTargets) {
    const px = t.cx + rng.range(-75, 75);
    const py = t.cy + rng.range(-55, 55);
    if (pointNearObstacleLocal(px, py, 65, obstacles)) continue;
    const rx = rng.range(68, 108);
    const ry = rng.range(46, 74);
    const rot = rng.range(-0.6, 0.6);
    const pts: Array<{ x: number; y: number }> = [];
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const a = (Math.PI * 2 * i) / segs;
      const wobble = 0.76 + rng.range(0, 0.38);
      pts.push({
        x: Math.cos(a) * rx * wobble,
        y: Math.sin(a) * ry * wobble,
      });
    }
    zones.push({ x: px, y: py, rx, ry, rotation: rot, points: pts, kind: t.kind, isPuddle: true });
  }

  // Parches secos deterministas (arena y chatarra suelta) con semilla independiente
  // para mantener exactamente la geometría de charcos base y diferenciar la conducción.
  const dryRng = new SeededRandom(hashSeedToUint32(`${seedString}_${biomeId}_DRY_SURFACES`));
  const dryTargets: Array<{ cx: number; cy: number; kind: 'sand' | 'scrap'; scale: number }> =
    biomeId === 'patio_ocre'
      ? [
          { cx: width * 0.19, cy: height * 0.32, kind: 'sand', scale: 1.25 },
          { cx: width * 0.81, cy: height * 0.68, kind: 'sand', scale: 1.22 },
          { cx: width * 0.24, cy: height * 0.78, kind: 'scrap', scale: 0.92 },
        ]
      : biomeId === 'fundicion_ceniza'
        ? [
            { cx: width * 0.2, cy: height * 0.68, kind: 'scrap', scale: 1.15 },
            { cx: width * 0.8, cy: height * 0.3, kind: 'scrap', scale: 1.12 },
          ]
        : [
            { cx: width * 0.21, cy: height * 0.3, kind: 'sand', scale: 1.08 },
            { cx: width * 0.79, cy: height * 0.72, kind: 'scrap', scale: 1.0 },
          ];

  for (const t of dryTargets) {
    const px = t.cx + dryRng.range(-52, 52);
    const py = t.cy + dryRng.range(-44, 44);
    if (pointNearObstacleLocal(px, py, 56, obstacles)) continue;
    const rx = dryRng.range(84, 118) * t.scale;
    const ry = dryRng.range(58, 86) * t.scale;
    const rot = dryRng.range(-0.55, 0.55);
    const pts: Array<{ x: number; y: number }> = [];
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a = (Math.PI * 2 * i) / segs;
      const wobble = 0.82 + dryRng.range(0, 0.28);
      pts.push({
        x: Math.cos(a) * rx * wobble,
        y: Math.sin(a) * ry * wobble,
      });
    }
    zones.push({ x: px, y: py, rx, ry, rotation: rot, points: pts, kind: t.kind, isPuddle: false });
  }

  return zones;
}

/**
 * Consulta espacial determinista del perfil de superficie bajo (x, y).
 * Usa una prueba elíptica rápida sobre las zonas autoritativas (sin asignaciones ni RNG).
 */
export function sampleSurfaceAt(
  x: number,
  y: number,
  zones: readonly SurfaceZone[],
): { kind: SurfaceKind; profile: SurfaceProfile; irregularityBias: number } {
  let matched: SurfaceKind = 'asphalt';
  // Prioridad a charcos (isPuddle) si coinciden con un parche seco
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    const dx = x - z.x;
    const dy = y - z.y;
    const maxR = Math.max(z.rx, z.ry) * 1.15;
    if (Math.abs(dx) > maxR || Math.abs(dy) > maxR) continue;
    const cos = Math.cos(-z.rotation);
    const sin = Math.sin(-z.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const normSq = (lx * lx) / (z.rx * z.rx) + (ly * ly) / (z.ry * z.ry);
    if (normSq <= 1.0) {
      matched = z.kind;
      if (z.isPuddle) break;
    }
  }
  const profile = SURFACE_PROFILES[matched];
  // Irregularidad espacial pura y acotada (nunca ruido aleatorio por frame)
  const irregularityBias =
    profile.irregularity > 0
      ? Math.sin(x * 0.041 + y * 0.027) * Math.cos(y * 0.037 - x * 0.019) * profile.irregularity
      : 0;
  return { kind: matched, profile, irregularityBias };
}

export function createNeutralSurfaceProfile(): SurfaceProfile {
  return { ...SURFACE_PROFILES.asphalt };
}

export function blendSurfaceProfileInPlace(
  out: SurfaceProfile,
  target: SurfaceProfile,
  alpha: number,
): void {
  const t = clamp(alpha, 0, 1);
  out.id = target.id;
  out.longitudinalGrip += (target.longitudinalGrip - out.longitudinalGrip) * t;
  out.lateralGrip += (target.lateralGrip - out.lateralGrip) * t;
  out.rollingDrag += (target.rollingDrag - out.rollingDrag) * t;
  out.driftFactor += (target.driftFactor - out.driftFactor) * t;
  out.irregularity += (target.irregularity - out.irregularity) * t;
}

/**
 * Curva de dirección no lineal dependiente de velocidad:
 * estable en reposo, ágil en velocidad media y controlada en punta.
 */
export function computeNonlinearSteerScale(
  speed: number,
  profile: ChassisDrivingProfile,
): number {
  if (speed <= 6) return 0;
  const rise = clamp(speed / profile.steerPeakSpeed, 0, 1);
  // Ease-out suave al subir velocidad
  const smoothRise = 1 - (1 - rise) * (1 - rise);
  const highFactor = clamp((speed - profile.steerPeakSpeed * 1.4) / 300, 0, 1);
  const highScale = 1 - highFactor * (1 - profile.steerHighSpeedRatio);
  return smoothRise * highScale;
}

/**
 * Distancia mínima al cuadrado entre un punto (px, py) y el segmento (x1, y1)-(x2, y2).
 */
export function closestDistPointToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-6) {
    const dx = px - x1;
    const dy = py - y1;
    return dx * dx + dy * dy;
  }
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  const cx = x1 + vx * t;
  const cy = y1 + vy * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Distancia mínima entre dos segmentos en movimiento durante un tick (swept near miss).
 * Evita tunneling de proyectiles rápidos y jugadores en turbo.
 */
export function closestDistSegmentToSegment(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number,
): number {
  // Comprueba intersección exacta rápida (orientación 2D)
  const cross = (ox: number, oy: number, px: number, py: number, qx: number, qy: number) =>
    (px - ox) * (qy - oy) - (py - oy) * (qx - ox);
  const d1 = cross(ax1, ay1, ax2, ay2, bx1, by1);
  const d2 = cross(ax1, ay1, ax2, ay2, bx2, by2);
  const d3 = cross(bx1, by1, bx2, by2, ax1, ay1);
  const d4 = cross(bx1, by1, bx2, by2, ax2, ay2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return 0;
  }
  const s1 = closestDistPointToSegmentSq(ax1, ay1, bx1, by1, bx2, by2);
  const s2 = closestDistPointToSegmentSq(ax2, ay2, bx1, by1, bx2, by2);
  const s3 = closestDistPointToSegmentSq(bx1, by1, ax1, ay1, ax2, ay2);
  const s4 = closestDistPointToSegmentSq(bx2, by2, ax1, ay1, ax2, ay2);
  return Math.sqrt(Math.min(s1, s2, s3, s4));
}

export function classifyDriftQuality(score: number): DriftQuality {
  if (score <= 0.05) return 'none';
  if (score < 0.42) return 'poor';
  if (score < 0.78) return 'stable';
  return 'excellent';
}

/**
 * Distancia mínima de un punto a un rectángulo alineado con ejes (0 si está dentro).
 */
export function distPointToRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): number {
  const cx = clamp(px, rx, rx + rw);
  const cy = clamp(py, ry, ry + rh);
  return Math.hypot(px - cx, py - cy);
}
