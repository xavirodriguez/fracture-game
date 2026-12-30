import type { Point2D } from './cameraMath';
import type { BossKind, ChassisId, EnemyRole } from './types';

/** Vector solar normalizado compartido entre Web Canvas 2D y React Native Skia. */
export const SUN_DIR_X = 0.72;
export const SUN_DIR_Y = 0.69;

export interface RectBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Ángulo total por defecto del escudo frontal del enemigo Escudo de choque (~95°). */
export const DEFAULT_SHIELD_ARC = 1.65;

/** Convierte shieldArc (ángulo total en radianes) al semiángulo simétrico de bloqueo/dibujo. */
export function getShieldHalfArc(shieldArc = DEFAULT_SHIELD_ARC): number {
  return Math.max(0.2, shieldArc * 0.5);
}

/** Desfase angular del segundo haz del Soberano de Escoria Mk-V (fuente única lógica/visual/WebGL). */
export function getSlagSecondLaserOffset(rage: number): number {
  return 1.15 - Math.max(0, Math.min(1, rage)) * 0.35;
}

/** Offsets de disparo de la torreta según patrón (0: trío cerrado, 1: abanico 5, 2: par rápido). */
export function getTurretPatternOffsets(patternIndex: number, wave: number): readonly number[] {
  const patternCount = wave >= 3 ? 3 : wave >= 2 ? 2 : 1;
  const pat = ((patternIndex % patternCount) + patternCount) % patternCount;
  if (pat === 1) return [-0.22, -0.11, 0, 0.11, 0.22];
  if (pat === 2) return [-0.035, 0.035];
  return [-0.06, 0, 0.06];
}

/** Offsets de las líneas guía de telegrafiado de la torreta: coinciden con todos los haces del patrón actual. */
export function getTurretTelegraphOffsets(patternIndex: number, wave: number): readonly number[] {
  const patternCount = wave >= 3 ? 3 : wave >= 2 ? 2 : 1;
  const pat = ((patternIndex % patternCount) + patternCount) % patternCount;
  if (pat === 1) return [-0.22, -0.11, 0, 0.11, 0.22];
  if (pat === 2) return [-0.035, 0.035];
  return [0];
}

/** Parámetro t en [0..1] del primer corte segmento-rectángulo (Liang-Barsky), o null si no intersecta. */
export function intersectSegmentRectT(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: RectBounds,
  pad = 0,
): number | null {
  const minX = rect.x - pad;
  const maxX = rect.x + rect.w + pad;
  const minY = rect.y - pad;
  const maxY = rect.y + rect.h + pad;
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    !clip(-dx, x1 - minX) ||
    !clip(dx, maxX - x1) ||
    !clip(-dy, y1 - minY) ||
    !clip(dy, maxY - y1)
  ) {
    return null;
  }
  return t0;
}

/** Recorta un rayo contra una lista de obstáculos y devuelve punto final y distancia real. */
export function raycastObstacles(
  x: number,
  y: number,
  angle: number,
  maxDist: number,
  obstacles: readonly (RectBounds & { destroyed?: boolean })[],
  pad = 0,
): { x: number; y: number; dist: number; hit: boolean } {
  const ex = x + Math.cos(angle) * maxDist;
  const ey = y + Math.sin(angle) * maxDist;
  let bestT = 1;
  let hit = false;
  for (const obs of obstacles) {
    if (obs.destroyed) continue;
    const t = intersectSegmentRectT(x, y, ex, ey, obs, pad);
    if (t !== null && t >= 0 && t < bestT) {
      bestT = t;
      hit = true;
    }
  }
  return {
    x: x + (ex - x) * bestT,
    y: y + (ey - y) * bestT,
    dist: maxDist * bestT,
    hit,
  };
}

/** Elevación normalizada 0..1 de una parábola balística dado el progreso 0..1 de vuelo. */
export function getBallisticHeight(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return 4 * p * (1 - p);
}

/** Rota el vector solar mundial al espacio local de una entidad rotada por entityAngle. */
export function getWorldSunLocalVector(entityAngle: number): Point2D {
  const c = Math.cos(-entityAngle);
  const s = Math.sin(-entityAngle);
  return {
    x: SUN_DIR_X * c - SUN_DIR_Y * s,
    y: SUN_DIR_X * s + SUN_DIR_Y * c,
  };
}

/** Genera los vértices de un polígono regular centrado. */
export function getRegularPolygonPoints(
  sides: number,
  radius: number,
  phase = 0,
): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides + phase;
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return pts;
}

/** Muestrea un arco circular en segmentos discretos (compatible con Canvas 2D y Skia Path.Polygon). */
export function sampleArcPoints(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  segments = 12,
): Point2D[] {
  const pts: Point2D[] = [];
  const count = Math.max(2, segments);
  for (let i = 0; i <= count; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / count;
    pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return pts;
}

/** Número de lados del casco principal para cada jefe (fuente única Web/Móvil). */
export function getBossSides(kind: BossKind): number {
  return kind === 'voltaic_guardian' ? 6 : kind === 'slag_sovereign' ? 10 : 8;
}

/** Silueta exacta de cada chasis del jugador en coordenadas locales (paridad Web/Skia). */
export function getChassisSilhouettePoints(chassisId: ChassisId, r: number): Point2D[] {
  if (chassisId === 'siege') {
    return [
      { x: r * 1.18, y: -r * 0.72 },
      { x: r * 1.32, y: -r * 0.44 },
      { x: r * 1.32, y: r * 0.44 },
      { x: r * 1.18, y: r * 0.72 },
      { x: r * 0.62, y: r * 0.94 },
      { x: r * 0.08, y: r * 0.84 },
      { x: -r * 0.48, y: r * 0.96 },
      { x: -r * 1.16, y: r * 0.92 },
      { x: -r * 1.16, y: -r * 0.92 },
      { x: -r * 0.48, y: -r * 0.96 },
      { x: r * 0.08, y: -r * 0.84 },
      { x: r * 0.62, y: -r * 0.94 },
    ];
  }
  if (chassisId === 'harpoon') {
    return [
      { x: r * 1.48, y: -r * 0.34 },
      { x: r * 1.42, y: -r * 0.14 },
      { x: r * 0.74, y: -r * 0.1 },
      { x: r * 0.74, y: r * 0.1 },
      { x: r * 1.42, y: r * 0.14 },
      { x: r * 1.48, y: r * 0.34 },
      { x: r * 1.06, y: r * 0.74 },
      { x: r * 0.18, y: r * 0.66 },
      { x: -r * 0.36, y: r * 0.82 },
      { x: -r * 1.06, y: r * 0.76 },
      { x: -r * 1.16, y: r * 0.36 },
      { x: -r * 0.72, y: 0 },
      { x: -r * 1.16, y: -r * 0.36 },
      { x: -r * 1.06, y: -r * 0.76 },
      { x: -r * 0.36, y: -r * 0.82 },
      { x: r * 0.18, y: -r * 0.66 },
      { x: r * 1.06, y: -r * 0.74 },
    ];
  }
  // Interceptor K-4: aguja aerodinámica con alerones delta agudos
  return [
    { x: r * 1.56, y: 0 },
    { x: r * 0.64, y: r * 0.38 },
    { x: r * 0.12, y: r * 0.86 },
    { x: -r * 0.56, y: r * 0.72 },
    { x: -r * 1.24, y: r * 0.42 },
    { x: -r * 0.94, y: 0 },
    { x: -r * 1.24, y: -r * 0.42 },
    { x: -r * 0.56, y: -r * 0.72 },
    { x: r * 0.12, y: -r * 0.86 },
    { x: r * 0.64, y: -r * 0.38 },
  ];
}

/** Silueta exacta de cada uno de los 6 enemigos en coordenadas locales (paridad Web/Skia). */
export function getEnemySilhouettePoints(
  role: EnemyRole,
  r: number,
  shieldArc = 1.25,
): Point2D[] {
  if (role === 'drone') {
    return [
      { x: r + 5, y: 0 },
      { x: r * 0.24, y: -r * 0.54 },
      { x: -r * 0.28, y: -r * 1.04 },
      { x: -r * 0.98, y: -r * 0.7 },
      { x: -r * 0.58, y: -r * 0.24 },
      { x: -r * 0.8, y: 0 },
      { x: -r * 0.58, y: r * 0.24 },
      { x: -r * 0.98, y: r * 0.7 },
      { x: -r * 0.28, y: r * 1.04 },
      { x: r * 0.24, y: r * 0.54 },
    ];
  }
  if (role === 'turret') {
    const cr = r * 0.94;
    return [
      { x: -cr + 4, y: -cr },
      { x: cr - 4, y: -cr },
      { x: cr, y: -cr + 4 },
      { x: cr, y: cr - 4 },
      { x: cr - 4, y: cr },
      { x: -cr + 4, y: cr },
      { x: -cr, y: cr - 4 },
      { x: -cr, y: -cr + 4 },
    ];
  }
  if (role === 'rammer') {
    return [
      { x: r + 14, y: 0 },
      { x: r * 0.34, y: -r * 1.02 },
      { x: -r * 0.96, y: -r * 0.84 },
      { x: -r * 1.12, y: -r * 0.32 },
      { x: -r * 0.88, y: 0 },
      { x: -r * 1.12, y: r * 0.32 },
      { x: -r * 0.96, y: r * 0.84 },
      { x: r * 0.34, y: r * 1.02 },
    ];
  }
  if (role === 'miner') {
    return getRegularPolygonPoints(6, r * 1.05, 0);
  }
  if (role === 'shield') {
    const sr = r + 7;
    const halfArc = shieldArc * 0.5;
    return [
      ...sampleArcPoints(0, 0, sr, -halfArc, halfArc, 10),
      { x: -r * 0.68, y: r * 0.72 },
      { x: -r * 1.04, y: r * 0.44 },
      { x: -r * 1.04, y: -r * 0.44 },
      { x: -r * 0.68, y: -r * 0.72 },
    ];
  }
  if (role === 'repairer') {
    // Chasis de soporte compacto en cruz octogonal con bahía trasera
    return [
      { x: r * 0.95, y: -r * 0.34 },
      { x: r * 1.08, y: 0 },
      { x: r * 0.95, y: r * 0.34 },
      { x: r * 0.42, y: r * 0.42 },
      { x: r * 0.36, y: r * 1.04 },
      { x: -r * 0.36, y: r * 1.04 },
      { x: -r * 0.42, y: r * 0.42 },
      { x: -r * 1.02, y: r * 0.32 },
      { x: -r * 1.02, y: -r * 0.32 },
      { x: -r * 0.42, y: -r * 0.42 },
      { x: -r * 0.36, y: -r * 1.04 },
      { x: r * 0.36, y: -r * 1.04 },
      { x: r * 0.42, y: -r * 0.42 },
    ];
  }
  if (role === 'hunter') {
    // Interceptor de alas adelantadas y doble aleta agresiva
    return [
      { x: r * 1.48, y: -r * 0.24 },
      { x: r * 1.12, y: 0 },
      { x: r * 1.48, y: r * 0.24 },
      { x: r * 0.56, y: r * 1.12 },
      { x: r * 0.08, y: r * 0.58 },
      { x: -r * 0.88, y: r * 0.82 },
      { x: -r * 0.62, y: r * 0.28 },
      { x: -r * 1.12, y: 0 },
      { x: -r * 0.62, y: -r * 0.28 },
      { x: -r * 0.88, y: -r * 0.82 },
      { x: r * 0.08, y: -r * 0.58 },
      { x: r * 0.56, y: -r * 1.12 },
    ];
  }
  // Artillería: plataforma circular muestreada
  return getRegularPolygonPoints(16, r * 1.02, 0);
}
