import {
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkPaint,
  type SkPicture,
  type SkPoint,
} from '@shopify/react-native-skia';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  FRACTURE_PALETTE,
  FRACTURE_UI_TOKENS,
  buildTrailRibbonGeometry,
  computeAdaptiveViewScale,
  getBiomeById,
  type FractureEnemy,
  type FractureInput,
  type FractureSimulation,
} from '../fractureCore';

const RAD_TO_DEG = 180 / Math.PI;
const GRID_STEP = 120;

function regularPolyPoints(sides: number, radius: number, phase = 0): SkPoint[] {
  const pts: SkPoint[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides + phase;
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return pts;
}

function rgbCss(rgb: [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/**
 * Renderizador GPU de FRACTURE sobre @shopify/react-native-skia (SDK 58 / Skia 2.14).
 * Reutiliza computeAdaptiveViewScale (cameraMath.ts) y buildTrailRibbonGeometry
 * (trailParity.ts) para mantener encuadre y geometría de estelas en paridad con Web.
 */
export class FractureSkiaRenderer {
  private readonly fill: SkPaint;
  private readonly stroke: SkPaint;

  constructor() {
    this.fill = Skia.Paint();
    this.fill.setStyle(PaintStyle.Fill);
    this.fill.setAntiAlias(true);

    this.stroke = Skia.Paint();
    this.stroke.setStyle(PaintStyle.Stroke);
    this.stroke.setStrokeCap(StrokeCap.Round);
    this.stroke.setStrokeJoin(StrokeJoin.Round);
    this.stroke.setAntiAlias(true);
  }

  private setFill(color: string, alpha = 1): SkPaint {
    this.fill.setColor(Skia.Color(color));
    this.fill.setAlphaf(Math.max(0, Math.min(1, alpha)));
    return this.fill;
  }

  private setStroke(color: string, width: number, alpha = 1): SkPaint {
    this.stroke.setColor(Skia.Color(color));
    this.stroke.setStrokeWidth(width);
    this.stroke.setAlphaf(Math.max(0, Math.min(1, alpha)));
    return this.stroke;
  }

  public recordFrame(
    sim: FractureSimulation,
    width: number,
    height: number,
    input: FractureInput,
  ): SkPicture {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, safeW, safeH));

    this.drawWorld(canvas, sim, safeW, safeH, input);

    return recorder.finishRecordingAsPicture();
  }

  private drawWorld(
    canvas: SkCanvas,
    sim: FractureSimulation,
    width: number,
    height: number,
    input: FractureInput,
  ): void {
    const biome = getBiomeById(sim.biomeId);
    const shakeAmt = sim.reducedMotion ? sim.camera.shake * 0.2 : sim.camera.shake;
    const shakeX = shakeAmt > 0.1 ? Math.sin(sim.tickCount * 1.9) * shakeAmt : 0;
    const shakeY = shakeAmt > 0.1 ? Math.cos(sim.tickCount * 2.3) * shakeAmt : 0;

    // Outer viewport backdrop
    canvas.drawRect(Skia.XYWHRect(0, 0, width, height), this.setFill(FRACTURE_PALETTE.chromeBg));

    const viewScale = computeAdaptiveViewScale(width, height);
    canvas.save();
    canvas.translate(width / 2, height / 2);
    canvas.scale(viewScale, viewScale);
    canvas.translate(-sim.camera.x + shakeX, -sim.camera.y + shakeY);

    // 1. Arena floor & tactical grid
    canvas.drawRect(
      Skia.XYWHRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT),
      this.setFill(rgbCss(biome.floorRgb)),
    );

    // Alternating subtle slab pattern
    const tilePaint = this.setFill(rgbCss(biome.wallRgb, 0.08));
    for (let x = 0; x < ARENA_WIDTH; x += GRID_STEP * 2) {
      for (let y = 0; y < ARENA_HEIGHT; y += GRID_STEP * 2) {
        canvas.drawRect(Skia.XYWHRect(x, y, GRID_STEP, GRID_STEP), tilePaint);
        canvas.drawRect(
          Skia.XYWHRect(x + GRID_STEP, y + GRID_STEP, GRID_STEP, GRID_STEP),
          tilePaint,
        );
      }
    }

    const gridPaint = this.setStroke(rgbCss(biome.wallRgb, 0.22), 1.5);
    for (let x = GRID_STEP; x < ARENA_WIDTH; x += GRID_STEP) {
      canvas.drawLine(x, 0, x, ARENA_HEIGHT, gridPaint);
    }
    for (let y = GRID_STEP; y < ARENA_HEIGHT; y += GRID_STEP) {
      canvas.drawLine(0, y, ARENA_WIDTH, y, gridPaint);
    }

    // Perimeter industrial border
    canvas.drawRect(
      Skia.XYWHRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT),
      this.setStroke(biome.wallBaseHex, 14),
    );
    canvas.drawRect(
      Skia.XYWHRect(7, 7, ARENA_WIDTH - 14, ARENA_HEIGHT - 14),
      this.setStroke(FRACTURE_PALETTE.amber, 2, 0.4),
    );

    // 2. Skid history
    for (const s of sim.skidHistory) {
      canvas.drawLine(
        s.x1,
        s.y1,
        s.x2,
        s.y2,
        this.setStroke('#1c1814', 4.2, Math.max(0, Math.min(0.55, s.alpha))),
      );
    }

    // 3. Shared trail ribbons (drift + turbo)
    this.drawTrailRibbonSkia(canvas, sim.driftTrailLeft, FRACTURE_PALETTE.amber, FRACTURE_PALETTE.amberHot, 4.5);
    this.drawTrailRibbonSkia(canvas, sim.driftTrailRight, FRACTURE_PALETTE.amber, FRACTURE_PALETTE.amberHot, 4.5);
    this.drawTrailRibbonSkia(canvas, sim.turboTrail, FRACTURE_PALETTE.cyan, FRACTURE_PALETTE.cyanCore, 10);

    // 4. Electric zones
    for (const z of sim.electricZones) {
      const ratio = Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
      canvas.drawCircle(z.x, z.y, z.radius, this.setFill(FRACTURE_PALETTE.cyan, 0.14 * ratio));
      canvas.drawCircle(z.x, z.y, z.radius, this.setStroke(FRACTURE_PALETTE.cyan, 2.2, 0.65 * ratio));
    }

    // 5. Pickups
    for (const item of sim.pickups) {
      canvas.drawCircle(item.x + 2, item.y + 4, 8, this.setFill('#000000', 0.28));
      const color =
        item.kind === 'repair'
          ? FRACTURE_PALETTE.repair
          : item.kind === 'turbo'
            ? FRACTURE_PALETTE.cyan
            : FRACTURE_PALETTE.scrap;
      canvas.drawCircle(item.x, item.y, 7.5, this.setFill(color));
      canvas.drawCircle(item.x, item.y, 3.2, this.setFill(FRACTURE_PALETTE.white, 0.8));
    }

    // 6. Mines
    for (const m of sim.mines) {
      const pulse = 0.5 + 0.5 * Math.sin(sim.tickCount * 0.25);
      if (m.triggered) {
        canvas.drawCircle(
          m.x,
          m.y,
          m.blastRadius,
          this.setFill(FRACTURE_PALETTE.danger, 0.14 + pulse * 0.12),
        );
        canvas.drawCircle(
          m.x,
          m.y,
          m.blastRadius,
          this.setStroke(FRACTURE_PALETTE.amber, 1.8, 0.65),
        );
      }
      canvas.drawCircle(m.x, m.y, m.radius, this.setFill('#23201e'));
      canvas.drawCircle(
        m.x,
        m.y,
        m.radius,
        this.setStroke(m.armTimer > 0 ? FRACTURE_PALETTE.trimSteel : FRACTURE_PALETTE.rust, 2),
      );
      canvas.drawCircle(
        m.x,
        m.y,
        m.triggered ? 5.5 : 3.5,
        this.setFill(m.triggered ? FRACTURE_PALETTE.danger : FRACTURE_PALETTE.amber),
      );
    }

    // 7. Barrels
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      canvas.drawCircle(b.x + 3, b.y + 6, b.radius, this.setFill('#000000', 0.34));
      canvas.drawCircle(
        b.x,
        b.y,
        b.radius,
        this.setFill(b.flashTimer > 0 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust),
      );
      canvas.drawCircle(b.x, b.y, b.radius, this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.drawCircle(b.x, b.y, b.radius * 0.45, this.setStroke(FRACTURE_PALETTE.amber, 2));
    }

    // 8. Obstacles (with directional shadow)
    for (const ob of sim.obstacles) {
      canvas.drawRect(
        Skia.XYWHRect(ob.x + 8, ob.y + 10, ob.w, ob.h),
        this.setFill('#000000', 0.34),
      );
      canvas.drawRect(
        Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
        this.setFill(biome.wallBaseHex),
      );
      canvas.drawRect(
        Skia.XYWHRect(ob.x + 3, ob.y + 3, Math.max(0, ob.w - 6), Math.max(0, ob.h - 10)),
        this.setFill(biome.wallTopHex),
      );
      canvas.drawRect(
        Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
        this.setStroke(FRACTURE_PALETTE.wallEdge, 2.2),
      );
      // Hazard accent stripe on top edge
      canvas.drawRect(
        Skia.XYWHRect(ob.x + 4, ob.y + ob.h - 6, Math.max(0, ob.w - 8), 3),
        this.setFill(FRACTURE_PALETTE.wallHazard, 0.55),
      );
    }

    // 9. Enemy telegraphs & stun window
    for (const e of sim.enemies) {
      if (e.state === 'stun') {
        canvas.drawCircle(e.x, e.y, e.radius + 9, this.setStroke('#3DDC97', 2.4, 0.85));
        continue;
      }
      if (e.state !== 'telegraph') continue;
      const t = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.telegraphDuration));
      if (e.role === 'rammer') {
        const endX = e.x + Math.cos(e.telegraphAngle) * 210;
        const endY = e.y + Math.sin(e.telegraphAngle) * 210;
        canvas.drawLine(
          e.x,
          e.y,
          endX,
          endY,
          this.setStroke(FRACTURE_PALETTE.amber, 2.5 + t * 2, 0.35 + t * 0.45),
        );
      } else if (e.role === 'drone') {
        const len = e.aiAttackKind === 'dive' ? 165 : 280;
        const endX = e.x + Math.cos(e.telegraphAngle) * len;
        const endY = e.y + Math.sin(e.telegraphAngle) * len;
        const col = e.aiAttackKind === 'dive' ? '#FF633D' : '#E8C15D';
        canvas.drawLine(e.x, e.y, endX, endY, this.setStroke(col, e.aiAttackKind === 'dive' ? 3 : 1.6, 0.55 + t * 0.4));
      } else if (e.role === 'turret') {
        const endX = e.x + Math.cos(e.telegraphAngle) * 420;
        const endY = e.y + Math.sin(e.telegraphAngle) * 420;
        canvas.drawLine(
          e.x,
          e.y,
          endX,
          endY,
          this.setStroke(e.lockOn ? '#FF633D' : FRACTURE_PALETTE.amber, e.lockOn ? 3.2 : 1.8 + t, 0.65 + t * 0.3),
        );
      } else if (e.role === 'artillery') {
        canvas.drawCircle(e.targetX, e.targetY, 54, this.setFill(FRACTURE_PALETTE.rust, 0.16 + t * 0.12));
        canvas.drawCircle(e.targetX, e.targetY, 54 * (1 - t * 0.4), this.setStroke(FRACTURE_PALETTE.amber, 2));
      } else {
        const col = e.role === 'shield' && e.aiAttackKind === 'lunge' ? '#FF633D' : FRACTURE_PALETTE.amber;
        canvas.drawCircle(e.x, e.y, e.radius + 8 + t * 10, this.setStroke(col, 2.0, 0.75));
      }
    }

    // 10. Blast rings
    for (const ring of sim.blastRings) {
      const ratio = Math.max(0, Math.min(1, ring.life / Math.max(0.01, ring.maxLife)));
      const r = ring.radius + (ring.maxRadius - ring.radius) * (1 - ratio);
      canvas.drawCircle(ring.x, ring.y, r, this.setStroke(ring.color, 3.5 * ratio + 1, ratio));
    }

    // 11. Enemies
    for (const e of sim.enemies) {
      this.drawEnemy(canvas, e);
    }

    // 12. Boss
    if (sim.boss) {
      this.drawBoss(canvas, sim);
    }

    // 13. Ghost replay vehicle
    if (sim.ghostState) {
      const g = sim.ghostState;
      canvas.save();
      canvas.translate(g.x, g.y);
      canvas.rotate(g.angle * RAD_TO_DEG, 0, 0);
      canvas.drawRRect(
        Skia.RRectXY(Skia.XYWHRect(-20, -13, 40, 26), 6, 6),
        this.setStroke(FRACTURE_PALETTE.cyan, 2, 0.55),
      );
      canvas.restore();
    }

    // 14. Player vehicle
    this.drawPlayer(canvas, sim);

    // 15. Projectiles
    for (const p of sim.projectiles) {
      if (!p.active) continue;
      const color =
        p.owner === 'enemy'
          ? FRACTURE_PALETTE.rust
          : p.weapon === 'rail' || p.weapon === 'tesla'
            ? FRACTURE_PALETTE.cyan
            : p.weapon === 'mortar'
              ? FRACTURE_PALETTE.amber
              : FRACTURE_PALETTE.amberHot;
      canvas.drawLine(p.prevX, p.prevY, p.x, p.y, this.setStroke(color, p.radius * 1.4, 0.6));
      canvas.drawCircle(p.x, p.y, p.radius, this.setFill(color));
      if (p.owner === 'player') {
        canvas.drawCircle(p.x, p.y, p.radius * 0.45, this.setFill(FRACTURE_PALETTE.white, 0.9));
      }
    }

    // 16. Lightning arcs
    for (const arc of sim.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = Math.max(0, Math.min(1, arc.life / Math.max(0.01, arc.maxLife)));
      const path = Skia.Path.Polygon(arc.points, false);
      canvas.drawPath(path, this.setStroke(FRACTURE_PALETTE.cyan, 4, alpha * 0.5));
      canvas.drawPath(path, this.setStroke(FRACTURE_PALETTE.cyanCore, 1.8, alpha));
    }

    // 17. Particles
    for (const pt of sim.particles) {
      if (!pt.active) continue;
      const alpha = Math.max(0, Math.min(1, pt.life / Math.max(0.01, pt.maxLife)));
      if (pt.shape === 'ring') {
        canvas.drawCircle(pt.x, pt.y, pt.size * (1.4 - alpha * 0.4), this.setStroke(pt.color, 2, alpha));
      } else {
        canvas.drawCircle(pt.x, pt.y, Math.max(1.2, pt.size * alpha), this.setFill(pt.color, alpha));
      }
    }

    // 18. Crosshair
    if (sim.phase === 'PLAYING') {
      const cx = input.aimWorldX;
      const cy = input.aimWorldY;
      const p = this.setStroke(FRACTURE_PALETTE.cyan, 1.8, 0.8);
      canvas.drawCircle(cx, cy, 11, p);
      canvas.drawLine(cx - 17, cy, cx - 7, cy, p);
      canvas.drawLine(cx + 7, cy, cx + 17, cy, p);
      canvas.drawLine(cx, cy - 17, cx, cy - 7, p);
      canvas.drawLine(cx, cy + 7, cx, cy + 17, p);
    }

    canvas.restore();

    // 19. Subtle biome atmosphere tint
    if (!sim.reducedMotion) {
      canvas.drawRect(
        Skia.XYWHRect(0, 0, width, height),
        this.setFill(rgbCss(biome.floorRgb), 0.04),
      );
    }

    // 20. Offscreen enemy indicators
    if (sim.phase === 'PLAYING') {
      this.drawOffscreenIndicators(canvas, sim, width, height, viewScale);
    }

    // 21. Minimap
    if (sim.phase === 'PLAYING' || sim.phase === 'REPLAY') {
      this.drawMinimap(canvas, sim, width, height);
    }
  }

  private drawTrailRibbonSkia(
    canvas: SkCanvas,
    trail: FractureSimulation['turboTrail'],
    color: string,
    innerColor: string,
    baseWidth: number,
  ): void {
    if (trail.count < 2) return;
    const geom = buildTrailRibbonGeometry(trail, baseWidth);
    if (geom.polygon.length < 3) return;
    const poly = Skia.Path.Polygon(geom.polygon, true);
    canvas.drawPath(poly, this.setFill(color, 0.52));

    const inner = buildTrailRibbonGeometry(trail, baseWidth * 0.45);
    if (inner.polygon.length >= 3) {
      canvas.drawPath(Skia.Path.Polygon(inner.polygon, true), this.setFill(innerColor, 0.72));
    }
  }

  private drawEnemy(canvas: SkCanvas, e: FractureEnemy): void {
    const bodyColor = e.hitFlash > 0 ? FRACTURE_PALETTE.white : FRACTURE_PALETTE.enemyBody;
    const accent = e.role === 'rammer' || e.role === 'artillery' ? FRACTURE_PALETTE.rust : FRACTURE_PALETTE.amber;

    canvas.drawCircle(e.x + 3, e.y + 6, e.radius, this.setFill('#000000', 0.32));

    canvas.save();
    canvas.translate(e.x, e.y);
    canvas.rotate(e.angle * RAD_TO_DEG, 0, 0);

    switch (e.role) {
      case 'drone': {
        const pts: SkPoint[] = [
          { x: e.radius, y: 0 },
          { x: -e.radius * 0.75, y: -e.radius * 0.7 },
          { x: -e.radius * 0.4, y: 0 },
          { x: -e.radius * 0.75, y: e.radius * 0.7 },
        ];
        const path = Skia.Path.Polygon(pts, true);
        canvas.drawPath(path, this.setFill(bodyColor));
        canvas.drawPath(path, this.setStroke(accent, 1.8));
        break;
      }
      case 'rammer': {
        const pts: SkPoint[] = [
          { x: e.radius * 1.15, y: 0 },
          { x: -e.radius * 0.85, y: -e.radius * 0.85 },
          { x: -e.radius * 0.65, y: e.radius * 0.85 },
        ];
        const path = Skia.Path.Polygon(pts, true);
        canvas.drawPath(path, this.setFill(bodyColor));
        canvas.drawPath(path, this.setStroke(FRACTURE_PALETTE.rust, 2.5));
        break;
      }
      case 'turret': {
        const hex = Skia.Path.Polygon(regularPolyPoints(6, e.radius), true);
        canvas.drawPath(hex, this.setFill(bodyColor));
        canvas.drawPath(hex, this.setStroke(accent, 2));
        canvas.drawRect(
          Skia.XYWHRect(0, -4, e.radius * 1.25, 8),
          this.setFill(accent),
        );
        break;
      }
      case 'artillery': {
        const oct = Skia.Path.Polygon(regularPolyPoints(8, e.radius), true);
        canvas.drawPath(oct, this.setFill(FRACTURE_PALETTE.enemyHeavy));
        canvas.drawPath(oct, this.setStroke(FRACTURE_PALETTE.rust, 2.2));
        canvas.drawCircle(0, 0, e.radius * 0.42, this.setFill(FRACTURE_PALETTE.amber));
        break;
      }
      case 'miner': {
        const sq = Skia.Path.Polygon(regularPolyPoints(4, e.radius * 1.05, Math.PI / 4), true);
        canvas.drawPath(sq, this.setFill(bodyColor));
        canvas.drawPath(sq, this.setStroke(FRACTURE_PALETTE.scrap, 2));
        canvas.drawCircle(0, 0, 5, this.setFill(FRACTURE_PALETTE.danger));
        break;
      }
      case 'shield': {
        const hex = Skia.Path.Polygon(regularPolyPoints(6, e.radius), true);
        canvas.drawPath(hex, this.setFill(bodyColor));
        canvas.drawPath(hex, this.setStroke(FRACTURE_PALETTE.cyan, 1.8));
        // Frontal shield arc indicator
        canvas.drawLine(
          e.radius * 0.8,
          -e.radius * 0.9,
          e.radius * 1.12,
          0,
          this.setStroke(FRACTURE_PALETTE.cyan, 4),
        );
        canvas.drawLine(
          e.radius * 1.12,
          0,
          e.radius * 0.8,
          e.radius * 0.9,
          this.setStroke(FRACTURE_PALETTE.cyan, 4),
        );
        break;
      }
    }

    canvas.restore();

    // Compact health bar when damaged
    if (e.hp < e.maxHp) {
      const bw = e.radius * 2;
      const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      canvas.drawRect(Skia.XYWHRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4), this.setFill(FRACTURE_UI_TOKENS.bg, 0.85));
      canvas.drawRect(Skia.XYWHRect(e.x - bw / 2, e.y - e.radius - 10, bw * ratio, 4), this.setFill(accent));
    }
  }

  private drawBoss(canvas: SkCanvas, sim: FractureSimulation): void {
    const b = sim.boss;
    if (!b) return;

    canvas.drawCircle(b.x + 6, b.y + 12, b.radius * 1.05, this.setFill('#000000', 0.42));

    // Laser telegraph / beam
    if (b.state === 'telegraph_laser' || b.state === 'laser') {
      const endX = b.x + Math.cos(b.laserAngle) * 1400;
      const endY = b.y + Math.sin(b.laserAngle) * 1400;
      if (b.state === 'telegraph_laser') {
        canvas.drawLine(b.x, b.y, endX, endY, this.setStroke(FRACTURE_PALETTE.amber, 4, 0.55));
      } else {
        canvas.drawLine(b.x, b.y, endX, endY, this.setStroke(FRACTURE_PALETTE.rust, 22, 0.45));
        canvas.drawLine(b.x, b.y, endX, endY, this.setStroke(FRACTURE_PALETTE.amberHot, 8, 0.95));
      }
    }

    // Main hull
    const sides = b.kind === 'slag_sovereign' ? 8 : b.kind === 'voltaic_guardian' ? 6 : 10;
    const hullColor = b.hitFlash > 0 ? FRACTURE_PALETTE.white : FRACTURE_PALETTE.enemyHeavy;
    const accent =
      b.kind === 'voltaic_guardian'
        ? FRACTURE_PALETTE.cyan
        : b.kind === 'slag_sovereign'
          ? FRACTURE_PALETTE.rust
          : FRACTURE_PALETTE.amber;

    canvas.save();
    canvas.translate(b.x, b.y);
    canvas.rotate(sim.tickCount * 0.45, 0, 0);
    const poly = Skia.Path.Polygon(regularPolyPoints(sides, b.radius), true);
    canvas.drawPath(poly, this.setFill(hullColor));
    canvas.drawPath(poly, this.setStroke(accent, 4));
    canvas.drawCircle(0, 0, b.radius * 0.45, this.setFill('#1c1917'));
    canvas.drawCircle(0, 0, b.radius * 0.25, this.setFill(accent));
    canvas.restore();

    // Weak nodes
    for (const node of b.weakNodes) {
      if (node.destroyed) continue;
      const nx = b.x + Math.cos(node.angle) * (b.radius + 10);
      const ny = b.y + Math.sin(node.angle) * (b.radius + 10);
      canvas.drawCircle(
        nx,
        ny,
        10,
        this.setFill(node.hitFlash > 0 ? FRACTURE_PALETTE.white : FRACTURE_PALETTE.cyan),
      );
      canvas.drawCircle(nx, ny, 10, this.setStroke(FRACTURE_PALETTE.inkDark, 2));
    }
  }

  private drawPlayer(canvas: SkCanvas, sim: FractureSimulation): void {
    const p = sim.player;
    const hullColor =
      p.chassis.id === 'siege'
        ? FRACTURE_PALETTE.hullSiege
        : p.chassis.id === 'harpoon'
          ? FRACTURE_PALETTE.hullHarpoon
          : FRACTURE_PALETTE.hullInterceptor;

    canvas.drawCircle(p.x + 3, p.y + 6, p.radius * 1.05, this.setFill('#000000', 0.36));

    // Chassis body
    canvas.save();
    canvas.translate(p.x, p.y);
    canvas.rotate(p.angle * RAD_TO_DEG, 0, 0);
    const halfL = p.radius * 1.15;
    const halfW = p.radius * 0.72;
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(-halfL, -halfW, halfL * 2, halfW * 2), 6, 6),
      this.setFill(p.hitFlash > 0 ? FRACTURE_PALETTE.white : hullColor),
    );
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(-halfL, -halfW, halfL * 2, halfW * 2), 6, 6),
      this.setStroke(p.isTurbo ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.trimSteel, 2.2),
    );
    // Front visor stripe
    canvas.drawRect(
      Skia.XYWHRect(halfL - 6, -halfW + 4, 4, (halfW - 4) * 2),
      this.setFill(FRACTURE_PALETTE.cyan),
    );
    canvas.restore();

    // Independent turret
    canvas.save();
    canvas.translate(p.x, p.y);
    canvas.rotate(p.turretAngle * RAD_TO_DEG, 0, 0);
    const barrelLen = p.weapon.id === 'rail' ? 28 : p.weapon.id === 'mortar' ? 20 : 23;
    const barrelW = p.weapon.id === 'mortar' ? 8 : 5.5;
    canvas.drawRect(
      Skia.XYWHRect(0, -barrelW / 2, barrelLen, barrelW),
      this.setFill(FRACTURE_PALETTE.trimSteel),
    );
    canvas.drawCircle(0, 0, p.radius * 0.48, this.setFill(FRACTURE_PALETTE.chromeBg));
    canvas.drawCircle(0, 0, p.radius * 0.48, this.setStroke(FRACTURE_PALETTE.cyan, 2));
    canvas.restore();
  }

  private drawOffscreenIndicators(
    canvas: SkCanvas,
    sim: FractureSimulation,
    width: number,
    height: number,
    viewScale: number,
  ): void {
    const pad = 28;
    const halfW = width / 2;
    const halfH = height / 2;
    for (const e of sim.enemies) {
      const sx = (e.x - sim.camera.x) * viewScale + halfW;
      const sy = (e.y - sim.camera.y) * viewScale + halfH;
      if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) continue;
      const angle = Math.atan2(sy - halfH, sx - halfW);
      const ix = Math.max(pad, Math.min(width - pad, halfW + Math.cos(angle) * (halfW - pad)));
      const iy = Math.max(pad, Math.min(height - pad, halfH + Math.sin(angle) * (halfH - pad)));
      canvas.drawCircle(ix, iy, 5, this.setFill(FRACTURE_PALETTE.amber, 0.85));
    }
  }

  private drawMinimap(
    canvas: SkCanvas,
    sim: FractureSimulation,
    width: number,
    _height: number,
  ): void {
    const mapW = 104;
    const mapH = (ARENA_HEIGHT / ARENA_WIDTH) * mapW;
    const x0 = width - mapW - 14;
    const y0 = 56;
    const sx = mapW / ARENA_WIDTH;
    const sy = mapH / ARENA_HEIGHT;

    canvas.drawRect(Skia.XYWHRect(x0, y0, mapW, mapH), this.setFill(FRACTURE_UI_TOKENS.bg, 0.82));
    canvas.drawRect(Skia.XYWHRect(x0, y0, mapW, mapH), this.setStroke(FRACTURE_UI_TOKENS.borderStrong, 1.2));

    for (const e of sim.enemies) {
      canvas.drawCircle(x0 + e.x * sx, y0 + e.y * sy, 1.8, this.setFill(FRACTURE_PALETTE.amber));
    }
    if (sim.boss) {
      canvas.drawCircle(
        x0 + sim.boss.x * sx,
        y0 + sim.boss.y * sy,
        3.5,
        this.setFill(sim.boss.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyanCore : FRACTURE_UI_TOKENS.error),
      );
    }
    canvas.drawCircle(
      x0 + sim.player.x * sx,
      y0 + sim.player.y * sy,
      2.6,
      this.setFill(FRACTURE_PALETTE.cyanCore),
    );
  }
}
