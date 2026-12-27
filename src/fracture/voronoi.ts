import { SeededRandom } from '@arcadekernel/core';

export interface VoronoiPoint {
  x: number;
  y: number;
}

export interface VoronoiCell {
  /** Centroide local respecto al origen de la fractura */
  cx: number;
  cy: number;
  /** Vértices locales del polígono de la celda centrados en (cx, cy) para rotación física */
  localPolygon: VoronoiPoint[];
  /** Polígono original relativo al origen de la fractura */
  originPolygon: VoronoiPoint[];
  /** Vector unitario radial desde el centro de impacto */
  dirX: number;
  dirY: number;
}

export interface VoronoiCrater {
  x: number;
  y: number;
  radius: number;
  rotation: number;
  scorchAlpha: number;
  cells: VoronoiCell[];
  createdAtTick: number;
}

export interface VoronoiShard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  vAngle: number;
  polygon: VoronoiPoint[];
  color: string;
  rimColor: string;
  life: number;
  maxLife: number;
  settled: boolean;
}

/**
 * Recorte de Sutherland-Hodgman contra el semiplano (v - p) · n <= 0.
 */
function clipPolygonByHalfPlane(
  poly: VoronoiPoint[],
  px: number,
  py: number,
  nx: number,
  ny: number,
): VoronoiPoint[] {
  const out: VoronoiPoint[] = [];
  const len = poly.length;
  if (len === 0) return out;

  for (let i = 0; i < len; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % len];
    const da = (a.x - px) * nx + (a.y - py) * ny;
    const db = (b.x - px) * nx + (b.y - py) * ny;
    const inA = da <= 0;
    const inB = db <= 0;

    if (inA && inB) {
      out.push(b);
    } else if (inA && !inB) {
      const t = da / (da - db || 1e-6);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!inA && inB) {
      const t = da / (da - db || 1e-6);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

function buildRegularBoundary(radius: number, sides: number): VoronoiPoint[] {
  const pts: VoronoiPoint[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides;
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return pts;
}

function polygonCentroid(poly: VoronoiPoint[]): VoronoiPoint {
  if (poly.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of poly) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / poly.length, y: sy / poly.length };
}

/**
 * Calcula un diagrama de Voronoi exacto acotado a un polígono regular
 * mediante recorte por bisectrices perpendiculares. Puro y determinista.
 */
export function computeVoronoiCells(
  sites: VoronoiPoint[],
  radius: number,
  boundarySides = 10,
  insetScale = 0.92,
): VoronoiCell[] {
  if (sites.length === 0 || radius <= 0) return [];
  const boundary = buildRegularBoundary(radius, boundarySides);
  const cells: VoronoiCell[] = [];

  for (let i = 0; i < sites.length; i++) {
    const si = sites[i];
    let poly = boundary.slice();

    for (let j = 0; j < sites.length; j++) {
      if (i === j) continue;
      const sj = sites[j];
      const mx = (si.x + sj.x) * 0.5;
      const my = (si.y + sj.y) * 0.5;
      const nx = sj.x - si.x;
      const ny = sj.y - si.y;
      poly = clipPolygonByHalfPlane(poly, mx, my, nx, ny);
      if (poly.length < 3) break;
    }

    if (poly.length < 3) continue;
    const c = polygonCentroid(poly);
    const localPolygon = poly.map((p) => ({
      x: (p.x - c.x) * insetScale,
      y: (p.y - c.y) * insetScale,
    }));
    const originPolygon = poly.map((p) => ({
      x: c.x + (p.x - c.x) * insetScale,
      y: c.y + (p.y - c.y) * insetScale,
    }));
    const dist = Math.hypot(c.x, c.y) || 1;
    cells.push({
      cx: c.x,
      cy: c.y,
      localPolygon,
      originPolygon,
      dirX: c.x / dist,
      dirY: c.y / dist,
    });
  }

  return cells;
}

/**
 * Genera sitios radiales con ruido controlado para crear fracturas naturales
 * en hormigón, barriles o placas acorazadas (determinista por SeededRandom).
 */
export function generateFracturePattern(
  rng: SeededRandom,
  radius: number,
  siteCount: number,
  boundarySides = 10,
  insetScale = 0.91,
): VoronoiCell[] {
  const sites: VoronoiPoint[] = [{ x: rng.range(-radius * 0.14, radius * 0.14), y: rng.range(-radius * 0.14, radius * 0.14) }];
  const remaining = Math.max(1, siteCount - 1);
  for (let i = 0; i < remaining; i++) {
    const baseAngle = (Math.PI * 2 * i) / remaining;
    const angle = baseAngle + rng.range(-0.28, 0.28);
    const dist = radius * rng.range(0.36, 0.78);
    sites.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist });
  }
  return computeVoronoiCells(sites, radius, boundarySides, insetScale);
}

export function createVoronoiCrater(
  seed: number,
  x: number,
  y: number,
  radius: number,
  createdAtTick: number,
): VoronoiCrater {
  const rng = new SeededRandom(seed === 0 ? 1 : seed >>> 0);
  const siteCount = radius > 56 ? 9 : 6;
  const cells = generateFracturePattern(rng, radius, siteCount, 12, 0.9);
  return {
    x,
    y,
    radius,
    rotation: rng.range(0, Math.PI * 2),
    scorchAlpha: radius > 56 ? 0.56 : 0.44,
    cells,
    createdAtTick,
  };
}

export function createVoronoiShards(
  seed: number,
  x: number,
  y: number,
  radius: number,
  count: number,
  color: string,
  rimColor: string,
  speedScale = 1,
): VoronoiShard[] {
  const rng = new SeededRandom(seed === 0 ? 1 : seed >>> 0);
  const cells = generateFracturePattern(rng, radius, Math.max(4, count), 8, 0.88);
  return cells.map((cell) => {
    const spd = rng.range(120, 290) * speedScale;
    const spreadAng = rng.range(-0.35, 0.35);
    const cos = Math.cos(spreadAng);
    const sin = Math.sin(spreadAng);
    const vx = (cell.dirX * cos - cell.dirY * sin) * spd;
    const vy = (cell.dirX * sin + cell.dirY * cos) * spd;
    return {
      x: x + cell.cx,
      y: y + cell.cy,
      z: rng.range(4, 14),
      vx,
      vy,
      vz: rng.range(75, 165) * Math.min(1.25, speedScale),
      angle: rng.range(-0.25, 0.25),
      vAngle: rng.range(-9.5, 9.5),
      polygon: cell.localPolygon,
      color,
      rimColor,
      life: rng.range(0.85, 1.35),
      maxLife: 1.35,
      settled: false,
    };
  });
}
