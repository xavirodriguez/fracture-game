import { getLiveryStyle, getReticleStyle, getTrailStyle } from './cosmetics';
import { drawBattleDamageOverlay, drawRivet } from './enemyRenderer';
import { getChassisSilhouettePoints, getWorldSunLocalVector } from './geometry';
import { FRACTURE_PALETTE, FRACTURE_UI_TOKENS } from './palette';
import type { FractureSimulation } from './simulation';
import type { ChassisId, CosmeticItem, LiveryId, ReticleCosmeticId, TrailCosmeticId, WeaponId } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export interface ShellCasingFX {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  vAngle: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PlayerVisualState {
  wheelTravel: number;
  visualSteer: number;
  pitchOffset: number;
  rollSkew: number;
  leftRecoil: number;
  rightRecoil: number;
  centerRecoil: number;
  barrelHeat: number;
  lastShotFinisher: boolean;
  prevSpeed: number;
  shellCasings: ShellCasingFX[];
}

export function createPlayerVisualState(): PlayerVisualState {
  return {
    wheelTravel: 0,
    visualSteer: 0,
    pitchOffset: 0,
    rollSkew: 0,
    leftRecoil: 0,
    rightRecoil: 0,
    centerRecoil: 0,
    barrelHeat: 0,
    lastShotFinisher: false,
    prevSpeed: 0,
    shellCasings: [],
  };
}

export function resetPlayerVisualState(state: PlayerVisualState, sim: FractureSimulation): void {
  state.wheelTravel = 0;
  state.visualSteer = 0;
  state.pitchOffset = 0;
  state.rollSkew = 0;
  state.leftRecoil = 0;
  state.rightRecoil = 0;
  state.centerRecoil = 0;
  state.barrelHeat = 0;
  state.lastShotFinisher = false;
  state.prevSpeed = Math.hypot(sim.player.vx, sim.player.vy);
  state.shellCasings = [];
}

/**
 * Registra retroceso, calor y casquillos puramente visuales al disparar.
 */
export function notifyPlayerFiredFX(
  state: PlayerVisualState,
  sim: FractureSimulation,
  weapon: WeaponId,
  nextRand: () => number,
): void {
  const p = sim.player;
  if (weapon === 'cannon') {
    const shots = sim.getCannonShotCount();
    const isFinisher = shots % 3 === 0;
    state.lastShotFinisher = isFinisher;
    if (isFinisher) {
      state.leftRecoil = 1;
      state.rightRecoil = 1;
    } else if (shots % 2 === 0) {
      state.rightRecoil = 1;
    } else {
      state.leftRecoil = 1;
    }
    state.barrelHeat = Math.min(1, state.barrelHeat + (isFinisher ? 0.28 : 0.14));
  } else {
    state.centerRecoil = 1;
    state.lastShotFinisher = false;
    state.barrelHeat = Math.min(1, state.barrelHeat + (weapon === 'scatter' ? 0.42 : weapon === 'mortar' ? 0.36 : 0.25));
  }

  // Expulsión de casquillos para cannon y scatter (desactivada en reducedMotion)
  if (!sim.reducedMotion && (weapon === 'cannon' || weapon === 'scatter')) {
    const count = weapon === 'scatter' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const ejectAng = p.turretAngle + Math.PI * 0.5 + (nextRand() - 0.5) * 0.45;
      const spd = 65 + nextRand() * 55;
      state.shellCasings.push({
        x: p.x + Math.cos(p.turretAngle) * 6,
        y: p.y + Math.sin(p.turretAngle) * 6,
        z: 10,
        vx: p.vx * 0.25 + Math.cos(ejectAng) * spd,
        vy: p.vy * 0.25 + Math.sin(ejectAng) * spd,
        vz: 85 + nextRand() * 55,
        angle: nextRand() * Math.PI * 2,
        vAngle: (nextRand() - 0.5) * 18,
        life: 0.72,
        maxLife: 0.72,
        color: weapon === 'scatter' ? FRACTURE_PALETTE.rust : FRACTURE_PALETTE.scrap,
      });
    }
    if (state.shellCasings.length > 36) {
      state.shellCasings.splice(0, state.shellCasings.length - 36);
    }
  }
}

/**
 * Integra la física visual del vehículo y cañón (sin tocar simulación autoritativa).
 */
export function stepPlayerVisualState(
  state: PlayerVisualState,
  sim: FractureSimulation,
  dt: number,
): void {
  const p = sim.player;
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  const fwdSpeed = p.vx * fx + p.vy * fy;
  const speed = Math.hypot(p.vx, p.vy);

  state.wheelTravel += fwdSpeed * dt;

  // Dirección visual de ruedas delanteras suavizada
  const targetSteer = clamp(p.angularVel * 0.14, -0.4, 0.4);
  state.visualSteer += (targetSteer - state.visualSteer) * Math.min(1, dt * 14);

  // Cabeceo longitudinal por aceleración/frenado y balanceo lateral en derrape
  const accel = (speed - state.prevSpeed) / Math.max(0.008, dt);
  state.prevSpeed = speed;
  const targetPitch = sim.reducedMotion ? 0 : clamp(-accel * 0.0022, -2.2, 2.2);
  const targetRoll = sim.reducedMotion ? 0 : clamp(p.slipAngle * 0.11, -0.1, 0.1);
  state.pitchOffset += (targetPitch - state.pitchOffset) * Math.min(1, dt * 10);
  state.rollSkew += (targetRoll - state.rollSkew) * Math.min(1, dt * 10);

  // Decaimiento con resorte de retrocesos y calor
  const decay = Math.exp(-16 * dt);
  state.leftRecoil *= decay;
  state.rightRecoil *= decay;
  state.centerRecoil *= Math.exp(-11 * dt);
  state.barrelHeat = Math.max(0, state.barrelHeat - dt * 0.42);

  // Integrar casquillos con gravedad y rebote único
  const gravity = 380;
  for (let i = state.shellCasings.length - 1; i >= 0; i--) {
    const sc = state.shellCasings[i];
    sc.life -= dt;
    if (sc.life <= 0) {
      state.shellCasings.splice(i, 1);
      continue;
    }
    sc.x += sc.vx * dt;
    sc.y += sc.vy * dt;
    sc.vz -= gravity * dt;
    sc.z += sc.vz * dt;
    sc.angle += sc.vAngle * dt;
    sc.vx *= 0.94;
    sc.vy *= 0.94;
    if (sc.z <= 0) {
      sc.z = 0;
      if (Math.abs(sc.vz) > 40) {
        sc.vz = -sc.vz * 0.35;
        sc.vx *= 0.55;
        sc.vy *= 0.55;
      } else {
        sc.vz = 0;
        sc.vx = 0;
        sc.vy = 0;
        sc.vAngle = 0;
      }
    }
  }
}

export function drawPlayerShellCasings(ctx: CanvasRenderingContext2D, casings: readonly ShellCasingFX[]): void {
  if (casings.length === 0) return;
  ctx.save();
  for (const sc of casings) {
    const alpha = clamp(sc.life / Math.min(0.28, sc.maxLife), 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.translate(sc.x, sc.y - sc.z * 0.45);
    ctx.rotate(sc.angle);
    ctx.fillStyle = sc.color;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 0.8;
    ctx.fillRect(-2.4, -1.1, 4.8, 2.2);
    ctx.strokeRect(-2.4, -1.1, 4.8, 2.2);
    ctx.restore();
  }
  ctx.restore();
}

function traceChassisLocal(ctx: CanvasRenderingContext2D, chassisId: ChassisId, r: number): void {
  const pts = getChassisSilhouettePoints(chassisId, r);
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
}

function drawWorldHullGradient(
  ctx: CanvasRenderingContext2D,
  r: number,
  angle: number,
  topHex: string,
  midHex: string,
  bottomHex: string,
  hitFlash: number,
): CanvasGradient {
  const sun = getWorldSunLocalVector(angle);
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

function drawTurretAndWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  state: PlayerVisualState,
  cooldownRatio: number,
  driftBonusActive: boolean,
  muzzleFlash: number,
  scatterCycle: number,
  tick: number,
  reducedMotion: boolean,
): void {
  const recoilDist =
    weaponId === 'mortar'
      ? state.centerRecoil * 7.5
      : weaponId === 'rail'
        ? state.centerRecoil * 5.8
        : weaponId === 'scatter'
          ? state.centerRecoil * 5.5
          : weaponId === 'tesla'
            ? state.centerRecoil * 3.5
            : 0;

  ctx.save();
  ctx.translate(-recoilDist, 0);

  // Anillo base dentado oscuro bajo la torreta
  ctx.fillStyle = FRACTURE_PALETTE.treadBase;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 11.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arco diegético de recarga para armas con enfriamiento apreciable
  if (cooldownRatio > 0.02 && weaponId !== 'cannon') {
    ctx.strokeStyle = weaponId === 'rail' || weaponId === 'tesla' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, 13.4, -Math.PI * 0.5, -Math.PI * 0.5 + (1 - clamp(cooldownRatio, 0, 1)) * Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Cañones específicos por arma
  if (weaponId === 'rail') {
    const charge = 1 - clamp(cooldownRatio, 0, 1);
    const activeGlow = driftBonusActive || charge > 0.85;
    // Bloque trasero del generador
    ctx.fillStyle = FRACTURE_PALETTE.turretDark;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.6;
    ctx.fillRect(2, -7.2, 8, 14.4);
    ctx.strokeRect(2, -7.2, 8, 14.4);

    // Rieles divididos largos
    ctx.fillStyle = FRACTURE_PALETTE.turretDark;
    ctx.fillRect(6, -5.8, 24, 3.6);
    ctx.strokeRect(6, -5.8, 24, 3.6);
    ctx.fillRect(6, 2.2, 24, 3.6);
    ctx.strokeRect(6, 2.2, 24, 3.6);

    // 3 capacitores progresivos entre los rieles
    for (let c = 0; c < 3; c++) {
      const lit = charge >= (c + 1) / 3 - 0.05;
      ctx.fillStyle = lit ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyanDeep;
      ctx.fillRect(9 + c * 6.2, -1.8, 4.4, 3.6);
    }

    // Filo energético de rieles con bono de derrape
    if (activeGlow) {
      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = driftBonusActive ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(10, -2.3);
      ctx.lineTo(29, -2.3);
      ctx.moveTo(10, 2.3);
      ctx.lineTo(29, 2.3);
      ctx.stroke();
    }
  } else if (weaponId === 'mortar') {
    // Doble cilindro hidráulico lateral
    ctx.fillStyle = FRACTURE_PALETTE.trimSteel;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.2;
    ctx.fillRect(3, -8.8, 13, 3);
    ctx.strokeRect(3, -8.8, 13, 3);
    ctx.fillRect(3, 5.8, 13, 3);
    ctx.strokeRect(3, 5.8, 13, 3);

    // Tubo de gran calibre
    ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
    ctx.lineWidth = 1.8;
    ctx.fillRect(3, -7, 17, 14);
    ctx.strokeRect(3, -7, 17, 14);

    // Abrazadera de latón y boca oscura
    ctx.fillStyle = driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amber;
    ctx.fillRect(14, -7.2, 6.5, 14.4);
    ctx.strokeRect(14, -7.2, 6.5, 14.4);
    ctx.fillStyle = FRACTURE_PALETTE.inkDark;
    ctx.fillRect(19, -4.4, 2.2, 8.8);
  } else if (weaponId === 'scatter') {
    const isTightNext = scatterCycle % 2 === 0;
    // Cuerpo ancho ventilado
    ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.8;
    ctx.fillRect(4, -8, 16, 16);
    ctx.strokeRect(4, -8, 16, 16);

    // Ranuras de ventilación
    ctx.fillStyle = FRACTURE_PALETTE.inkDark;
    for (const vx of [7, 11]) {
      ctx.fillRect(vx, -5.5, 2.2, 11);
    }

    // Mordazas de choke que reflejan el patrón cerrado vs ancho
    const jawOffset = isTightNext ? 1.1 : 3.2;
    ctx.fillStyle = driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.rust;
    ctx.fillRect(16, -5.8 - jawOffset * 0.5, 6.8, 4.5);
    ctx.strokeRect(16, -5.8 - jawOffset * 0.5, 6.8, 4.5);
    ctx.fillRect(16, 1.3 + jawOffset * 0.5, 6.8, 4.5);
    ctx.strokeRect(16, 1.3 + jawOffset * 0.5, 6.8, 4.5);
  } else if (weaponId === 'tesla') {
    // Base con anillos de cobre/slate
    ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.6;
    ctx.fillRect(5, -5.5, 11, 11);
    ctx.strokeRect(5, -5.5, 11, 11);
    ctx.fillStyle = FRACTURE_PALETTE.amber;
    ctx.fillRect(8, -5.8, 2.4, 11.6);
    ctx.fillRect(12, -5.8, 2.4, 11.6);

    // Púas divergentes
    ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(15, -4);
    ctx.lineTo(25.5, -6.8);
    ctx.moveTo(15, 4);
    ctx.lineTo(25.5, 6.8);
    ctx.stroke();

    // Arco idle entre púas
    if (!reducedMotion) {
      const jitter = Math.sin(tick * 0.9) * 2.4;
      ctx.strokeStyle = FRACTURE_PALETTE.pureWhite;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(24.5, -6.2);
      ctx.lineTo(22.5 + jitter * 0.4, 0);
      ctx.lineTo(24.5, 6.2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const orbR = 3 + (1 - clamp(cooldownRatio, 0, 1)) * 1.2;
    ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
    ctx.beginPath();
    ctx.arc(22, 0, orbR, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cañón rotativo doble con retroceso independiente izq/der y calor residual
    const lRec = state.leftRecoil * 4.2;
    const rRec = state.rightRecoil * 4.2;
    const barrels = [
      { y: -5.2, rec: lRec },
      { y: 1.6, rec: rRec },
    ];
    for (const b of barrels) {
      ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 1.5;
      ctx.fillRect(5 - b.rec, b.y, 22, 3.6);
      ctx.strokeRect(5 - b.rec, b.y, 22, 3.6);

      // Calor residual en la boca
      if (state.barrelHeat > 0.08) {
        ctx.fillStyle = state.lastShotFinisher ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.rust;
        ctx.globalAlpha = state.barrelHeat * 0.85;
        ctx.fillRect(21 - b.rec, b.y + 0.4, 5.5, 2.8);
        ctx.globalAlpha = 1;
      }
    }
    // Abrazadera estabilizadora
    ctx.fillStyle = driftBonusActive || state.lastShotFinisher ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amber;
    ctx.fillRect(17.5, -5.6, 4, 11.2);
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(17.5, -5.6, 4, 11.2);
  }

  // Cúpula octogonal biselada de torreta
  const turretGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
  turretGrad.addColorStop(0, FRACTURE_PALETTE.hullSpec);
  turretGrad.addColorStop(0.55, FRACTURE_PALETTE.trimSteel);
  turretGrad.addColorStop(1, FRACTURE_PALETTE.turretDark);
  ctx.fillStyle = turretGrad;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
    const vx = Math.cos(a) * 10;
    const vy = Math.sin(a) * 10;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Escotilla y remaches de cúpula
  ctx.fillStyle = FRACTURE_PALETTE.turretDark;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();
  drawRivet(ctx, 4.5, -4.5, 1.1);
  drawRivet(ctx, 4.5, 4.5, 1.1);

  // Riel energético superior de bono de derrape
  if (driftBonusActive) {
    ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
    ctx.fillRect(3, -1.4, 7, 2.8);
  }

  // Fogonazos específicos por arma
  if (muzzleFlash > 0) {
    const flashX = weaponId === 'rail' ? 30 : weaponId === 'mortar' ? 22 : weaponId === 'scatter' ? 23 : 27;
    const flashR = weaponId === 'mortar' ? 22 : weaponId === 'scatter' ? 21 : weaponId === 'rail' ? 20 : 16;
    const isCyan = weaponId === 'rail' || weaponId === 'tesla' || state.lastShotFinisher;
    const mGrad = ctx.createRadialGradient(flashX, 0, 1, flashX, 0, flashR);
    mGrad.addColorStop(0, FRACTURE_PALETTE.pureWhite);
    mGrad.addColorStop(0.42, isCyan ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot);
    mGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(flashX, 0, flashR, 0, Math.PI * 2);
    ctx.fill();

    // Cono direccional en escopeta y rail
    if (weaponId === 'scatter' || weaponId === 'rail') {
      ctx.fillStyle = isCyan ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(flashX - 2, -2);
      ctx.lineTo(flashX + (weaponId === 'rail' ? 24 : 16), weaponId === 'scatter' ? -9 : -2);
      ctx.lineTo(flashX + (weaponId === 'rail' ? 24 : 16), weaponId === 'scatter' ? 9 : 2);
      ctx.lineTo(flashX - 2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

/**
 * Renderiza el vehículo completo del jugador en mundo.
 */
export function drawDetailedPlayer(
  ctx: CanvasRenderingContext2D,
  sim: FractureSimulation,
  state: PlayerVisualState,
  bounce: number,
  drawShadowFn: (x: number, y: number, r: number, elev: number, vx: number, vy: number, drifting: boolean) => void,
  liveryId?: LiveryId,
): void {
  const p = sim.player;
  const hpRatio = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
  const livery = getLiveryStyle(liveryId);
  const useCustomLivery = Boolean(liveryId && liveryId !== 'industrial');
  const hullColor =
    p.hitFlash > 0
      ? FRACTURE_PALETTE.amberHot
      : useCustomLivery
        ? livery.bodyMid
        : p.chassis.id === 'siege'
          ? FRACTURE_PALETTE.hullSiege
          : p.chassis.id === 'harpoon'
            ? FRACTURE_PALETTE.hullHarpoon
            : FRACTURE_PALETTE.hullInterceptor;

  drawShadowFn(p.x, p.y, p.radius * 1.08, 12, p.vx, p.vy, p.isDrifting);

  // Per-object motion blur en turbo o derrape veloz
  const playerSpeed = Math.hypot(p.vx, p.vy);
  if (!sim.reducedMotion && (p.isTurbo || (p.isDrifting && playerSpeed > 235)) && playerSpeed > 180) {
    const blurColor = p.isTurbo ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
    for (const ghost of [
      { scale: 0.042, alpha: 0.14 },
      { scale: 0.021, alpha: 0.24 },
    ]) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha;
      ctx.translate(p.x - p.vx * ghost.scale, p.y - p.vy * ghost.scale);
      ctx.rotate(p.angle);
      ctx.fillStyle = blurColor;
      traceChassisLocal(ctx, p.chassis.id, p.radius);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(p.x, p.y);

  // Chasis principal con cabeceo y balanceo sutil
  ctx.save();
  ctx.rotate(p.angle + state.rollSkew);
  ctx.translate(state.pitchOffset, 0);

  const treadPhase = sim.reducedMotion ? 0 : ((state.wheelTravel % 6) + 6) % 6;
  const drawWheelWithTread = (x: number, y: number, w: number, h: number, steer = 0) => {
    ctx.save();
    if (steer !== 0) {
      ctx.translate(x + w * 0.5, y + h * 0.5);
      ctx.rotate(steer);
      ctx.translate(-(x + w * 0.5), -(y + h * 0.5));
    }
    ctx.fillStyle = FRACTURE_PALETTE.treadBase;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = FRACTURE_PALETTE.treadLink;
    for (let tx = x + treadPhase; tx < x + w - 1; tx += 6) {
      ctx.fillRect(tx, y + 1, 2.2, Math.max(2, h - 2));
    }
    ctx.restore();
  };

  const wx = p.radius * 0.62;
  const wy = p.radius * 0.78;
  const frontSteer = sim.reducedMotion ? 0 : state.visualSteer;
  if (p.chassis.id === 'siege') {
    drawWheelWithTread(-p.radius * 0.96, -p.radius * 1.04, p.radius * 1.9, 8.5);
    drawWheelWithTread(-p.radius * 0.96, p.radius * 1.04 - 8.5, p.radius * 1.9, 8.5);
  } else if (p.chassis.id === 'harpoon') {
    drawWheelWithTread(wx - 7, -wy - 4, 15, 6, frontSteer);
    drawWheelWithTread(wx - 7, wy - 2, 15, 6, frontSteer);
    drawWheelWithTread(-wx - 9, -wy - 4, 17, 7);
    drawWheelWithTread(-wx - 9, wy - 3, 17, 7);
  } else {
    drawWheelWithTread(wx - 7, -wy - 2, 13, 5, frontSteer);
    drawWheelWithTread(wx - 7, wy - 3, 13, 5, frontSteer);
    drawWheelWithTread(-wx - 8, -wy - 3, 15, 6);
    drawWheelWithTread(-wx - 8, wy - 3, 15, 6);
  }

  // Casco con iluminación solar en espacio mundo
  ctx.fillStyle = drawWorldHullGradient(
    ctx,
    p.radius,
    p.angle,
    useCustomLivery ? livery.bodyTop : FRACTURE_PALETTE.hullHighlight,
    hullColor,
    useCustomLivery ? livery.bodyShadow : FRACTURE_PALETTE.hullShadow,
    p.hitFlash,
  );
  ctx.strokeStyle = useCustomLivery ? livery.trimStroke : FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 2.6;
  traceChassisLocal(ctx, p.chassis.id, p.radius);
  ctx.fill();
  ctx.stroke();

  // Highlight especular + Fresnel rim en dirección del sol mundial
  if (p.hitFlash <= 0) {
    const sun = getWorldSunLocalVector(p.angle);
    ctx.save();
    traceChassisLocal(ctx, p.chassis.id, p.radius);
    ctx.clip();

    const specGrad = ctx.createLinearGradient(-sun.x * p.radius, -sun.y * p.radius, sun.x * p.radius * 0.4, sun.y * p.radius * 0.4);
    specGrad.addColorStop(0, 'rgba(226, 232, 240, 0.26)');
    specGrad.addColorStop(0.5, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = specGrad;
    ctx.fillRect(-p.radius * 1.6, -p.radius * 1.2, p.radius * 3.2, p.radius * 2.4);

    // Fresnel rim siguiendo el contorno
    ctx.strokeStyle =
      p.isTurbo || sim.driftBonusActive
        ? FRACTURE_PALETTE.cyanCore
        : bounce > 0.15
          ? FRACTURE_PALETTE.amberHot
          : FRACTURE_PALETTE.hullSpec;
    ctx.globalAlpha =
      p.isTurbo || sim.driftBonusActive ? 0.92 : bounce > 0.15 ? 0.55 + bounce * 0.4 : 0.48;
    ctx.lineWidth = p.isTurbo ? 3.4 : 2.2;
    traceChassisLocal(ctx, p.chassis.id, p.radius);
    ctx.stroke();
    ctx.restore();
  }

  // Detalles mecánicos únicos por chasis
  if (p.hitFlash <= 0) {
    ctx.strokeStyle = FRACTURE_PALETTE.seamDark;
    ctx.lineWidth = 1.25;
    if (p.chassis.id === 'siege') {
      const ramHot = p.isTurbo || playerSpeed > 220;
      ctx.fillStyle = ramHot ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
      ctx.fillRect(p.radius * 0.96, -p.radius * 0.58, 4.5, p.radius * 1.16);
      ctx.beginPath();
      ctx.moveTo(p.radius * 0.45, -p.radius * 0.85);
      ctx.lineTo(p.radius * 0.45, p.radius * 0.85);
      ctx.moveTo(-p.radius * 0.52, -p.radius * 0.88);
      ctx.lineTo(-p.radius * 0.52, p.radius * 0.88);
      ctx.stroke();
      drawRivet(ctx, p.radius * 0.65, -p.radius * 0.66, 1.45);
      drawRivet(ctx, p.radius * 0.65, p.radius * 0.66, 1.45);
      drawRivet(ctx, -p.radius * 0.82, -p.radius * 0.68, 1.45);
      drawRivet(ctx, -p.radius * 0.82, p.radius * 0.68, 1.45);
    } else if (p.chassis.id === 'harpoon') {
      const turboFill = clamp(p.turbo / Math.max(1, p.turboMax), 0, 1);
      ctx.strokeStyle = FRACTURE_PALETTE.cyanDeep;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(p.radius * 0.86, -p.radius * 0.3);
      ctx.lineTo(p.radius * 1.38, -p.radius * 0.24);
      ctx.moveTo(p.radius * 0.86, p.radius * 0.3);
      ctx.lineTo(p.radius * 1.38, p.radius * 0.24);
      ctx.stroke();
      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.radius * 0.86, -p.radius * 0.3);
      ctx.lineTo(p.radius * (0.86 + 0.52 * turboFill), -p.radius * (0.3 - 0.06 * turboFill));
      ctx.moveTo(p.radius * 0.86, p.radius * 0.3);
      ctx.lineTo(p.radius * (0.86 + 0.52 * turboFill), p.radius * (0.3 - 0.06 * turboFill));
      ctx.stroke();
      ctx.strokeStyle = FRACTURE_PALETTE.seamDark;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-p.radius * 0.38, -p.radius * 0.72);
      ctx.lineTo(-p.radius * 0.38, p.radius * 0.72);
      ctx.stroke();
      drawRivet(ctx, p.radius * 0.58, -p.radius * 0.5, 1.35);
      drawRivet(ctx, p.radius * 0.58, p.radius * 0.5, 1.35);
      drawRivet(ctx, -p.radius * 0.72, -p.radius * 0.52, 1.35);
      drawRivet(ctx, -p.radius * 0.72, p.radius * 0.52, 1.35);
    } else {
      ctx.beginPath();
      ctx.moveTo(p.radius * 0.56, -p.radius * 0.34);
      ctx.lineTo(-p.radius * 0.58, -p.radius * 0.44);
      ctx.moveTo(p.radius * 0.56, p.radius * 0.34);
      ctx.lineTo(-p.radius * 0.58, p.radius * 0.44);
      ctx.stroke();
      drawRivet(ctx, p.radius * 0.08, -p.radius * 0.62, 1.3);
      drawRivet(ctx, p.radius * 0.08, p.radius * 0.62, 1.3);
      drawRivet(ctx, -p.radius * 0.66, -p.radius * 0.48, 1.3);
      drawRivet(ctx, -p.radius * 0.66, p.radius * 0.48, 1.3);
    }

    // Faros frontales gemelos y pilotos traseros de freno
    const fwdDot = p.vx * Math.cos(p.angle) + p.vy * Math.sin(p.angle);
    const braking = fwdDot < -15 || state.pitchOffset > 0.45;
    ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
    ctx.fillRect(p.radius * 0.96, -p.radius * 0.38, 2.8, 3);
    ctx.fillRect(p.radius * 0.96, p.radius * 0.38 - 3, 2.8, 3);
    ctx.fillStyle = braking ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.rust;
    ctx.globalAlpha = braking ? 0.95 : 0.45;
    ctx.fillRect(-p.radius * 1.06, -p.radius * 0.36, 2.5, 3.2);
    ctx.fillRect(-p.radius * 1.06, p.radius * 0.36 - 3.2, 2.5, 3.2);
    ctx.globalAlpha = 1;
  }

  // Franja de energía cian aliada
  ctx.fillStyle = p.isTurbo || sim.driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
  ctx.fillRect(-p.radius * 0.78, -3.5, p.radius * 1.5, 7);

  // Identidad visual de la antigua escuadra: marcas desgastadas + insignia de 4 plazas (1 vacía = Ilan)
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-p.radius * 0.52, -p.radius * 0.62);
  ctx.lineTo(-p.radius * 0.24, -p.radius * 0.38);
  ctx.moveTo(-p.radius * 0.42, p.radius * 0.62);
  ctx.lineTo(-p.radius * 0.16, p.radius * 0.38);
  ctx.stroke();
  if (typeof ctx.fillText === 'function') {
    ctx.fillStyle = 'rgba(244, 243, 239, 0.52)';
    ctx.font = 'bold 6.5px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('04', -p.radius * 0.42, -p.radius * 0.26);
  }
  // Insignia de 4 plazas: 3 presentes, 1 hueco vacío (Ilan)
  const pipX = p.radius * 0.22;
  const pipY = p.radius * 0.34;
  for (let i = 0; i < 4; i++) {
    const ox = pipX + (i % 2) * 4.6;
    const oy = pipY - 2.3 + Math.floor(i / 2) * 4.6;
    if (i === 3) {
      if (typeof ctx.strokeRect === 'function') {
        ctx.strokeStyle = 'rgba(244, 243, 239, 0.7)';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(ox - 1.5, oy - 1.5, 3, 3);
      }
    } else {
      ctx.fillStyle = 'rgba(244, 243, 239, 0.68)';
      ctx.fillRect(ox - 1.4, oy - 1.4, 2.8, 2.8);
    }
  }
  ctx.restore();

  // Daño de batalla progresivo compartido
  drawBattleDamageOverlay(ctx, p.radius * 0.92, hpRatio, sim.tickCount, 901, sim.reducedMotion);

  // Chorro dinámico de turbo
  if (p.isTurbo) {
    const turboRatio = Math.max(0.25, p.turbo / Math.max(1, p.turboMax));
    const flicker = sim.reducedMotion ? 0 : (sim.tickCount % 6) * (0.6 + turboRatio * 0.8);
    const jetLen = 14 + turboRatio * 20 + flicker;
    const glowRadius = 18 + turboRatio * 18;
    const jetGrad = ctx.createRadialGradient(-p.radius * 1.1, 0, 2, -p.radius * 1.35, 0, glowRadius);
    jetGrad.addColorStop(0, FRACTURE_PALETTE.cyanCore);
    jetGrad.addColorStop(0.5, `rgba(34, 211, 238, ${(0.45 + turboRatio * 0.35).toFixed(2)})`);
    jetGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = jetGrad;
    ctx.beginPath();
    ctx.arc(-p.radius * 1.28, 0, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
    ctx.beginPath();
    ctx.moveTo(-p.radius * 1.05, -5 - turboRatio * 3.5);
    ctx.lineTo(-p.radius * 1.05 - jetLen, 0);
    ctx.lineTo(-p.radius * 1.05, 5 + turboRatio * 3.5);
    ctx.closePath();
    ctx.fill();
  } else if (sim.reducedMotion && playerSpeed > 80) {
    ctx.fillStyle = FRACTURE_PALETTE.smokeLight;
    ctx.beginPath();
    ctx.arc(-p.radius * 1.22, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Torreta twin-stick independiente
  ctx.save();
  ctx.rotate(p.turretAngle);
  const cooldownRatio = p.weapon.cooldown > 0 ? p.fireCooldown / p.weapon.cooldown : 0;
  drawTurretAndWeapon(
    ctx,
    p.weapon.id,
    state,
    cooldownRatio,
    sim.driftBonusActive,
    p.muzzleFlash,
    sim.getScatterCycle(),
    sim.tickCount,
    sim.reducedMotion,
  );
  ctx.restore();

  // Escudo hexagonal de invulnerabilidad
  if (p.invulnTimer > 0) {
    const pulse = sim.reducedMotion ? 0.75 : 0.45 + 0.45 * Math.sin(sim.tickCount * 0.45);
    ctx.strokeStyle = FRACTURE_PALETTE.cyan;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const hx = Math.cos(a) * (p.radius + 9);
      const hy = Math.sin(a) * (p.radius + 9);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/**
 * Dibuja la vista previa de chasis + arma para el Garaje reutilizando el render real.
 */
export function drawVehiclePreview(
  ctx: CanvasRenderingContext2D,
  chassisId: ChassisId,
  weaponId: WeaponId,
  width: number,
  height: number,
  active: boolean,
  liveryId?: LiveryId,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = FRACTURE_UI_TOKENS.bg;
  ctx.fillRect(0, 0, width, height);

  // Rejilla técnica sutil
  ctx.strokeStyle = FRACTURE_UI_TOKENS.border;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(0, height * 0.5);
  ctx.lineTo(width, height * 0.5);
  ctx.moveTo(width * 0.5, 0);
  ctx.lineTo(width * 0.5, height);
  ctx.stroke();
  ctx.setLineDash([]);

  const r = chassisId === 'siege' ? 19 : chassisId === 'harpoon' ? 18 : 17;
  const livery = getLiveryStyle(liveryId);
  const useCustomLivery = Boolean(liveryId && liveryId !== 'industrial');
  const hullColor = useCustomLivery
    ? livery.bodyMid
    : chassisId === 'siege'
      ? FRACTURE_PALETTE.hullSiege
      : chassisId === 'harpoon'
        ? FRACTURE_PALETTE.hullHarpoon
        : FRACTURE_PALETTE.hullInterceptor;

  ctx.save();
  ctx.translate(width * 0.46, height * 0.5);

  // Ruedas / orugas
  ctx.fillStyle = FRACTURE_PALETTE.treadBase;
  ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
  ctx.lineWidth = 1;
  if (chassisId === 'siege') {
    ctx.fillRect(-r * 0.96, -r * 1.04, r * 1.9, 7.5);
    ctx.fillRect(-r * 0.96, r * 1.04 - 7.5, r * 1.9, 7.5);
  } else {
    const wx = r * 0.62;
    const wy = r * 0.78;
    ctx.fillRect(wx - 6, -wy - 2, 12, 4.5);
    ctx.fillRect(wx - 6, wy - 2.5, 12, 4.5);
    ctx.fillRect(-wx - 7, -wy - 3, 14, 5.5);
    ctx.fillRect(-wx - 7, wy - 2.5, 14, 5.5);
  }

  ctx.fillStyle = drawWorldHullGradient(
    ctx,
    r,
    0,
    useCustomLivery ? livery.bodyTop : FRACTURE_PALETTE.hullHighlight,
    hullColor,
    useCustomLivery ? livery.bodyShadow : FRACTURE_PALETTE.hullShadow,
    0,
  );
  ctx.strokeStyle = active ? (useCustomLivery ? livery.accent : FRACTURE_PALETTE.cyan) : FRACTURE_PALETTE.trimSteel;
  ctx.lineWidth = 1.6;
  traceChassisLocal(ctx, chassisId, r);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = useCustomLivery ? livery.accent : active ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
  ctx.fillRect(-r * 0.72, -2.5, r * 1.4, 5);

  const previewState = createPlayerVisualState();
  drawTurretAndWeapon(ctx, weaponId, previewState, 0, active, 0, 0, 0, true);
  ctx.restore();
}

/**
 * Dibuja la vista previa aislada de un cosmético (librea, estela o mira) en el Garaje.
 */
export function drawCosmeticPreview(
  ctx: CanvasRenderingContext2D,
  item: CosmeticItem,
  chassisId: ChassisId,
  weaponId: WeaponId,
  width: number,
  height: number,
): void {
  if (item.category === 'livery') {
    drawVehiclePreview(ctx, chassisId, weaponId, width, height, true, item.id as LiveryId);
    return;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = FRACTURE_UI_TOKENS.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = FRACTURE_UI_TOKENS.border;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(0, height * 0.5);
  ctx.lineTo(width, height * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  if (item.category === 'trail') {
    const trail = getTrailStyle(item.id as TrailCosmeticId);
    ctx.save();
    ctx.lineCap = 'round';
    // Skid streaks
    ctx.strokeStyle = trail.skidColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(12, height * 0.66);
    ctx.quadraticCurveTo(width * 0.45, height * 0.68, width * 0.78, height * 0.36);
    ctx.moveTo(12, height * 0.5);
    ctx.quadraticCurveTo(width * 0.42, height * 0.52, width * 0.76, height * 0.24);
    ctx.stroke();

    // Glowing turbo ribbon
    ctx.strokeStyle = trail.turboGlow;
    ctx.lineWidth = 7;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(10, height * 0.58);
    ctx.quadraticCurveTo(width * 0.44, height * 0.6, width * 0.84, height * 0.3);
    ctx.stroke();

    ctx.strokeStyle = trail.turboCore;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(14, height * 0.58);
    ctx.quadraticCurveTo(width * 0.44, height * 0.6, width * 0.84, height * 0.3);
    ctx.stroke();

    // Sparks
    ctx.fillStyle = trail.sparkColor;
    for (const [sx, sy] of [
      [width * 0.32, height * 0.44],
      [width * 0.56, height * 0.62],
      [width * 0.7, height * 0.28],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Reticle preview
  const ret = getReticleStyle(item.id as ReticleCosmeticId);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const r = Math.min(width, height) * 0.26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = ret.ringFill;
  ctx.strokeStyle = ret.color;
  ctx.lineWidth = 2;
  if (ret.shape === 'cyan_diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(r + 2, 0);
    ctx.lineTo(0, r + 2);
    ctx.lineTo(-r - 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = ret.color;
    ctx.fill();
  } else if (ret.shape === 'industrial_cross') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r - 6, 0); ctx.lineTo(-4, 0);
    ctx.moveTo(4, 0); ctx.lineTo(r + 6, 0);
    ctx.moveTo(0, -r - 6); ctx.lineTo(0, -4);
    ctx.moveTo(0, 4); ctx.lineTo(0, r + 6);
    ctx.stroke();
  } else if (ret.shape === 'mortar_ring') {
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r - 5, 0); ctx.lineTo(-r + 3, 0);
    ctx.moveTo(r - 3, 0); ctx.lineTo(r + 5, 0);
    ctx.moveTo(0, -r - 5); ctx.lineTo(0, -r + 3);
    ctx.moveTo(0, r - 3); ctx.lineTo(0, r + 5);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dibuja la vista previa aislada de un arma para la lista técnica del Garaje.
 */
export function drawWeaponPreview(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  width: number,
  height: number,
  active: boolean,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = FRACTURE_UI_TOKENS.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = active ? FRACTURE_UI_TOKENS.accent : FRACTURE_UI_TOKENS.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  ctx.save();
  ctx.translate(width * 0.34, height * 0.5);
  ctx.scale(1.05, 1.05);
  const previewState = createPlayerVisualState();
  drawTurretAndWeapon(ctx, weaponId, previewState, 0, active, 0, 0, 0, true);
  ctx.restore();
}
