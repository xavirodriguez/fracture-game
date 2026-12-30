import type { FractureInput } from './types';

/**
 * Estado y fusión determinista de entradas (teclado/ratón + sticks táctiles + gamepad).
 * Sin dependencias de DOM ni React: reutilizable en React Native Gesture Handler / Responder.
 */

export interface TouchControlState {
  activeMove: boolean;
  activeAim: boolean;
  throttle: number;
  steer: number;
  aimDx: number;
  aimDy: number;
  fire: boolean;
  drift: boolean;
  turbo: boolean;
}

export interface KeyboardControlState {
  throttle: number;
  steer: number;
  drift: boolean;
  turbo: boolean;
}

export interface PointerAimState {
  worldX: number;
  worldY: number;
  down: boolean;
}

export interface ClampedStickVector {
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  magnitude: number;
}

export const DEFAULT_STICK_DEADZONE = 0.25;
export const DEFAULT_AIM_DEADZONE = 0.08;
export const DEFAULT_AIM_FIRE_THRESHOLD = 0.22;
export const DEFAULT_AIM_WORLD_PROJECTION = 260;

export function createEmptyInput(aimWorldX = 960, aimWorldY = 540): FractureInput {
  return {
    throttle: 0,
    steer: 0,
    drift: false,
    turbo: false,
    fire: false,
    aimWorldX,
    aimWorldY,
  };
}

export function createEmptyTouchState(): TouchControlState {
  return {
    activeMove: false,
    activeAim: false,
    throttle: 0,
    steer: 0,
    aimDx: 0,
    aimDy: 0,
    fire: false,
    drift: false,
    turbo: false,
  };
}

export function resetTouchState(state: TouchControlState): void {
  state.activeMove = false;
  state.activeAim = false;
  state.throttle = 0;
  state.steer = 0;
  state.aimDx = 0;
  state.aimDy = 0;
  state.fire = false;
  state.drift = false;
  state.turbo = false;
}

/** Recorta un desplazamiento táctil al radio del stick y lo normaliza en [-1..1]. */
export function clampStickVector(dx: number, dy: number, maxLen: number): ClampedStickVector {
  const len = Math.hypot(dx, dy);
  if (len <= 0.0001 || maxLen <= 0.0001) {
    return { dx: 0, dy: 0, nx: 0, ny: 0, magnitude: 0 };
  }
  const clampedLen = Math.min(len, maxLen);
  const scale = clampedLen / len;
  const cdx = dx * scale;
  const cdy = dy * scale;
  const nx = cdx / maxLen;
  const ny = cdy / maxLen;
  return { dx: cdx, dy: cdy, nx, ny, magnitude: Math.hypot(nx, ny) };
}

/**
 * Ajusta la sensibilidad de dirección táctil y opcionalmente aplica una
 * asistencia suave de contra-dirección ANTES de la cuantización del replay,
 * garantizando que FractureSimulation permanezca 100% determinista.
 */
export function applyPreQuantizationSteerErgonomics(
  rawSteer: number,
  options?: {
    steerSensitivity?: number;
    moveDeadzone?: number;
    countersteerAssist?: boolean;
    isDrifting?: boolean;
    slipAngle?: number;
  },
): number {
  const sensitivity = Math.max(0.7, Math.min(1.4, options?.steerSensitivity ?? 1.0));
  const deadzone = options?.moveDeadzone ?? DEFAULT_STICK_DEADZONE;
  const scaled = rawSteer * sensitivity;
  if (Math.abs(scaled) > deadzone) {
    return Math.sign(scaled);
  }
  if (
    options?.countersteerAssist &&
    options.isDrifting &&
    Math.abs(options.slipAngle ?? 0) > 0.42
  ) {
    return Math.sign(options.slipAngle ?? 0);
  }
  return 0;
}

/**
 * Fusiona entradas de teclado/ratón y controles táctiles en un FractureInput
 * cuantizado (enteros en ejes discretos y aim redondeado) para garantizar
 * determinismo idéntico en replays v7 entre Web y Android.
 */
export function fuseControlInput(
  out: FractureInput,
  params: {
    keyboard?: KeyboardControlState;
    touch: TouchControlState;
    pointerAim?: PointerAimState;
    playerX: number;
    playerY: number;
    moveDeadzone?: number;
    aimDeadzone?: number;
    aimProjection?: number;
    steerSensitivity?: number;
    countersteerAssist?: boolean;
    isDrifting?: boolean;
    slipAngle?: number;
  },
): FractureInput {
  const moveDeadzone = params.moveDeadzone ?? DEFAULT_STICK_DEADZONE;
  const aimDeadzone = params.aimDeadzone ?? DEFAULT_AIM_DEADZONE;
  const aimProjection = params.aimProjection ?? DEFAULT_AIM_WORLD_PROJECTION;
  const kb = params.keyboard;
  const touch = params.touch;

  const throttle = touch.activeMove
    ? (Math.abs(touch.throttle) > moveDeadzone ? Math.sign(touch.throttle) : 0)
    : (kb?.throttle ?? 0);
  const steer = touch.activeMove
    ? applyPreQuantizationSteerErgonomics(touch.steer, {
        steerSensitivity: params.steerSensitivity,
        moveDeadzone,
        countersteerAssist: params.countersteerAssist,
        isDrifting: params.isDrifting,
        slipAngle: params.slipAngle,
      })
    : (kb?.steer ?? 0);

  let aimWorldX = params.pointerAim?.worldX ?? params.playerX + aimProjection;
  let aimWorldY = params.pointerAim?.worldY ?? params.playerY;
  if (touch.activeAim && Math.hypot(touch.aimDx, touch.aimDy) > aimDeadzone) {
    aimWorldX = params.playerX + touch.aimDx * aimProjection;
    aimWorldY = params.playerY + touch.aimDy * aimProjection;
  }

  out.throttle = throttle;
  out.steer = steer;
  out.drift = Boolean(kb?.drift) || touch.drift;
  out.turbo = Boolean(kb?.turbo) || touch.turbo;
  out.fire = touch.activeAim ? touch.fire : Boolean(params.pointerAim?.down);
  out.aimWorldX = Math.round(aimWorldX);
  out.aimWorldY = Math.round(aimWorldY);
  return out;
}
