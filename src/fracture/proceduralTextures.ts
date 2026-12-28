import { SeededRandom } from '@arcadekernel/core';
import { getBiomeById, type BiomeConfig, type BiomeId } from './biomes';
import { hashSeedToUint32 } from './storage';
import { FRACTURE_PALETTE } from './palette';
import { generateFracturePattern } from './voronoi';
import type { FractureObstacle } from './types';

export interface FracturePuddle {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  points: Array<{ x: number; y: number }>;
  kind: 'oil' | 'coolant' | 'slag' | 'brine';
}

export interface BakedArenaAssets {
  seedKey: string;
  biomeId: BiomeId;
  arenaCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  puddles: FracturePuddle[];
}

// Vector solar único coherente para todo el sector (luz desde arriba-izquierda hacia abajo-derecha)
export const SUN_DIR_X = 0.72;
export const SUN_DIR_Y = 0.69;

function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm2D(x: number, y: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    val += amp * valueNoise2D(x * freq, y * freq, seed + o * 101);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Genera una baldosa de ruido procedural de hormigón ocre solarizado con grano mineral
 * y microvariación de rugosidad (usada como CanvasPattern y textura de búnkeres).
 */
function buildConcreteNoiseTile(seed: number, size: number, biome: BiomeConfig): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const [br, bg, bb] = biome.floorRgb;
  const [dr, dg, db] = biome.floorDeltaRgb;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / 42;
      const ny = y / 42;
      const base = fbm2D(nx, ny, seed);
      const grain = hash2D(x, y, seed + 777) * 0.14;
      const streak = valueNoise2D(x / 88, y / 18, seed + 333) * 0.12;
      const shade = base * 0.74 + grain + streak;

      const delta = (shade - 0.5) * 44;
      const r = Math.max(0, Math.min(255, Math.round(br + delta * dr)));
      const g = Math.max(0, Math.min(255, Math.round(bg + delta * dg)));
      const b = Math.max(0, Math.min(255, Math.round(bb + delta * db)));

      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Genera una baldosa de ruido metálico/óxido para techos de búnkeres y pilares.
 */
function buildConcreteWallTile(seed: number, size: number, biome: BiomeConfig): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const [wr, wg, wb] = biome.wallRgb;
  const [rr, rg, rb] = biome.wallRustRgb;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = fbm2D(x / 20, y / 20, seed + 55);
      const grit = hash2D(x, y, seed + 911) * 0.18;
      const rust = valueNoise2D(x / 36, y / 36, seed + 221);
      const d = (f * 0.8 + grit - 0.45) * 32;
      const rustMix = rust > 0.68 ? (rust - 0.68) * 1.4 : 0;

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(wr + d + rustMix * rr)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(wg + d + rustMix * rg)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(wb + d + rustMix * rb)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function pointNearObstacle(x: number, y: number, margin: number, obstacles: FractureObstacle[]): boolean {
  for (const obs of obstacles) {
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

/**
 * Construye charcos irregulares de aceite/refrigerante para reflexión planar selectiva.
 */
function generatePuddles(
  seedString: string,
  width: number,
  height: number,
  obstacles: FractureObstacle[],
  biome: BiomeConfig,
): FracturePuddle[] {
  const rng = new SeededRandom(hashSeedToUint32(seedString + '_PUDDLES'));
  const puddles: FracturePuddle[] = [];
  const pKind = biome.primaryPuddleKind;
  const targets = [
    { cx: width * 0.36, cy: height * 0.56, kind: pKind },
    { cx: width * 0.64, cy: height * 0.44, kind: 'coolant' as const },
    { cx: width * 0.5, cy: height * 0.28, kind: pKind },
    { cx: width * 0.52, cy: height * 0.74, kind: pKind },
  ];

  for (const t of targets) {
    const px = t.cx + rng.range(-75, 75);
    const py = t.cy + rng.range(-55, 55);
    if (pointNearObstacle(px, py, 65, obstacles)) continue;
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
    puddles.push({ x: px, y: py, rx, ry, rotation: rot, points: pts, kind: t.kind });
  }
  return puddles;
}

function drawSoftDirectionalCastShadow(
  ctx: CanvasRenderingContext2D,
  obs: FractureObstacle,
  heightFactor: number,
): void {
  const sx = SUN_DIR_X * heightFactor;
  const sy = SUN_DIR_Y * heightFactor;

  // Polígono proyectado (extrusión de esquinas hacia la dirección solar)
  const poly = [
    { x: obs.x + obs.w, y: obs.y },
    { x: obs.x + obs.w + sx, y: obs.y + sy },
    { x: obs.x + obs.w + sx, y: obs.y + obs.h + sy },
    { x: obs.x + sx, y: obs.y + obs.h + sy },
    { x: obs.x, y: obs.y + obs.h },
    { x: obs.x + obs.w, y: obs.y + obs.h },
  ];

  // Penumbra suave en 4 capas progresivas (sin coste de filter por frame)
  const passes = [
    { ox: 10, oy: 10, alpha: 0.08 },
    { ox: 5, oy: 5, alpha: 0.11 },
    { ox: 2, oy: 2, alpha: 0.14 },
    { ox: 0, oy: 0, alpha: 0.18 },
  ];

  for (const p of passes) {
    ctx.fillStyle = `rgba(14, 12, 10, ${p.alpha})`;
    ctx.beginPath();
    ctx.moveTo(poly[0].x + p.ox * 0.4, poly[0].y + p.oy * 0.4);
    for (let i = 1; i < poly.length; i++) {
      const expand = i >= 1 && i <= 3 ? 1 : 0;
      ctx.lineTo(poly[i].x + p.ox * expand, poly[i].y + p.oy * expand);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawStaticAmbientOcclusion(
  ctx: CanvasRenderingContext2D,
  obs: FractureObstacle,
): void {
  // Oclusión ambiental de contacto alrededor del perímetro de la base
  const pad = 24;
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;

  ctx.save();
  for (const ring of [
    { spread: pad, alpha: 0.1 },
    { spread: 14, alpha: 0.14 },
    { spread: 6, alpha: 0.2 },
  ]) {
    ctx.fillStyle = `rgba(16, 13, 10, ${ring.alpha})`;
    ctx.fillRect(
      obs.x - ring.spread,
      obs.y - ring.spread,
      obs.w + ring.spread * 2,
      obs.h + ring.spread * 2,
    );
  }
  // Pequeño refuerzo en esquina de sombra
  const rad = Math.max(obs.w, obs.h) * 0.65;
  const aoGrad = ctx.createRadialGradient(cx + 6, cy + 6, rad * 0.25, cx + 6, cy + 6, rad * 1.15);
  aoGrad.addColorStop(0, 'rgba(15, 12, 9, 0.2)');
  aoGrad.addColorStop(1, 'rgba(15, 12, 9, 0)');
  ctx.fillStyle = aoGrad;
  ctx.beginPath();
  ctx.arc(cx + 6, cy + 6, rad * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Greebling industrial procedural determinista (coste runtime ≈ 0 al pre-cocinarse).
 * Añade placas hundidas, rejillas de ventilación, tuberías con bridas, escotillas,
 * pernos perimetrales y franjas stencil sobre búnkeres, muros y pilares.
 */
function drawObstacleGreebling(
  ctx: CanvasRenderingContext2D,
  obs: FractureObstacle,
  rng: SeededRandom,
  index: number,
): void {
  const pad = 10;
  const innerX = obs.x + pad;
  const innerY = obs.y + pad;
  const innerW = obs.w - pad * 2;
  const innerH = obs.h - pad * 2;
  if (innerW < 18 || innerH < 18) return;

  ctx.save();

  if (obs.kind === 'pillar') {
    // Cruceta de refuerzo en acero y tuerca central
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    ctx.strokeStyle = 'rgba(18, 15, 12, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(innerX, innerY);
    ctx.lineTo(innerX + innerW, innerY + innerH);
    ctx.moveTo(innerX + innerW, innerY);
    ctx.lineTo(innerX, innerY + innerH);
    ctx.stroke();

    // Tapa octogonal elevada con bisel solar
    const capR = Math.min(innerW, innerH) * 0.34;
    ctx.fillStyle = 'rgba(54, 48, 42, 0.92)';
    ctx.strokeStyle = 'rgba(18, 15, 12, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const px = cx + Math.cos(a) * capR;
      const py = cy + Math.sin(a) * capR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, capR * 0.58, Math.PI * 0.85, Math.PI * 1.8);
    ctx.stroke();

    ctx.fillStyle = '#181512';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, capR * 0.25), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Juntas de sub-placas en el techo
  const horizontal = obs.w >= obs.h;
  const splits = Math.max(1, Math.min(3, Math.floor((horizontal ? innerW : innerH) / 68)));
  for (let s = 1; s <= splits; s++) {
    const ratio = s / (splits + 1);
    if (horizontal) {
      const sx = Math.round(innerX + innerW * ratio);
      ctx.strokeStyle = 'rgba(18, 15, 12, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, innerY);
      ctx.lineTo(sx, innerY + innerH);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 1.5, innerY);
      ctx.lineTo(sx + 1.5, innerY + innerH);
      ctx.stroke();
    } else {
      const sy = Math.round(innerY + innerH * ratio);
      ctx.strokeStyle = 'rgba(18, 15, 12, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(innerX, sy);
      ctx.lineTo(innerX + innerW, sy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, sy + 1.5);
      ctx.lineTo(innerX + innerW, sy + 1.5);
      ctx.stroke();
    }
  }

  // Rejilla de ventilación industrial (lamas oscuras + labio solar)
  const ventW = Math.min(innerW * 0.42, 46);
  const ventH = Math.min(innerH * 0.42, 34);
  if (ventW >= 22 && ventH >= 16) {
    const vx = innerX + 6 + (rng.next() > 0.5 ? innerW * 0.08 : 0);
    const vy = innerY + 6;
    ctx.fillStyle = 'rgba(20, 18, 16, 0.72)';
    ctx.fillRect(vx, vy, ventW, ventH);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx, vy, ventW, ventH);

    const slats = Math.max(3, Math.floor(ventH / 5));
    for (let i = 1; i < slats; i++) {
      const ly = vy + (ventH * i) / slats;
      ctx.strokeStyle = 'rgba(10, 8, 7, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vx + 2, ly);
      ctx.lineTo(vx + ventW - 2, ly);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(214, 198, 174, 0.16)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(vx + 2, ly - 1.2);
      ctx.lineTo(vx + ventW - 2, ly - 1.2);
      ctx.stroke();
    }
  }

  // Tubería de refrigerante/escape con bridas metálicas
  if (innerW >= 54 || innerH >= 54) {
    const pipeY = innerY + innerH - Math.min(18, innerH * 0.28);
    const pipeX0 = innerX + 8;
    const pipeX1 = innerX + innerW - 8;
    const pipeGrad = ctx.createLinearGradient(0, pipeY - 4, 0, pipeY + 4);
    pipeGrad.addColorStop(0, 'rgba(210, 195, 170, 0.34)');
    pipeGrad.addColorStop(0.5, 'rgba(92, 84, 74, 0.82)');
    pipeGrad.addColorStop(1, 'rgba(24, 20, 16, 0.92)');
    ctx.fillStyle = pipeGrad;
    ctx.fillRect(pipeX0, pipeY - 3.5, Math.max(20, pipeX1 - pipeX0), 7);

    // Bridas de unión cada ~34px
    const span = pipeX1 - pipeX0;
    const flangeCount = Math.max(2, Math.floor(span / 34));
    for (let f = 0; f <= flangeCount; f++) {
      const fx = pipeX0 + (span * f) / flangeCount;
      ctx.fillStyle = 'rgba(34, 30, 26, 0.9)';
      ctx.fillRect(fx - 2.5, pipeY - 5, 5, 10);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.28)';
      ctx.fillRect(fx - 1.5, pipeY - 4.5, 2, 2);
    }
  }

  // Escotilla de acceso con bisagras y válvula en búnkeres amplios
  if (innerW >= 62 && innerH >= 50) {
    const hx = innerX + innerW - 32;
    const hy = innerY + 12;
    const hs = 22;
    ctx.fillStyle = 'rgba(56, 51, 46, 0.92)';
    ctx.fillRect(hx, hy, hs, hs);
    ctx.strokeStyle = 'rgba(18, 15, 12, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(hx, hy, hs, hs);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx + hs, hy + 1);
    ctx.lineTo(hx + 1, hy + 1);
    ctx.lineTo(hx + 1, hy + hs);
    ctx.stroke();

    // Rueda de válvula cenital
    const vx = hx + hs / 2;
    const vy = hy + hs / 2;
    ctx.strokeStyle = rng.next() > 0.35 ? 'rgba(245, 158, 11, 0.52)' : 'rgba(34, 211, 238, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(vx, vy, 5.5, 0, Math.PI * 2);
    ctx.moveTo(vx - 5.5, vy);
    ctx.lineTo(vx + 5.5, vy);
    ctx.moveTo(vx, vy - 5.5);
    ctx.lineTo(vx, vy + 5.5);
    ctx.stroke();
  }

  // Línea de remaches a lo largo del borde largo
  ctx.fillStyle = 'rgba(20, 16, 12, 0.62)';
  const rivetStep = 22;
  for (let rx = innerX + 10; rx < innerX + innerW - 10; rx += rivetStep) {
    ctx.beginPath();
    ctx.arc(rx, innerY + 1.5, 1.4, 0, Math.PI * 2);
    ctx.arc(rx, innerY + innerH - 1.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stencil sutil de identificación industrial
  if (innerW >= 78 && innerH >= 38) {
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(234, 224, 200, 0.24)';
    ctx.fillText(`B-${String(index + 1).padStart(2, '0')}`, innerX + 6, innerY + innerH - 28);
  }

  ctx.restore();
}

/**
 * Cocina offscreen todo el terreno estático del sector (ruido procedural, losas,
 * grietas, manchas de polvo/aceite, AO de contacto y sombras direccionales suaves).
 */
export function bakeArenaAssets(
  seedString: string,
  width: number,
  height: number,
  obstacles: FractureObstacle[],
  biomeId: BiomeId = 'patio_ocre',
): BakedArenaAssets {
  const biome = getBiomeById(biomeId);
  const seedKey = `${seedString}:${biome.id}`;
  const seed = hashSeedToUint32(seedString);
  const rng = new SeededRandom(seed);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const puddles = generatePuddles(seedString, width, height, obstacles, biome);
  if (!ctx) {
    return {
      seedKey,
      biomeId: biome.id,
      arenaCanvas: canvas,
      normalCanvas: document.createElement('canvas'),
      roughnessCanvas: document.createElement('canvas'),
      puddles,
    };
  }

  // 1. Procedural noise base parametrizado por bioma
  const noiseTile = buildConcreteNoiseTile(seed, 256, biome);
  const pattern = ctx.createPattern(noiseTile, 'repeat');
  ctx.fillStyle = pattern ?? FRACTURE_PALETTE.arenaBase;
  ctx.fillRect(0, 0, width, height);

  // 2. Variación tonal de losas industriales
  const tile = 160;
  for (let y = 0; y < height; y += tile) {
    for (let x = 0; x < width; x += tile) {
      const shade = rng.range(-0.045, 0.045);
      if (shade > 0) {
        ctx.fillStyle = `rgba(235, 214, 180, ${shade.toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(38, 30, 22, ${Math.abs(shade).toFixed(3)})`;
      }
      ctx.fillRect(x, y, tile, tile);

      // Juntas de dilatación con doble bisel (sombra interior + borde solar)
      ctx.strokeStyle = 'rgba(42, 33, 24, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);

      ctx.strokeStyle = 'rgba(236, 219, 188, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + tile - 2);
      ctx.lineTo(x + 2, y + 2);
      ctx.lineTo(x + tile - 2, y + 2);
      ctx.stroke();
    }
  }

  // 3. Bandas sutiles de polvo/ceniza/sal arrastrado por el viento (macro-ruido)
  const [dustR, dustG, dustB] = biome.dustRgb;
  for (let i = 0; i < 16; i++) {
    const dx = rng.range(100, width - 100);
    const dy = rng.range(100, height - 100);
    const rx = rng.range(120, 280);
    const ry = rng.range(45, 110);
    const dustGrad = ctx.createRadialGradient(dx, dy, 10, dx, dy, rx);
    dustGrad.addColorStop(0, `rgba(${dustR}, ${dustG}, ${dustB}, 0.14)`);
    dustGrad.addColorStop(1, `rgba(${dustR}, ${dustG}, ${dustB}, 0)`);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = dustGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Grietas multi-rama deterministas con relieve de borde
  ctx.lineCap = 'round';
  for (let i = 0; i < 20; i++) {
    let cx = rng.range(120, width - 120);
    let cy = rng.range(120, height - 120);
    let ang = rng.range(0, Math.PI * 2);
    const segs = rng.rangeInt(3, 6);

    for (let s = 0; s < segs; s++) {
      const len = rng.range(24, 52);
      const nx = cx + Math.cos(ang) * len;
      const ny = cy + Math.sin(ang) * len;
      // Borde iluminado solar
      ctx.strokeStyle = 'rgba(232, 212, 178, 0.18)';
      ctx.lineWidth = 3.2 - s * 0.35;
      ctx.beginPath();
      ctx.moveTo(cx + 1.5, cy + 1.5);
      ctx.lineTo(nx + 1.5, ny + 1.5);
      ctx.stroke();

      // Fisura profunda
      ctx.strokeStyle = 'rgba(38, 30, 21, 0.56)';
      ctx.lineWidth = 2.2 - s * 0.25;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      cx = nx;
      cy = ny;
      ang += rng.range(-0.8, 0.8);
    }
  }

  // 4b. Fracturas Voronoi pre-cocinadas en losas de hormigón (identidad visual FRACTURE)
  for (let i = 0; i < 6; i++) {
    const fx = rng.range(180, width - 180);
    const fy = rng.range(160, height - 160);
    if (pointNearObstacle(fx, fy, 42, obstacles)) continue;
    const rad = rng.range(46, 84);
    const cells = generateFracturePattern(rng, rad, rng.rangeInt(6, 9), 10, 0.91);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rng.range(0, Math.PI * 2));
    for (const cell of cells) {
      if (cell.originPolygon.length < 3) continue;
      ctx.beginPath();
      cell.originPolygon.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      const tint = rng.range(-0.04, 0.03);
      ctx.fillStyle = tint > 0 ? `rgba(220, 202, 168, ${tint.toFixed(3)})` : `rgba(34, 27, 20, ${Math.abs(tint + 0.04).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 27, 20, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. AO perimetral interior de los muros de la arena
  const edgeAO = 52;
  const topGrad = ctx.createLinearGradient(0, 16, 0, 16 + edgeAO);
  topGrad.addColorStop(0, 'rgba(14, 12, 10, 0.42)');
  topGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 16, width, edgeAO);

  const leftGrad = ctx.createLinearGradient(16, 0, 16 + edgeAO, 0);
  leftGrad.addColorStop(0, 'rgba(14, 12, 10, 0.38)');
  leftGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(16, 0, edgeAO, height);

  // 6. Marcas de sector sutiles (guías espaciales)
  ctx.strokeStyle = 'rgba(34, 29, 24, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 180, 0, Math.PI * 2);
  ctx.stroke();

  // 7. Ambient occlusion y soft directional shadows pre-cocinados para obstáculos estáticos
  for (const obs of obstacles) {
    drawStaticAmbientOcclusion(ctx, obs);
    drawSoftDirectionalCastShadow(ctx, obs, obs.kind === 'pillar' ? 68 : 48);
  }

  // 8. Obstáculos brutalistas con textura de ruido, óxido, bisel y Fresnel rim solar
  const wallTile = buildConcreteWallTile(seed + 19, 128, biome);
  const wallPattern = ctx.createPattern(wallTile, 'repeat');

  const greebleRng = new SeededRandom(seed ^ 0x47524542);
  for (let oi = 0; oi < obstacles.length; oi++) {
    const obs = obstacles[oi];
    // Base inferior oscura del bioma
    ctx.fillStyle = biome.wallBaseHex;
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

    // Techo texturizado
    ctx.fillStyle = wallPattern ?? biome.wallTopHex;
    ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);

    // Greebling industrial procedural (rejillas, tuberías, escotillas, remaches)
    drawObstacleGreebling(ctx, obs, greebleRng, oi);

    // Fresnel / rim light direccional solar (arista superior e izquierda)
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(obs.x + 1, obs.y + obs.h - 1);
    ctx.lineTo(obs.x + 1, obs.y + 1);
    ctx.lineTo(obs.x + obs.w - 1, obs.y + 1);
    ctx.stroke();

    // Sombra de bisel interior (arista inferior y derecha)
    ctx.strokeStyle = 'rgba(18, 15, 12, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(obs.x + obs.w - 1, obs.y + 1);
    ctx.lineTo(obs.x + obs.w - 1, obs.y + obs.h - 1);
    ctx.lineTo(obs.x + 1, obs.y + obs.h - 1);
    ctx.stroke();

    // Remaches industriales en las esquinas
    ctx.fillStyle = 'rgba(18, 15, 12, 0.55)';
    for (const [rx, ry] of [
      [obs.x + 12, obs.y + 12],
      [obs.x + obs.w - 12, obs.y + 12],
      [obs.x + 12, obs.y + obs.h - 12],
      [obs.x + obs.w - 12, obs.y + obs.h - 12],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Franja táctica de advertencia ámbar
    ctx.fillStyle = FRACTURE_PALETTE.wallHazard;
    ctx.fillRect(obs.x + 8, obs.y + 6, Math.min(24, obs.w - 16), 4);
    ctx.fillRect(obs.x + obs.w - Math.min(32, obs.w - 8), obs.y + obs.h - 10, Math.min(24, obs.w - 16), 4);
  }

  // 9. Marco perimetral y señalización industrial
  ctx.strokeStyle = biome.wallBaseHex;
  ctx.lineWidth = 34;
  ctx.strokeRect(0, 0, width, height);

  ctx.strokeStyle = FRACTURE_PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.setLineDash([28, 22]);
  ctx.strokeRect(24, 24, width - 48, height - 48);
  ctx.setLineDash([]);

  // 10. AO sutil de transición alrededor de los charcos para la reflexión planar
  for (const puddle of puddles) {
    ctx.save();
    ctx.translate(puddle.x, puddle.y);
    ctx.rotate(puddle.rotation);
    ctx.beginPath();
    puddle.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x * 1.12, pt.y * 1.12);
      else ctx.lineTo(pt.x * 1.12, pt.y * 1.12);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(22, 18, 14, 0.24)';
    ctx.fill();
    ctx.restore();
  }

  // 11. Hornear Normal Map y Roughness Map reales (media resolución para carga rápida en GPU)
  const { normalCanvas, roughnessCanvas } = bakeNormalAndRoughnessMaps(
    seed,
    Math.round(width / 2),
    Math.round(height / 2),
    width,
    height,
    obstacles,
    puddles,
  );

  return { seedKey, biomeId: biome.id, arenaCanvas: canvas, normalCanvas, roughnessCanvas, puddles };
}

function pointInPuddleLocal(
  wx: number,
  wy: number,
  puddles: FracturePuddle[],
): FracturePuddle | null {
  for (const p of puddles) {
    const dx = wx - p.x;
    const dy = wy - p.y;
    const maxR = Math.max(p.rx, p.ry) * 1.25;
    if (dx * dx + dy * dy > maxR * maxR) continue;
    const cos = Math.cos(-p.rotation);
    const sin = Math.sin(-p.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const nx = lx / p.rx;
    const ny = ly / p.ry;
    if (nx * nx + ny * ny <= 0.96) return p;
  }
  return null;
}

/**
 * Construye un Normal Map en espacio tangente (RGB) usando diferencias finitas (Sobel)
 * y un Roughness Map (valor en R/G/B: 0.14 charcos, 0.42 bordes metálicos, 0.90 hormigón mate).
 */
function bakeNormalAndRoughnessMaps(
  seed: number,
  mw: number,
  mh: number,
  worldW: number,
  worldH: number,
  obstacles: FractureObstacle[],
  puddles: FracturePuddle[],
): { normalCanvas: HTMLCanvasElement; roughnessCanvas: HTMLCanvasElement } {
  const heightField = new Float32Array(mw * mh);
  const roughField = new Float32Array(mw * mh);
  const scaleX = worldW / mw;
  const scaleY = worldH / mh;

  for (let y = 0; y < mh; y++) {
    const wy = y * scaleY;
    const tileY = wy % 160;
    const nearJointY = tileY < 3 || tileY > 157;

    for (let x = 0; x < mw; x++) {
      const wx = x * scaleX;
      const idx = y * mw + x;
      const tileX = wx % 160;
      const nearJointX = tileX < 3 || tileX > 157;

      // Altura y rugosidad base de hormigón ocre solarizado
      const f = fbm2D(wx / 46, wy / 46, seed + 13);
      const micro = hash2D(x, y, seed + 409) * 0.12;
      let h = 0.25 + f * 0.24 + micro;
      let r = 0.88 + (micro - 0.06) * 0.5;

      // Juntas de dilatación hundidas (capturan luz rasante de explosiones)
      if (nearJointX || nearJointY) {
        h -= 0.2;
        r = 0.96;
      }

      // Charcos de aceite/refrigerante: planos y muy lisos (baja rugosidad)
      const puddle = pointInPuddleLocal(wx, wy, puddles);
      if (puddle) {
        h = 0.12;
        r = puddle.kind === 'coolant' ? 0.13 : 0.16;
      }

      heightField[idx] = h;
      roughField[idx] = r;
    }
  }

  // Obstáculos brutalistas con bisel 3D fuerte y bordes metálicos más pulidos
  for (const obs of obstacles) {
    const x0 = Math.max(0, Math.floor(obs.x / scaleX));
    const x1 = Math.min(mw - 1, Math.ceil((obs.x + obs.w) / scaleX));
    const y0 = Math.max(0, Math.floor(obs.y / scaleY));
    const y1 = Math.min(mh - 1, Math.ceil((obs.y + obs.h) / scaleY));
    const bevel = 4;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * mw + x;
        const dEdge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
        const slope = Math.min(1, dEdge / bevel);
        const wx = x * scaleX;
        const wy = y * scaleY;
        const rustNoise = fbm2D(wx / 22, wy / 22, seed + 71);
        let h = 0.35 + slope * 0.62 + rustNoise * 0.14;
        let r = dEdge < bevel ? 0.38 : 0.68 + rustNoise * 0.22;

        // Micro-relieve PBR del greebling (lamas de ventilación y juntas de sub-placas)
        if (dEdge >= bevel && obs.kind !== 'pillar') {
          const lx = wx - obs.x - 10;
          const ly = wy - obs.y - 10;
          const iw = obs.w - 20;
          const ih = obs.h - 20;
          if (lx > 6 && lx < 52 && ly > 6 && ly < Math.min(ih * 0.44, 40)) {
            h -= ((Math.floor(ly) % 5) < 2 ? 0.22 : -0.06);
            r = 0.46;
          }
          // Tubería inferior metálica con menor rugosidad para capturar destellos
          const pipeY = ih - Math.min(18, ih * 0.28);
          if (lx > 8 && lx < iw - 8 && Math.abs(ly - pipeY) < 4) {
            h += 0.16 * (1 - Math.abs(ly - pipeY) / 4);
            r = 0.32;
          }
          // Juntas de sub-placas
          if (iw >= ih && Math.abs(lx - iw * 0.5) < 2.2) {
            h -= 0.14;
            r = 0.88;
          }
        }

        heightField[idx] = h;
        roughField[idx] = r;
      }
    }
  }

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = mw;
  normalCanvas.height = mh;
  const nCtx = normalCanvas.getContext('2d');

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = mw;
  roughnessCanvas.height = mh;
  const rCtx = roughnessCanvas.getContext('2d');

  if (!nCtx || !rCtx) {
    return { normalCanvas, roughnessCanvas };
  }

  const nImg = nCtx.createImageData(mw, mh);
  const rImg = rCtx.createImageData(mw, mh);
  const nData = nImg.data;
  const rData = rImg.data;
  const strength = 4.6;

  for (let y = 0; y < mh; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < mh - 1 ? y + 1 : mh - 1;
    for (let x = 0; x < mw; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < mw - 1 ? x + 1 : mw - 1;

      const hL = heightField[y * mw + xm];
      const hR = heightField[y * mw + xp];
      const hU = heightField[ym * mw + x];
      const hD = heightField[yp * mw + x];

      let nx = (hL - hR) * strength;
      let ny = (hU - hD) * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * mw + x) * 4;
      nData[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nData[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(roughField[y * mw + x] * 255)));
      // Canal G empaqueta el heightmap normalizado (0..1) para Displacement/Parallax Mapping
      const hv = Math.max(0, Math.min(255, Math.round(heightField[y * mw + x] * 220)));
      rData[idx] = rv;
      rData[idx + 1] = hv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return { normalCanvas, roughnessCanvas };
}
