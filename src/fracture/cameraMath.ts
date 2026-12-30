/**
 * Matemáticas de cámara agnósticas de plataforma.
 * Compartidas entre Canvas 2D, WebGL2 y un futuro renderizador Skia en React Native / Expo.
 */

export interface CameraLike {
  x: number;
  y: number;
  zoom?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export const CAMERA_ZOOM_MIN = 0.88;
export const CAMERA_ZOOM_MAX = 1.0;

/**
 * Escala adaptativa de cámara (compartida entre Canvas 2D, WebGL2 y Skia).
 * Ajusta el encuadre para teléfonos Android en horizontal, tablets y escritorio.
 */
export function computeAdaptiveViewScale(viewW: number, viewH: number): number {
  const minRatio = Math.min(viewW / 1080, viewH / 640);
  return Math.max(0.58, Math.min(1, minRatio));
}

/**
 * Calcula un zoom sutil en función de velocidad, derrape y turbo para anticipar curvas.
 * Con reducedMotion activo permanece estático en 1.0.
 */
export function computeTargetCameraZoom(
  speed: number,
  isDrifting: boolean,
  isTurbo: boolean,
  reducedMotion: boolean,
): number {
  if (reducedMotion) return 1.0;
  const speedNorm = Math.max(0, Math.min(1, (speed - 120) / 360));
  const zoomOut = speedNorm * 0.075 + (isTurbo ? 0.032 : 0) + (isDrifting ? 0.018 : 0);
  return Math.max(CAMERA_ZOOM_MIN, Math.min(CAMERA_ZOOM_MAX, 1.0 - zoomOut));
}

/** Escala efectiva combinando encuadre adaptativo de pantalla y zoom dinámico de cámara. */
export function computeEffectiveViewScale(
  viewW: number,
  viewH: number,
  cameraZoom = 1,
): number {
  const safeZoom = Math.max(CAMERA_ZOOM_MIN, Math.min(1.15, Number.isFinite(cameraZoom) ? cameraZoom : 1));
  return computeAdaptiveViewScale(viewW, viewH) * safeZoom;
}

export function screenToWorldPoint(
  camera: CameraLike,
  screenX: number,
  screenY: number,
  viewW: number,
  viewH: number,
): Point2D {
  const scale = computeEffectiveViewScale(viewW, viewH, camera.zoom ?? 1);
  return {
    x: (screenX - viewW / 2) / scale + camera.x,
    y: (screenY - viewH / 2) / scale + camera.y,
  };
}

export function worldToScreenPoint(
  camera: CameraLike,
  worldX: number,
  worldY: number,
  viewW: number,
  viewH: number,
): Point2D {
  const scale = computeEffectiveViewScale(viewW, viewH, camera.zoom ?? 1);
  return {
    x: (worldX - camera.x) * scale + viewW / 2,
    y: (worldY - camera.y) * scale + viewH / 2,
  };
}
