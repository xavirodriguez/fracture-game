import {
  DEFAULT_SHIELD_ARC,
  getEnemySilhouettePoints,
  getShieldHalfArc,
  getTurretTelegraphOffsets,
  getWorldSunLocalVector,
  raycastObstacles,
  type RectBounds,
} from './geometry';
import { FRACTURE_PALETTE } from './palette';
import type { FractureBossState, FractureEnemy } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Traza un polígono regular centrado.
 */
function traceRegularPoly(ctx: CanvasRenderingContext2D, sides: number, r: number, phase = 0): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides + phase;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Traza la silueta principal del enemigo en coordenadas locales (fuente única compartida con Skia móvil).
 */
export function traceEnemySilhouette(
  ctx: CanvasRenderingContext2D,
  role: FractureEnemy['role'],
  r: number,
  shieldArc = 1.25,
): void {
  const pts = getEnemySilhouettePoints(role, r, shieldArc);
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
}

/**
 * Dibuja franjas industriales de advertencia (ámbar / negro) recortadas al rectángulo indicado.
 * Debe reservarse para amenazas activas (estado telegraph o attack).
 */
export function drawHazardStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stripeColor: string,
  darkColor: string = FRACTURE_PALETTE.hazardDark,
  pitch = 6,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = darkColor;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = stripeColor;
  for (let sx = x - h; sx < x + w + h; sx += pitch * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + pitch, y + h);
    ctx.lineTo(sx + pitch + h * 0.75, y);
    ctx.lineTo(sx + h * 0.75, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Remache metálico sutil con brillo superior izquierdo.
 */
export function drawRivet(ctx: CanvasRenderingContext2D, x: number, y: number, r = 1.4): void {
  ctx.fillStyle = FRACTURE_PALETTE.rivetShadow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = FRACTURE_PALETTE.rivetGlint;
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Superposición compartida de desgaste/daño estructural según porcentaje de HP.
 * Incluye hollín (<72%), chispas/humo (<55%) y muesca de blindaje desprendido (<30%).
 */
export function drawBattleDamageOverlay(
  ctx: CanvasRenderingContext2D,
  r: number,
  hpRatio: number,
  tick: number,
  seedId: number,
  reducedMotion = false,
): void {
  if (hpRatio >= 0.72) return;
  const heavy = hpRatio < 0.55;
  const critical = hpRatio < 0.3;
  const phase = (seedId * 1.37) % (Math.PI * 2);
  const pulse = critical
    ? reducedMotion
      ? 0.78
      : 0.55 + Math.sin(tick * 0.28 + seedId) * 0.35
    : 0.46;

  ctx.save();
  // Mancha de hollín / impacto
  const sx = Math.cos(phase) * r * 0.28;
  const sy = Math.sin(phase) * r * 0.28;
  const scorch = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * (critical ? 0.76 : 0.62));
  scorch.addColorStop(0, FRACTURE_PALETTE.scorchCore);
  scorch.addColorStop(1, FRACTURE_PALETTE.scorchFade);
  ctx.fillStyle = scorch;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Grietas calientes internas
  const cracks = critical ? 4 : heavy ? 3 : 2;
  ctx.strokeStyle = critical
    ? FRACTURE_PALETTE.amberHot
    : heavy
      ? FRACTURE_PALETTE.amber
      : FRACTURE_PALETTE.rust;
  ctx.globalAlpha = critical ? pulse : 0.62;
  ctx.lineWidth = critical ? 1.55 : 1.05;
  ctx.lineCap = 'round';
  for (let i = 0; i < cracks; i++) {
    const a = phase + i * 2.15;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.08, Math.sin(a) * r * 0.08);
    ctx.lineTo(Math.cos(a + 0.22) * r * 0.44, Math.sin(a + 0.22) * r * 0.44);
    ctx.lineTo(Math.cos(a - 0.14) * r * 0.76, Math.sin(a - 0.14) * r * 0.76);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Volutas de humo y chispas por daño medio-alto (<55%)
  if (heavy) {
    const puffCount = critical ? 3 : 2;
    for (let i = 0; i < puffCount; i++) {
      const cycle = reducedMotion ? 0.45 : ((tick * 0.045 + i * 0.37 + seedId * 0.11) % 1);
      const pa = phase + 1.4 + i * 1.9;
      const px = Math.cos(pa) * r * (0.28 + cycle * 0.32);
      const py = Math.sin(pa) * r * (0.28 + cycle * 0.32) - (reducedMotion ? 0 : cycle * 6);
      const pr = 2.8 + cycle * (critical ? 5.2 : 3.6);
      ctx.globalAlpha = (1 - cycle * 0.75) * (critical ? 0.68 : 0.48);
      ctx.fillStyle = critical ? FRACTURE_PALETTE.smokeDark : FRACTURE_PALETTE.smokeLight;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Chispas intermitentes en el borde dañado
    const sparkOn = reducedMotion || Math.sin(tick * 0.55 + seedId * 3.1) > 0.2;
    if (sparkOn) {
      const sa = phase + (reducedMotion ? 0.5 : (Math.floor(tick / 4) * 1.7 + seedId));
      const spx = Math.cos(sa) * r * 0.48;
      const spy = Math.sin(sa) * r * 0.48;
      ctx.fillStyle = FRACTURE_PALETTE.amberHot;
      ctx.beginPath();
      ctx.arc(spx, spy, critical ? 2.1 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Etapa final (<30%): placa / muesca desprendida con reborde caliente
  if (critical) {
    const notchA = phase + Math.PI * 0.65;
    ctx.save();
    ctx.rotate(notchA);
    ctx.fillStyle = FRACTURE_PALETTE.enemyCavityDark;
    ctx.strokeStyle = FRACTURE_PALETTE.rust;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.52, -4.5);
    ctx.lineTo(r * 0.88, -2.5);
    ctx.lineTo(r * 0.84, 5);
    ctx.lineTo(r * 0.48, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Paleta de blindaje metálico solarizado compartida entre jugador, enemigos y jefes.
 */
export function createHullGradient(
  ctx: CanvasRenderingContext2D,
  r: number,
  topHex: string,
  midHex: string,
  bottomHex: string,
  hitFlash: number,
  entityAngle = 0,
): CanvasGradient {
  const sun = getWorldSunLocalVector(entityAngle);
  const grad = ctx.createLinearGradient(-sun.x * r, -sun.y * r, sun.x * r, sun.y * r);
  if (hitFlash > 0) {
    grad.addColorStop(0, FRACTURE_PALETTE.pureWhite);
    grad.addColorStop(0.5, FRACTURE_PALETTE.amberHot);
    grad.addColorStop(1, FRACTURE_PALETTE.amber);
  } else {
    grad.addColorStop(0, topHex);
    grad.addColorStop(0.52, midHex);
    grad.addColorStop(1, bottomHex);
  }
  return grad;
}

export interface ShieldDeflectWaveFX {
  /** Progreso 0..1 de expansión de la onda de impacto en el escudo. */
  progress: number;
  /** Ángulo local (radianes) del impacto respecto al frente del escudo. */
  angle: number;
}

/**
 * Renderiza el cuerpo detallado de cada uno de los 6 enemigos industriales de FRACTURE.
 */
export function drawDetailedEnemyBody(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  tick: number,
  waveTier: number,
  bounce: number,
  reducedMotion: boolean,
  shieldDeflectWave?: ShieldDeflectWaveFX,
): void {
  const r = e.radius;
  const hpRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
  const elite = waveTier >= 3;
  const veteran = waveTier >= 2;
  const strokeColor =
    e.hitFlash > 0
      ? FRACTURE_PALETTE.amberHot
      : bounce > 0.15
        ? FRACTURE_PALETTE.amber
        : elite
          ? FRACTURE_PALETTE.eliteStroke
          : FRACTURE_PALETTE.inkDark;

  // Aura sutil bajo amenazas activas o en telegrafiado (pop táctico inmediato sobre el ocre)
  if (!reducedMotion && (e.state === 'telegraph' || e.state === 'attack' || elite)) {
    const auraRadius = r * (e.state === 'telegraph' ? 1.75 : 1.55);
    const pulse = 0.72 + Math.sin(tick * 0.22 + e.id) * 0.28;
    const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, auraRadius);
    if (e.state === 'telegraph' || e.state === 'attack') {
      aura.addColorStop(0, `rgba(245, 158, 11, ${(0.28 * pulse).toFixed(2)})`);
      aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else {
      aura.addColorStop(0, `rgba(234, 88, 12, ${(0.18 * pulse).toFixed(2)})`);
      aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (e.role === 'drone') {
    drawDrone(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  } else if (e.role === 'turret') {
    drawTurret(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  } else if (e.role === 'rammer') {
    drawRammer(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  } else if (e.role === 'miner') {
    drawMiner(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  } else if (e.role === 'shield') {
    drawShield(ctx, e, r, tick, waveTier, strokeColor, reducedMotion, shieldDeflectWave);
  } else if (e.role === 'repairer') {
    drawRepairer(ctx, e, r, tick, strokeColor, reducedMotion);
  } else if (e.role === 'hunter') {
    drawHunter(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  } else {
    drawArtillery(ctx, e, r, tick, waveTier, strokeColor, reducedMotion);
  }

  // Daño de batalla progresivo común a todos los enemigos (respeta reducedMotion)
  drawBattleDamageOverlay(ctx, r, hpRatio, tick, e.id, reducedMotion);

  // Rebote real de luz cálida por explosiones cercanas en el borde expuesto
  if (!reducedMotion && bounce > 0.12 && e.hitFlash <= 0) {
    ctx.save();
    ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
    ctx.globalAlpha = clamp(bounce * 0.78, 0, 0.82);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ventana visual de aturdimiento (1.4x daño)
  if (e.state === 'stun') {
    const pulse = reducedMotion ? 0.85 : 0.6 + Math.sin(tick * 0.35 + e.id) * 0.35;
    ctx.save();
    ctx.strokeStyle = FRACTURE_PALETTE.repair;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = reducedMotion ? 0 : -tick * 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Insignia veterana discreta en blindaje dorsal (tier >= 2)
  if (veteran && e.hitFlash <= 0) {
    ctx.strokeStyle = elite ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot;
    ctx.lineWidth = elite ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -r * 0.62);
    ctx.lineTo(0, -r * 0.48);
    ctx.lineTo(4, -r * 0.62);
    if (elite) {
      ctx.moveTo(-4, -r * 0.78);
      ctx.lineTo(0, -r * 0.64);
      ctx.lineTo(4, -r * 0.78);
    }
    ctx.stroke();
  }
}

function drawDrone(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const flicker = reducedMotion ? 0.85 : 0.72 + Math.sin(tick * 0.65 + e.id * 2.1) * 0.28;
  const speed = Math.hypot(e.vx, e.vy);
  const plumeLen = 6 + Math.min(12, speed * 0.045) * flicker;

  // Plumas gemelas de propulsión iónica ámbar/naranja
  for (const ny of [-r * 0.36, r * 0.36]) {
    const pGrad = ctx.createLinearGradient(-r * 0.62, ny, -r * 0.62 - plumeLen, ny);
    pGrad.addColorStop(0, FRACTURE_PALETTE.amberHot);
    pGrad.addColorStop(0.45, FRACTURE_PALETTE.amber);
    pGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, ny - 2.6);
    ctx.lineTo(-r * 0.62 - plumeLen, ny);
    ctx.lineTo(-r * 0.62, ny + 2.6);
    ctx.closePath();
    ctx.fill();
  }

  // Aletas estabilizadoras inferiores
  ctx.fillStyle = '#1E1B18';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r * 0.92);
  ctx.lineTo(-r * 1.16, -r * 0.78);
  ctx.lineTo(-r * 0.88, -r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.1, r * 0.92);
  ctx.lineTo(-r * 1.16, r * 0.78);
  ctx.lineTo(-r * 0.88, r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuselaje principal ala delta escalonada (silueta compartida con telegrafiado)
  const topTone =
    waveTier >= 3
      ? FRACTURE_PALETTE.enemyDroneTopElite
      : waveTier >= 1
        ? FRACTURE_PALETTE.enemyDroneTopMid
        : FRACTURE_PALETTE.enemyDroneTop;
  ctx.fillStyle = createHullGradient(ctx, r, topTone, FRACTURE_PALETTE.enemyBody, FRACTURE_PALETTE.enemyPlateDark, e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.1;
  traceEnemySilhouette(ctx, 'drone', r);
  ctx.fill();
  ctx.stroke();

  // Panel dorsal elevado con arista metálica
  if (e.hitFlash <= 0) {
    ctx.fillStyle = FRACTURE_PALETTE.enemyDroneTopMid;
    ctx.beginPath();
    ctx.moveTo(r * 0.72, 0);
    ctx.lineTo(-r * 0.12, -r * 0.34);
    ctx.lineTo(-r * 0.52, -r * 0.2);
    ctx.lineTo(-r * 0.52, r * 0.2);
    ctx.lineTo(-r * 0.12, r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = FRACTURE_PALETTE.seamDark;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Brillo Fresnel direccional en borde superior de ataque
    ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke;
    ctx.globalAlpha = waveTier >= 2 ? 0.85 : 0.62;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r + 3, 0);
    ctx.lineTo(r * 0.24, -r * 0.5);
    ctx.lineTo(-r * 0.28, -r * 0.96);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Franjas de ala
    ctx.fillStyle = waveTier >= 1 ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.rust;
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, -r * 0.84);
    ctx.lineTo(-r * 0.45, -r * 0.72);
    ctx.lineTo(-r * 0.38, -r * 0.44);
    ctx.lineTo(-r * 0.12, -r * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, r * 0.84);
    ctx.lineTo(-r * 0.45, r * 0.72);
    ctx.lineTo(-r * 0.38, r * 0.44);
    ctx.lineTo(-r * 0.12, r * 0.56);
    ctx.closePath();
    ctx.fill();

    // Rejillas de escape laterales
    ctx.fillStyle = FRACTURE_PALETTE.enemyCavityDark;
    ctx.fillRect(-r * 0.72, -r * 0.45, 4.5, 2.8);
    ctx.fillRect(-r * 0.72, r * 0.45 - 2.8, 4.5, 2.8);
  }

  // Visor óptico / núcleo emisivo reactivo al detectar o atacar al jugador
  const engaged = Boolean(e.hasAttackToken) || e.state === 'telegraph' || e.state === 'attack';
  const eyePulse = reducedMotion
    ? engaged
      ? 1
      : 0.82
    : engaged
      ? 0.72 + Math.sin(tick * 0.58 + e.id * 1.7) * 0.28
      : 0.68 + Math.sin(tick * 0.18 + e.id) * 0.2;
  const glowR = engaged ? 11.5 : 7.5;
  const eyeGlow = ctx.createRadialGradient(r * 0.24, 0, 1, r * 0.24, 0, glowR);
  eyeGlow.addColorStop(0, engaged ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot);
  eyeGlow.addColorStop(0.5, engaged ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.amber);
  eyeGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.save();
  ctx.globalAlpha = eyePulse;
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(r * 0.24, 0, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = engaged ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot;
  ctx.fillRect(r * 0.15, engaged ? -3.1 : -2.6, engaged ? 6.2 : 5.2, engaged ? 6.2 : 5.2);
}

function drawTurret(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const isTelegraph = e.state === 'telegraph';
  const isAttack = e.state === 'attack';
  const recoil = isAttack ? -3.5 : 0;

  // Pedestal octogonal con patas hidráulicas ancladas al terreno (desacopladas de la rotación de torreta)
  ctx.save();
  ctx.rotate(-e.angle);
  ctx.fillStyle = '#25211E';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2;
  for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillRect(r * 0.52, -4.5, r * 0.62, 9);
    ctx.strokeRect(r * 0.52, -4.5, r * 0.62, 9);
    drawRivet(ctx, r * 0.96, 0, 1.3);
    ctx.restore();
  }
  ctx.restore();

  // Anillo base dentado de giro
  traceRegularPoly(ctx, 8, r * 1.04, Math.PI / 8);
  ctx.fillStyle = '#2E2723';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2.2;
  ctx.fill();
  ctx.stroke();

  // Cañones dobles articulados con camisa térmica y freno de boca
  const barrelLen = r + 14;
  for (const by of [-8.2, 8.2]) {
    const bx = 2 + recoil;
    // Cilindro base del cañón
    ctx.fillStyle = createHullGradient(ctx, 10, '#5A5049', '#2E2926', '#181513', e.hitFlash);
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.6;
    ctx.fillRect(bx, by - 3.6, barrelLen, 7.2);
    ctx.strokeRect(bx, by - 3.6, barrelLen, 7.2);

    // Anillos disipadores incandescentes
    ctx.fillStyle = isTelegraph || isAttack ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
    ctx.fillRect(bx + 7, by - 4, 3.2, 8);
    ctx.fillRect(bx + 13, by - 4, 2.8, 8);

    // Freno de boca
    ctx.fillStyle = '#1D1A18';
    ctx.fillRect(bx + barrelLen - 4, by - 4.6, 5.5, 9.2);
    ctx.strokeRect(bx + barrelLen - 4, by - 4.6, 5.5, 9.2);

    // Resplandor de boca al cargar o disparar
    if (isTelegraph || isAttack) {
      const mx = bx + barrelLen + 2;
      const mg = ctx.createRadialGradient(mx, by, 1, mx, by, isAttack ? 12 : 9);
      mg.addColorStop(0, '#FFFFFF');
      mg.addColorStop(0.45, FRACTURE_PALETTE.amberHot);
      mg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, by, isAttack ? 12 : 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tambores laterales de munición
  ctx.fillStyle = '#3B2820';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-r * 0.62, -r * 1.12, r * 0.88, 6.5);
  ctx.strokeRect(-r * 0.62, -r * 1.12, r * 0.88, 6.5);
  ctx.fillRect(-r * 0.62, r * 1.12 - 6.5, r * 0.88, 6.5);
  ctx.strokeRect(-r * 0.62, r * 1.12 - 6.5, r * 0.88, 6.5);

  // Cúpula blindada biselada con iluminación solar mundial
  const cTop = waveTier >= 3 ? FRACTURE_PALETTE.enemyTurretTopElite : FRACTURE_PALETTE.enemyTurretTop;
  ctx.fillStyle = createHullGradient(
    ctx,
    r,
    cTop,
    FRACTURE_PALETTE.enemyHeavy,
    FRACTURE_PALETTE.enemyPlateDark,
    e.hitFlash,
    e.angle,
  );
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.3;
  const cr = r * 0.94;
  traceEnemySilhouette(ctx, 'turret', r);
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Franja industrial SOLO durante amenaza activa (telegraph / attack)
    if (isTelegraph || isAttack) {
      drawHazardStripes(
        ctx,
        -cr + 2,
        -cr + 4,
        6,
        cr * 2 - 8,
        FRACTURE_PALETTE.amber,
        FRACTURE_PALETTE.hazardDark,
        3.5,
      );
    }

    // Borde Fresnel de luz solar superior
    ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke;
    ctx.globalAlpha = waveTier >= 2 ? 0.78 : 0.48;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-cr + 5, -cr + 2);
    ctx.lineTo(cr - 5, -cr + 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Remaches de esquina
    const rv = cr - 5;
    drawRivet(ctx, -rv + 4, -rv);
    drawRivet(ctx, rv, -rv);
    drawRivet(ctx, -rv + 4, rv);
    drawRivet(ctx, rv, rv);
  }

  // Reactor térmico central con aspas giratorias
  const coreGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
  coreGlow.addColorStop(0, isTelegraph ? '#FFFFFF' : FRACTURE_PALETTE.amberHot);
  coreGlow.addColorStop(0.5, isTelegraph ? FRACTURE_PALETTE.amber : 'rgba(234, 88, 12, 0.65)');
  coreGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#181311';
  ctx.strokeStyle = FRACTURE_PALETTE.amber;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const vaneRot = reducedMotion ? 0 : tick * (isTelegraph ? 0.24 : 0.055);
  ctx.save();
  ctx.rotate(vaneRot);
  ctx.strokeStyle = isTelegraph ? '#FFFFFF' : FRACTURE_PALETTE.amberHot;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = isTelegraph ? '#FFFFFF' : FRACTURE_PALETTE.rust;
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawRammer(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const charging = e.state === 'attack';
  const telegraph = e.state === 'telegraph';

  // Llamas de escape traseras durante embestida
  if (charging || telegraph) {
    const fLen = charging ? 16 + (reducedMotion ? 4 : (tick % 4) * 3.5) : 9;
    for (const ey of [-r * 0.42, r * 0.42]) {
      const fGrad = ctx.createLinearGradient(-r * 0.98, ey, -r * 0.98 - fLen, ey);
      fGrad.addColorStop(0, '#FFFFFF');
      fGrad.addColorStop(0.35, FRACTURE_PALETTE.amberHot);
      fGrad.addColorStop(0.75, FRACTURE_PALETTE.rust);
      fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.98, ey - 3.8);
      ctx.lineTo(-r * 0.98 - fLen, ey);
      ctx.lineTo(-r * 0.98, ey + 3.8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Orugas acorazadas con eslabones animados
  for (const ty of [-r * 0.98, r * 0.98 - 6]) {
    ctx.fillStyle = '#181512';
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-r * 0.92, ty, r * 1.48, 6);
    ctx.strokeRect(-r * 0.92, ty, r * 1.48, 6);
    const treadOff = reducedMotion ? 0 : (tick * (charging ? 1.8 : 0.45)) % 6;
    ctx.fillStyle = '#4B433B';
    for (let tx = -r * 0.88 + treadOff; tx < r * 0.5; tx += 6) {
      ctx.fillRect(tx, ty + 1, 2.2, 4);
    }
  }

  // Pistones hidráulicos laterales que empujan el ariete
  ctx.fillStyle = charging ? FRACTURE_PALETTE.amberHot : '#94A3B8';
  ctx.fillRect(r * 0.05, -r * 0.78, r * 0.55, 3);
  ctx.fillRect(r * 0.05, r * 0.78 - 3, r * 0.55, 3);

  // Casco de asalto inclinado
  const rTop = waveTier >= 3 ? '#5B3D2C' : '#4B372B';
  ctx.fillStyle = createHullGradient(ctx, r, rTop, '#31251E', '#191411', e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(r * 0.72, -r * 0.74);
  ctx.lineTo(r * 0.4, -r * 0.82);
  ctx.lineTo(-r * 1.0, -r * 0.72);
  ctx.lineTo(-r * 1.12, -r * 0.3);
  ctx.lineTo(-r * 0.9, 0);
  ctx.lineTo(-r * 1.12, r * 0.3);
  ctx.lineTo(-r * 1.0, r * 0.72);
  ctx.lineTo(r * 0.4, r * 0.82);
  ctx.lineTo(r * 0.72, r * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gran pala / ariete frontal soldada en V
  const plowGrad = ctx.createLinearGradient(r * 0.35, -r, r + 13, r);
  if (charging || e.hitFlash > 0) {
    plowGrad.addColorStop(0, '#FFFFFF');
    plowGrad.addColorStop(0.5, FRACTURE_PALETTE.amberHot);
    plowGrad.addColorStop(1, FRACTURE_PALETTE.rust);
  } else {
    plowGrad.addColorStop(0, '#94A3B8');
    plowGrad.addColorStop(0.45, '#5C544D');
    plowGrad.addColorStop(1, '#26211E');
  }
  ctx.fillStyle = plowGrad;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(r + 13, 0);
  ctx.lineTo(r * 0.34, -r * 0.96);
  ctx.lineTo(r * 0.14, -r * 0.72);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(r * 0.14, r * 0.72);
  ctx.lineTo(r * 0.34, r * 0.96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Filo incandescente del ariete
  ctx.strokeStyle = charging || telegraph ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.72)';
  ctx.lineWidth = charging ? 2.8 : 1.8;
  ctx.beginPath();
  ctx.moveTo(r + 12, 0);
  ctx.lineTo(r * 0.36, -r * 0.9);
  ctx.moveTo(r + 12, 0);
  ctx.lineTo(r * 0.36, r * 0.9);
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Franja industrial SOLO durante amenaza activa (telegraph / attack)
    if (telegraph || charging) {
      drawHazardStripes(
        ctx,
        -r * 0.82,
        -r * 0.42,
        7,
        r * 0.84,
        FRACTURE_PALETTE.amber,
        FRACTURE_PALETTE.hazardDark,
        3.2,
      );
    }
    ctx.fillStyle = FRACTURE_PALETTE.enemyCavityDark;
    ctx.fillRect(-r * 0.25, -r * 0.38, r * 0.45, r * 0.76);
    ctx.fillStyle = charging ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust;
    for (let gy = -r * 0.28; gy <= r * 0.28; gy += 4.6) {
      ctx.fillRect(-r * 0.2, gy - 1, r * 0.35, 2.2);
    }

    // Visor blindado frontal
    ctx.fillStyle = charging ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amber;
    ctx.fillRect(r * 0.32, -5.5, 4.2, 11);

    // Remaches de blindaje
    drawRivet(ctx, -r * 0.48, -r * 0.56);
    drawRivet(ctx, -r * 0.48, r * 0.56);
  }
}

function drawMiner(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const deploying = e.state === 'telegraph';

  // Compuertas hidráulicas traseras (se abren al soltar mina)
  const doorOffset = deploying ? 4.5 : 0;
  ctx.fillStyle = '#332A24';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-r - 3, -9 - doorOffset, 7, 7);
  ctx.strokeRect(-r - 3, -9 - doorOffset, 7, 7);
  ctx.fillRect(-r - 3, 2 + doorOffset, 7, 7);
  ctx.strokeRect(-r - 3, 2 + doorOffset, 7, 7);
  if (deploying) {
    ctx.fillStyle = FRACTURE_PALETTE.amberHot;
    ctx.fillRect(-r - 2, -4, 6, 8);
  }

  // Parachoques hexagonales exteriores biselados
  traceRegularPoly(ctx, 6, r * 1.04, 0);
  ctx.fillStyle = createHullGradient(ctx, r, '#463A31', '#2B231E', '#171311', e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // 3 balizas perimetrales de peligro
    const beaconIdx = reducedMotion ? 0 : Math.floor(tick / 10) % 3;
    for (let i = 0; i < 3; i++) {
      const ba = (Math.PI * 2 * i) / 3 + Math.PI / 6;
      const bx = Math.cos(ba) * r * 0.84;
      const by = Math.sin(ba) * r * 0.84;
      const lit = deploying || i === beaconIdx;
      ctx.fillStyle = lit ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.enemyBeaconDim;
      ctx.beginPath();
      ctx.arc(bx, by, lit ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Franja industrial SOLO durante amenaza activa (telegraph / attack)
    if (deploying || e.state === 'attack') {
      drawHazardStripes(
        ctx,
        r * 0.42,
        -r * 0.34,
        5,
        r * 0.68,
        FRACTURE_PALETTE.amber,
        FRACTURE_PALETTE.hazardDark,
        3.2,
      );
    }

    // Borde Fresnel
    ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke;
    ctx.globalAlpha = waveTier >= 2 ? 0.72 : 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, Math.PI * 0.82, Math.PI * 1.58);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Bahía central oscura con carrusel giratorio de 4 minas
  ctx.fillStyle = '#151210';
  ctx.strokeStyle = '#574B42';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const carRot = reducedMotion ? 0 : tick * (deploying ? 0.12 : 0.028);
  ctx.save();
  ctx.rotate(carRot);
  for (let m = 0; m < 4; m++) {
    const ma = (Math.PI * 2 * m) / 4;
    const mx = Math.cos(ma) * r * 0.3;
    const my = Math.sin(ma) * r * 0.3;
    ctx.fillStyle = '#2B2521';
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = deploying ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
    ctx.beginPath();
    ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShield(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
  shieldDeflectWave?: ShieldDeflectWaveFX,
): void {
  const halfArc = getShieldHalfArc(e.shieldArc ?? DEFAULT_SHIELD_ARC);
  const bracing = e.state === 'telegraph';

  // Orugas pesadas laterales
  ctx.fillStyle = '#171513';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-r * 0.96, -r * 0.92, r * 1.5, 6);
  ctx.strokeRect(-r * 0.96, -r * 0.92, r * 1.5, 6);
  ctx.fillRect(-r * 0.96, r * 0.92 - 6, r * 1.5, 6);
  ctx.strokeRect(-r * 0.96, r * 0.92 - 6, r * 1.5, 6);

  // Casco acorazado trapezoidal
  ctx.fillStyle = createHullGradient(ctx, r, '#603B2C', '#40261D', '#1F130F', e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(r * 0.86, -r * 0.82);
  ctx.lineTo(r * 0.86, r * 0.82);
  ctx.lineTo(-r * 0.68, r * 0.72);
  ctx.lineTo(-r * 1.02, r * 0.44);
  ctx.lineTo(-r * 1.02, -r * 0.44);
  ctx.lineTo(-r * 0.68, -r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Placas dorsales y remaches
    ctx.strokeStyle = 'rgba(17, 19, 23, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.72);
    ctx.lineTo(-r * 0.2, r * 0.72);
    ctx.stroke();
    drawRivet(ctx, r * 0.42, -r * 0.56);
    drawRivet(ctx, r * 0.42, r * 0.56);
    drawRivet(ctx, -r * 0.52, -r * 0.48);
    drawRivet(ctx, -r * 0.52, r * 0.48);

    // Brazos hidráulicos que sostienen el escudo frontal
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 0.5, -r * 0.46);
    ctx.lineTo(r + 2, -r * 0.58);
    ctx.moveTo(r * 0.5, r * 0.46);
    ctx.lineTo(r + 2, r * 0.58);
    ctx.stroke();
  }

  // Reactor trasero expuesto en CIAN (señal táctica inequívoca de flanqueo)
  const corePulse = reducedMotion ? 1 : 0.85 + Math.sin(tick * 0.22 + e.id) * 0.15;
  const cGlow = ctx.createRadialGradient(-r * 0.96, 0, 1, -r * 0.96, 0, 14 * corePulse);
  cGlow.addColorStop(0, '#FFFFFF');
  cGlow.addColorStop(0.35, FRACTURE_PALETTE.cyanCore);
  cGlow.addColorStop(0.7, 'rgba(34, 211, 238, 0.55)');
  cGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = cGlow;
  ctx.beginPath();
  ctx.arc(-r * 0.96, 0, 14 * corePulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-r - 2.5, -6, 6.5, 12);
  ctx.strokeRect(-r - 2.5, -6, 6.5, 12);

  // Escudo frontal balístico multicapa curvo
  const sr = r + 7;
  // Base oscura del escudo
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, sr, -halfArc, halfArc);
  ctx.stroke();

  // Cuerpo metálico segmentado
  ctx.strokeStyle = bracing
    ? FRACTURE_PALETTE.amberHot
    : waveTier >= 2
      ? '#CBD5E1'
      : '#94A3B8';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 0, sr, -halfArc + 0.03, halfArc - 0.03);
  ctx.stroke();

  // Junta emisora de deflexión
  ctx.strokeStyle = bracing ? '#FFFFFF' : FRACTURE_PALETTE.amber;
  ctx.lineWidth = bracing ? 2.8 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, sr + 2.2, -halfArc * 0.72, halfArc * 0.72);
  ctx.stroke();

  // Cortes segmentados del escudo
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.8;
  for (const sa of [-halfArc * 0.48, halfArc * 0.48]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * (sr - 5), Math.sin(sa) * (sr - 5));
    ctx.lineTo(Math.cos(sa) * (sr + 5.5), Math.sin(sa) * (sr + 5.5));
    ctx.stroke();
  }

  // Visor central del escudo
  ctx.fillStyle = bracing ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.2;
  ctx.fillRect(sr - 2.5, -4, 5.5, 8);
  ctx.strokeRect(sr - 2.5, -4, 5.5, 8);

  // Onda expansiva de impacto en el escudo sincronizada con shieldDeflect
  if (shieldDeflectWave && shieldDeflectWave.progress >= 0 && shieldDeflectWave.progress < 1) {
    const prog = shieldDeflectWave.progress;
    const waveAlpha = reducedMotion ? 0.8 : 1 - prog;
    const spread = reducedMotion ? halfArc * 0.6 : 0.22 + prog * (halfArc * 0.9);
    const wr = sr + (reducedMotion ? 5 : 4 + prog * 18);
    ctx.save();
    ctx.globalAlpha = waveAlpha;
    ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
    ctx.lineWidth = reducedMotion ? 3.5 : 4.2 * (1 - prog) + 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, wr, shieldDeflectWave.angle - spread, shieldDeflectWave.angle + spread);
    ctx.stroke();

    const ix = Math.cos(shieldDeflectWave.angle) * (sr + 3);
    const iy = Math.sin(shieldDeflectWave.angle) * (sr + 3);
    const ig = ctx.createRadialGradient(ix, iy, 1, ix, iy, reducedMotion ? 10 : 8 + prog * 12);
    ig.addColorStop(0, FRACTURE_PALETTE.pureWhite);
    ig.addColorStop(0.45, FRACTURE_PALETTE.cyan);
    ig.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ix, iy, reducedMotion ? 10 : 8 + prog * 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawArtillery(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const charging = e.state === 'telegraph';
  const progress = charging ? 1 - clamp(e.stateTimer / Math.max(0.01, e.telegraphDuration), 0, 1) : 0;

  // 4 patas estabilizadoras clavadas al terreno (desacopladas de la rotación del mortero)
  ctx.save();
  ctx.rotate(-e.angle);
  ctx.fillStyle = '#241F1B';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(r * 0.65, -4.2, r * 0.52, 8.4);
    ctx.strokeRect(r * 0.65, -4.2, r * 0.52, 8.4);
    ctx.fillStyle = FRACTURE_PALETTE.amber;
    ctx.fillRect(r * 1.02, -3, 2.5, 6);
    ctx.fillStyle = '#241F1B';
    ctx.restore();
  }
  ctx.restore();

  // Plataforma circular acorazada
  const artGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  if (e.hitFlash > 0) {
    artGrad.addColorStop(0, '#FFFFFF');
    artGrad.addColorStop(1, FRACTURE_PALETTE.amber);
  } else {
    artGrad.addColorStop(0, waveTier >= 3 ? '#5E4B3C' : '#4E3F34');
    artGrad.addColorStop(0.65, '#302620');
    artGrad.addColorStop(1, '#181310');
  }
  ctx.fillStyle = artGrad;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Anillo ranurado interior y remaches perimetrales
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, Math.PI * 0.85, Math.PI * 1.6);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + 0.25;
      drawRivet(ctx, Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5), 1.3);
    }

    // Estante trasero con 3 proyectiles de mortero de latón
    ctx.fillStyle = '#1E1A17';
    ctx.fillRect(-r * 0.82, -9, 7, 18);
    ctx.fillStyle = '#EAB308';
    for (const sy of [-5.5, 0, 5.5]) {
      ctx.beginPath();
      ctx.arc(-r * 0.65, sy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Antena / telémetro giratorio lateral
    const radRot = reducedMotion ? 0 : tick * 0.08;
    ctx.save();
    ctx.translate(-3, -r * 0.62);
    ctx.rotate(radRot);
    ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4.5, 0);
    ctx.lineTo(4.5, 0);
    ctx.stroke();
    ctx.fillStyle = FRACTURE_PALETTE.amber;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Cilindros gemelos de retroceso
  ctx.fillStyle = '#64748B';
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-7, -10.5, 16, 4);
  ctx.strokeRect(-7, -10.5, 16, 4);
  ctx.fillRect(-7, 6.5, 16, 4);
  ctx.strokeRect(-7, 6.5, 16, 4);

  // Tambor pesado de mortero
  const recoil = charging ? -2 * progress : 0;
  ctx.fillStyle = createHullGradient(ctx, 14, '#5C5249', '#2E2823', '#161311', e.hitFlash);
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2;
  ctx.fillRect(-9 + recoil, -8.5, 24, 17);
  ctx.strokeRect(-9 + recoil, -8.5, 24, 17);

  // Abrazaderas de latón / advertencia en boca
  ctx.fillStyle = charging ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
  ctx.fillRect(-1 + recoil, -9, 3.5, 18);
  ctx.fillRect(10 + recoil, -9, 5, 18);
  ctx.strokeRect(10 + recoil, -9, 5, 18);

  // Cavidad incandescente del cañón al cargar disparo
  const bx = 15 + recoil;
  ctx.fillStyle = charging ? '#FFFFFF' : '#0F0C0A';
  ctx.fillRect(bx - 2, -5.2, 3, 10.4);
  if (charging) {
    const glow = ctx.createRadialGradient(bx + 1, 0, 1, bx + 1, 0, 10 + progress * 10);
    glow.addColorStop(0, '#FFFFFF');
    glow.addColorStop(0.45, FRACTURE_PALETTE.amberHot);
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx + 1, 0, 10 + progress * 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRepairer(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const healing = e.state === 'attack' || e.state === 'telegraph';
  ctx.fillStyle = createHullGradient(ctx, r, '#2D594B', '#1B3A31', '#0E1F1A', e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.2;
  traceEnemySilhouette(ctx, 'repairer', r);
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Cruz de soporte diegética (legible sin depender solo del color)
    ctx.fillStyle = healing ? '#6EE7B7' : '#3DDC97';
    ctx.fillRect(-r * 0.42, -2.5, r * 0.84, 5);
    ctx.fillRect(-2.5, -r * 0.42, 5, r * 0.84);

    // Anillo pulsante de enlace cuando cura
    if (healing) {
      const pulse = reducedMotion ? 0.8 : 0.65 + Math.sin(tick * 0.35 + e.id) * 0.3;
      ctx.strokeStyle = '#6EE7B7';
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawHunter(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  r: number,
  tick: number,
  waveTier: number,
  strokeColor: string,
  reducedMotion: boolean,
): void {
  const lunging = e.state === 'attack';
  const telegraph = e.state === 'telegraph';
  const plumeLen = lunging ? 18 : telegraph ? 10 : 6;
  const fGrad = ctx.createLinearGradient(-r * 0.9, 0, -r * 0.9 - plumeLen, 0);
  fGrad.addColorStop(0, '#FFFFFF');
  fGrad.addColorStop(0.4, telegraph || lunging ? '#FF633D' : FRACTURE_PALETTE.amberHot);
  fGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = fGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -4);
  ctx.lineTo(-r * 0.9 - plumeLen, 0);
  ctx.lineTo(-r * 0.9, 4);
  ctx.closePath();
  ctx.fill();

  const topTone = waveTier >= 3 ? '#5E3843' : '#452831';
  ctx.fillStyle = createHullGradient(ctx, r, topTone, '#2A191F', '#140C0F', e.hitFlash);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.2;
  traceEnemySilhouette(ctx, 'hunter', r);
  ctx.fill();
  ctx.stroke();

  if (e.hitFlash <= 0) {
    // Franjas de ala interceptor
    ctx.strokeStyle = telegraph || lunging ? '#FF633D' : FRACTURE_PALETTE.amberHot;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 1.25, -r * 0.22);
    ctx.lineTo(r * 0.56, -r * 0.92);
    ctx.moveTo(r * 1.25, r * 0.22);
    ctx.lineTo(r * 0.56, r * 0.92);
    ctx.stroke();

    // Visor óptico central
    const pulse = reducedMotion ? 1 : 0.78 + Math.sin(tick * 0.4 + e.id) * 0.22;
    ctx.fillStyle = telegraph || lunging ? '#FFFFFF' : '#FF633D';
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(r * 0.32, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/**
 * Barra de vida industrial biselada con muescas y cambio de color por daño crítico.
 */
export function drawDetailedEnemyHealthBar(
  ctx: CanvasRenderingContext2D,
  e: FractureEnemy,
  waveTier: number,
): void {
  if (e.hp >= e.maxHp) return;
  const bw = e.role === 'shield' || e.role === 'turret' || e.role === 'artillery' ? 40 : 34;
  const bh = 6;
  const x = e.x - bw / 2;
  const y = e.y - e.radius - 14;
  const ratio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);

  ctx.save();
  ctx.fillStyle = 'rgba(17, 19, 23, 0.9)';
  ctx.fillRect(x - 1, y - 1, bw + 2, bh + 2);
  ctx.strokeStyle = waveTier >= 3 ? '#FDE68A' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 1, y - 1, bw + 2, bh + 2);

  const barGrad = ctx.createLinearGradient(x, y, x, y + bh);
  if (ratio < 0.35) {
    barGrad.addColorStop(0, '#FDBA74');
    barGrad.addColorStop(1, '#DC2626');
  } else {
    barGrad.addColorStop(0, '#FDE68A');
    barGrad.addColorStop(1, '#D97706');
  }
  ctx.fillStyle = barGrad;
  ctx.fillRect(x, y, bw * ratio, bh);

  // Muescas de lectura táctica
  ctx.fillStyle = 'rgba(17, 19, 23, 0.45)';
  ctx.fillRect(x + bw * 0.33, y, 1, bh);
  ctx.fillRect(x + bw * 0.66, y, 1, bh);

  // Destello especular superior
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x, y, bw * ratio, 1.4);
  ctx.restore();
}

/**
 * Telegrafiados tácticos de alta legibilidad para todos los enemigos.
 */
export function drawDetailedEnemyTelegraphs(
  ctx: CanvasRenderingContext2D,
  enemies: FractureEnemy[],
  tick: number,
  wave: number,
  reducedMotion = false,
  obstacles: readonly RectBounds[] = [],
): void {
  for (const e of enemies) {
    if (e.state !== 'telegraph') continue;
    const progress = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.telegraphDuration));

    // Contorno pulsante de alerta alrededor de la silueta del enemigo antes de atacar
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    const pulse = reducedMotion ? 0.9 : 0.45 + 0.5 * Math.sin(tick * 0.45 + e.id);
    const scaleBoost = reducedMotion ? 1.12 : 1.08 + progress * 0.12 + pulse * 0.04;
    ctx.scale(scaleBoost, scaleBoost);
    ctx.strokeStyle = progress > 0.65 ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.amberHot;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2.4;
    traceEnemySilhouette(ctx, e.role, e.radius, e.shieldArc ?? DEFAULT_SHIELD_ARC);
    ctx.stroke();
    ctx.restore();

    if (e.role === 'drone') {
      const maxLen = e.aiAttackKind === 'dive' ? 185 : 420;
      const ray = raycastObstacles(e.x, e.y, e.telegraphAngle, maxLen, obstacles, 0);
      const len = ray.dist;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);
      if (e.aiAttackKind === 'dive') {
        const grad = ctx.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, 'rgba(255, 99, 61, 0.36)');
        grad.addColorStop(1, 'rgba(255, 99, 61, 0.02)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -e.radius * 0.85, len, e.radius * 1.7);
        ctx.strokeStyle = progress > 0.65 ? '#FF633D' : '#FDE68A';
        ctx.lineWidth = 2.1;
        const scroll = (tick * 4.5) % 48;
        for (let k = 0; k < 4; k++) {
          const ox = 16 + ((scroll + k * 48) % Math.max(24, len - 22));
          if (ox > len - 6) continue;
          ctx.beginPath();
          ctx.moveTo(ox - 8, -e.radius * 0.55);
          ctx.lineTo(ox + 6, 0);
          ctx.lineTo(ox - 8, e.radius * 0.55);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = `rgba(232, 193, 93, ${(0.45 + progress * 0.5).toFixed(2)})`;
        ctx.lineWidth = 1.4 + progress * 1.2;
        ctx.setLineDash([10, 7]);
        ctx.lineDashOffset = -tick * 2.2;
        ctx.beginPath();
        ctx.moveTo(Math.min(len, e.radius * 0.8), 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else if (e.role === 'turret') {
      const patternCount = wave >= 3 ? 3 : wave >= 2 ? 2 : 1;
      const pat = (e.patternIndex ?? 0) % patternCount;
      const guideOffsets = getTurretTelegraphOffsets(pat, wave);
      const locked = Boolean(e.lockOn);
      ctx.save();
      for (const off of guideOffsets) {
        const ang = e.telegraphAngle + off;
        const ray = raycastObstacles(e.x, e.y, ang, 740, obstacles, 0);
        const ex = ray.x;
        const ey = ray.y;
        // Resplandor exterior
        ctx.strokeStyle = locked
          ? 'rgba(255, 99, 61, 0.48)'
          : pat === 2
            ? `rgba(254, 243, 199, ${(0.22 + progress * 0.32).toFixed(2)})`
            : `rgba(245, 158, 11, ${(0.18 + progress * 0.25).toFixed(2)})`;
        ctx.lineWidth = (locked ? 8 : 6) + progress * 5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // Haz guía nítido (sólido cuando está bloqueado para disparo justo)
        ctx.strokeStyle = locked ? '#FF633D' : pat === 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
        ctx.lineWidth = locked ? 3.2 : 1.6 + progress * 2.2;
        ctx.setLineDash(locked ? [] : pat === 2 ? [20, 7] : [14, 8]);
        if (!locked) ctx.lineDashOffset = -tick * 2.6;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.role === 'rammer') {
      const ray = raycastObstacles(e.x, e.y, e.telegraphAngle, 350, obstacles, 0);
      const len = ray.dist;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, 'rgba(234, 88, 12, 0.28)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0.04)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, -e.radius, len, e.radius * 2);

      // Rieles de alerta laterales
      ctx.strokeStyle = FRACTURE_PALETTE.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(len, -e.radius);
      ctx.moveTo(0, e.radius);
      ctx.lineTo(len, e.radius);
      ctx.stroke();

      // Chevrons animados avanzando por el corredor
      const scroll = (tick * 4.2) % 72;
      ctx.strokeStyle = `rgba(254, 243, 199, ${(0.55 + progress * 0.4).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      for (let k = -1; k < 5; k++) {
        const ox = scroll + k * 72;
        if (ox < 18 || ox > len - 15) continue;
        ctx.beginPath();
        ctx.moveTo(ox - 12, -e.radius * 0.58);
        ctx.lineTo(ox + 8, 0);
        ctx.lineTo(ox - 12, e.radius * 0.58);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.role === 'artillery') {
      ctx.save();
      // Relleno que se oscurece progresivamente antes de impactar el proyectil
      const darkAlpha = 0.08 + progress * 0.48;
      ctx.fillStyle = `rgba(18, 12, 9, ${darkAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.targetX, e.targetY, 78, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(e.targetX, e.targetY, 6, e.targetX, e.targetY, 78);
      grad.addColorStop(0, `rgba(234, 88, 12, ${(0.16 + progress * 0.3).toFixed(2)})`);
      grad.addColorStop(1, `rgba(234, 88, 12, ${(0.22 + progress * 0.22).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(e.targetX, e.targetY, 78, 0, Math.PI * 2);
      ctx.fill();

      // Anillo exterior discontinuo giratorio
      ctx.save();
      ctx.translate(e.targetX, e.targetY);
      ctx.rotate(tick * 0.045);
      ctx.strokeStyle = FRACTURE_PALETTE.amber;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Anillo de cierre progresivo (ventana de impacto)
      ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(e.targetX, e.targetY, Math.max(4, 78 * progress), 0, Math.PI * 2);
      ctx.stroke();

      // Rombo central de impacto
      ctx.fillStyle = FRACTURE_PALETTE.amberHot;
      ctx.beginPath();
      ctx.moveTo(e.targetX, e.targetY - 7);
      ctx.lineTo(e.targetX + 7, e.targetY);
      ctx.lineTo(e.targetX, e.targetY + 7);
      ctx.lineTo(e.targetX - 7, e.targetY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (e.role === 'miner') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(tick * 0.06);
      ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      traceRegularPoly(ctx, 6, e.radius + 11 + progress * 10, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.role === 'shield') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);
      const arc = getShieldHalfArc(e.shieldArc ?? DEFAULT_SHIELD_ARC);
      const isLunge = e.aiAttackKind === 'lunge';
      ctx.strokeStyle = isLunge ? '#FF633D' : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = isLunge ? 3.8 : 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 13 + progress * 4, -arc, arc);
      ctx.stroke();
      if (isLunge) {
        const ox = e.radius + 24 + progress * 26;
        ctx.beginPath();
        ctx.moveTo(ox - 10, -10);
        ctx.lineTo(ox + 2, 0);
        ctx.lineTo(ox - 10, 10);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.role === 'hunter' && typeof e.interceptX === 'number' && typeof e.interceptY === 'number') {
      ctx.save();
      ctx.strokeStyle = progress > 0.6 ? '#FF633D' : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -tick * 2.5;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.interceptX, e.interceptY);
      ctx.stroke();
      ctx.setLineDash([]);
      // Mira de intercepción predicha
      ctx.beginPath();
      ctx.arc(e.interceptX, e.interceptY, 14 + (1 - progress) * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(e.interceptX - 18, e.interceptY);
      ctx.lineTo(e.interceptX + 18, e.interceptY);
      ctx.moveTo(e.interceptX, e.interceptY - 18);
      ctx.lineTo(e.interceptX, e.interceptY + 18);
      ctx.stroke();
      ctx.restore();
    } else if (e.role === 'repairer' && e.healTargetId) {
      const target = enemies.find((cand) => cand.id === e.healTargetId);
      if (target) {
        ctx.save();
        ctx.strokeStyle = '#3DDC97';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -tick * 1.8;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  // Enlace activo de curación del repairer (visible incluso en estado 'attack')
  for (const e of enemies) {
    if (e.role !== 'repairer' || e.state !== 'attack' || !e.healTargetId) continue;
    const target = enemies.find((cand) => cand.id === e.healTargetId);
    if (!target) continue;
    ctx.save();
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([8, 4]);
    ctx.lineDashOffset = -tick * 2.8;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Cruz pequeña en el aliado curado
    ctx.fillStyle = '#6EE7B7';
    ctx.fillRect(target.x - 6, target.y - target.radius - 12, 12, 3);
    ctx.fillRect(target.x - 1.5, target.y - target.radius - 16.5, 3, 12);
    ctx.restore();
  }
}

/**
 * Capas extra de detalle mecánico para los 3 jefes (blindaje, costillas, placas desprendidas y remaches).
 */
export function drawBossArmorDetails(
  ctx: CanvasRenderingContext2D,
  b: FractureBossState,
  sides: number,
  isVoltaic: boolean,
  isSlag: boolean,
): void {
  if (b.hitFlash > 0) return;

  ctx.save();
  // Anillo blindado interior ranurado
  traceRegularPoly(ctx, sides, b.radius * 0.74, Math.PI / sides);
  ctx.fillStyle = isVoltaic
    ? FRACTURE_PALETTE.bossPlateVoltaicInner
    : isSlag
      ? FRACTURE_PALETTE.bossPlateSlagInner
      : FRACTURE_PALETTE.bossPlateDredgerInner;
  ctx.strokeStyle = isVoltaic
    ? FRACTURE_PALETTE.cyan
    : isSlag
      ? FRACTURE_PALETTE.amber
      : FRACTURE_PALETTE.eliteStroke;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 1.6;
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Costillas radiales, remaches perimetrales y muescas por placas desprendidas según fase
  const accent = isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
  const phaseLostSectors = b.phase === 3 ? 3 : b.phase === 2 ? 1 : 0;
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides;
    const plateDetached = i < phaseLostSectors * 2 && i % 2 === 0;
    const x0 = Math.cos(a) * b.radius * 0.42;
    const y0 = Math.sin(a) * b.radius * 0.42;
    const x1 = Math.cos(a) * b.radius * (plateDetached ? 0.68 : 0.94);
    const y1 = Math.sin(a) * b.radius * (plateDetached ? 0.68 : 0.94);
    ctx.strokeStyle = plateDetached ? FRACTURE_PALETTE.enemyCavityDark : FRACTURE_PALETTE.rivetShadow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Perno luminoso / remache de vértice (o cavidad quemada si se desprendió la placa)
    const vx = Math.cos(a + Math.PI / sides) * b.radius * 0.84;
    const vy = Math.sin(a + Math.PI / sides) * b.radius * 0.84;
    if (plateDetached) {
      ctx.fillStyle = FRACTURE_PALETTE.enemyCavityDark;
      ctx.strokeStyle = FRACTURE_PALETTE.rust;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(vx, vy, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (i % 2 === 0) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(vx, vy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRivet(ctx, vx, vy, 2.2);
    }
  }

  // Zócalos quemados donde se destruyeron nodos débiles
  for (const node of b.weakNodes) {
    if (!node.destroyed) continue;
    const sx = Math.cos(node.angle) * (b.radius - 2);
    const sy = Math.sin(node.angle) * (b.radius - 2);
    ctx.fillStyle = FRACTURE_PALETTE.enemyCavityDark;
    ctx.strokeStyle = FRACTURE_PALETTE.rust;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Identidad mecánica diferenciada por jefe
  if (!isVoltaic && !isSlag) {
    // Núcleo Dragador Mk-III: 4 mandíbulas/brazos de excavación perimetrales
    const jawSpread = b.state === 'telegraph_laser' || b.state === 'laser' ? 0.16 : 0;
    for (let j = 0; j < 4; j++) {
      const ja = (Math.PI * 0.5 * j) + Math.PI * 0.25 + (j % 2 === 0 ? jawSpread : -jawSpread);
      ctx.save();
      ctx.rotate(ja);
      ctx.fillStyle = FRACTURE_PALETTE.enemySteelDark;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 1.8;
      ctx.fillRect(b.radius * 0.72, -5, 16, 10);
      ctx.strokeRect(b.radius * 0.72, -5, 16, 10);
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(b.radius * 0.72 + 11, -3, 4, 6);
      ctx.restore();
    }
  } else if (isSlag) {
    // Soberano de Escoria Mk-V: conductos energéticos hacia nodos débiles activos
    for (const node of b.weakNodes) {
      if (node.destroyed) continue;
      ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(node.angle) * 14, Math.sin(node.angle) * 14);
      ctx.lineTo(Math.cos(node.angle) * (b.radius + 10), Math.sin(node.angle) * (b.radius + 10));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else {
    // Guardiana Voltáica K-9: 3 condensadores orbitales cian tipo turbina
    for (let c = 0; c < 3; c++) {
      const ca = (Math.PI * 2 * c) / 3;
      const cx = Math.cos(ca) * (b.radius * 0.76);
      const cy = Math.sin(ca) * (b.radius * 0.76);
      ctx.fillStyle = FRACTURE_PALETTE.cyanDeep;
      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Rejillas de ventilación simétricas en flancos
  ctx.fillStyle = isVoltaic ? FRACTURE_PALETTE.cyanDeep : FRACTURE_PALETTE.rust;
  ctx.globalAlpha = 0.55;
  for (const va of [Math.PI * 0.5, -Math.PI * 0.5]) {
    ctx.save();
    ctx.rotate(va);
    ctx.fillRect(-10, b.radius * 0.52, 20, 4);
    ctx.fillRect(-7, b.radius * 0.62, 14, 3);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
