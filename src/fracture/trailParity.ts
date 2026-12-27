import type { TrailComponent } from '@arcadekernel/core';

export interface TrailRibbonVertex {
  x: number;
  y: number;
}

export interface TrailRibbonGeometry {
  left: TrailRibbonVertex[];
  right: TrailRibbonVertex[];
  polygon: TrailRibbonVertex[];
  sampleCount: number;
}

/**
 * Geometría de cinta agnóstica de plataforma para estelas de derrape y turbo (ECE-004).
 * Produce el mismo contorno poligonal tanto para Canvas 2D como para un futuro
 * SkiaTrailDrawer en @arcadekernel/renderer-skia (sin depender de DOM ni Skia).
 */
export function buildTrailRibbonGeometry(
  trail: Pick<TrailComponent, 'points' | 'currentIndex' | 'count' | 'maxLength'>,
  baseWidth: number,
): TrailRibbonGeometry {
  const ordered: TrailRibbonVertex[] = [];
  const count = Math.min(trail.count, trail.points.length, trail.maxLength);
  if (count < 2 || trail.currentIndex < 0) {
    return { left: [], right: [], polygon: [], sampleCount: 0 };
  }

  for (let i = count - 1; i >= 0; i--) {
    const idx = (trail.currentIndex - i + trail.maxLength) % trail.maxLength;
    const pt = trail.points[idx];
    if (pt) ordered.push({ x: pt.x, y: pt.y });
  }

  const left: TrailRibbonVertex[] = [];
  const right: TrailRibbonVertex[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const prev = ordered[Math.max(0, i - 1)];
    const next = ordered[Math.min(ordered.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const t = ordered.length > 1 ? i / (ordered.length - 1) : 1;
    const halfWidth = baseWidth * 0.5 * (0.18 + t * 0.82);
    left.push({ x: ordered[i].x + nx * halfWidth, y: ordered[i].y + ny * halfWidth });
    right.push({ x: ordered[i].x - nx * halfWidth, y: ordered[i].y - ny * halfWidth });
  }

  return {
    left,
    right,
    polygon: [...left, ...right.slice().reverse()],
    sampleCount: ordered.length,
  };
}
