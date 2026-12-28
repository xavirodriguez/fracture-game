/**
 * Matemáticas de cámara agnósticas de plataforma.
 * Compartidas entre Canvas 2D, WebGL2 y un futuro renderizador Skia en React Native / Expo.
 */

export interface CameraLike {
  x: number;
  y: number;
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Escala adaptativa de cámara (compartida entre Canvas 2D, WebGL2 y Skia).
 * Ajusta el encuadre para teléfonos Android en horizontal, tablets y escritorio.
 */
export function computeAdaptiveViewScale(viewW: number, viewH: number): number {
  const minRatio = Math.min(viewW / 1080, viewH / 640);
  return Math.max(0.58, Math.min(1, minRatio));
}

export function screenToWorldPoint(
  camera: CameraLike,
  screenX: number,
  screenY: number,
  viewW: number,
  viewH: number,
): Point2D {
  const scale = computeAdaptiveViewScale(viewW, viewH);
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
  const scale = computeAdaptiveViewScale(viewW, viewH);
  return {
    x: (worldX - camera.x) * scale + viewW / 2,
    y: (worldY - camera.y) * scale + viewH / 2,
  };
}
