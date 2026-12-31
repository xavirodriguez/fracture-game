import {
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkPaint,
  type SkPicture,
  type SkPoint,
} from '@shopify/react-native-skia';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DEFAULT_EQUIPPED_COSMETICS,
  DEFAULT_SHIELD_ARC,
  FRACTURE_PALETTE,
  FRACTURE_UI_TOKENS,
  SUN_DIR_X,
  SUN_DIR_Y,
  buildTrailRibbonGeometry,
  computeEffectiveViewScale,
  createVoronoiCrater,
  createVoronoiShards,
  generateSurfaceZones,
  getBiomeById,
  getBossSides,
  getChassisSilhouettePoints,
  getEnemySilhouettePoints,
  getLiveryStyle,
  getRegularPolygonPoints,
  getShieldHalfArc,
  getSlagSecondLaserOffset,
  getTrailStyle,
  getTurretTelegraphOffsets,
  hashSeedToUint32,
  raycastObstacles,
  sampleArcPoints,
  type BiomeConfig,
  type ChassisId,
  type EnemyRole,
  type EquippedCosmetics,
  type FractureBossState,
  type FractureEnemy,
  type FractureEventPayload,
  type FractureInput,
  type FractureSimulation,
  type VoronoiCrater,
  type VoronoiShard,
  type WeaponId,
} from '../fractureCore';

const RAD_TO_DEG = 180 / Math.PI;
const GRID_STEP = 120;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function rgbCss(rgb: [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

interface ExhaustParticleFX {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'smoke' | 'spark' | 'turbo';
}

interface DustParticleFX {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface ShieldDeflectWaveFX {
  enemyId: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface BakedPuddle {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  kind: 'oil' | 'coolant' | 'slag' | 'brine';
  points: SkPoint[];
}

/**
 * Renderizador GPU de alta fidelidad de FRACTURE sobre @shopify/react-native-skia (SDK 58 / Skia 2.14).
 * Mantiene paridad visual y geométrica con el renderer Canvas 2D web reutilizando:
 *  - FRACTURE_PALETTE / FRACTURE_UI_TOKENS
 *  - geometry.ts (siluetas exactas de chasis, enemigos, arcos, polígonos y vector solar)
 *  - computeAdaptiveViewScale, buildTrailRibbonGeometry y voronoi.ts
 */
export class FractureSkiaRenderer {
  private readonly fill: SkPaint;
  private readonly stroke: SkPaint;
  private equippedCosmetics: EquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };

  public setEquippedCosmetics(next: EquippedCosmetics): void {
    this.equippedCosmetics = { ...next };
  }

  // Caché GPU del terreno estático (piso, grietas, charcos, AO de búnkeres y bordes)
  private arenaPicture: SkPicture | null = null;
  private arenaSignature = '';
  private cachedPuddles: BakedPuddle[] = [];

  // Estado visual local (no afecta simulación ni hashes de replay)
  private craters: VoronoiCrater[] = [];
  private shards: VoronoiShard[] = [];
  private prevDestroyedBarrels = new Set<number>();
  private prevEnemies = new Map<number, { x: number; y: number; radius: number; role: EnemyRole }>();
  private rammerTrails = new Map<number, SkPoint[]>();
  private playerExhaustFX: ExhaustParticleFX[] = [];
  private minerDustFX: DustParticleFX[] = [];
  private shieldDeflectFX: ShieldDeflectWaveFX[] = [];
  private pendingDeflectEvents: Array<{ x: number; y: number }> = [];
  private pendingMineEvents: Array<{ x: number; y: number }> = [];
  private prevBrokenBossNodes = new Set<number>();
  private lastBossPhase = 0;
  private lastBossPos = { x: 0, y: 0, radius: 44 };
  private wheelTravel = 0;
  private prevPlayerSpeed = 0;
  private lastSeenTick = -1;
  private lastSeenSector = -1;
  private lastSeenSeed = '';
  private visualRng = 0x51a7beef;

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

  private nextVisRand(): number {
    this.visualRng = (Math.imul(this.visualRng, 1664525) + 1013904223) >>> 0;
    return this.visualRng / 0x100000000;
  }

  private setFill(color: string, alpha = 1): SkPaint {
    this.fill.setShader(null);
    this.fill.setPathEffect(null);
    this.fill.setColor(Skia.Color(color));
    this.fill.setAlphaf(clamp(alpha, 0, 1));
    return this.fill;
  }

  private setStroke(color: string, width: number, alpha = 1): SkPaint {
    this.stroke.setShader(null);
    this.stroke.setPathEffect(null);
    this.stroke.setColor(Skia.Color(color));
    this.stroke.setStrokeWidth(width);
    this.stroke.setAlphaf(clamp(alpha, 0, 1));
    return this.stroke;
  }

  private setLinearFill(
    start: SkPoint,
    end: SkPoint,
    colors: string[],
    positions: number[] | null = null,
    alpha = 1,
  ): SkPaint {
    const shader = Skia.Shader.MakeLinearGradient(
      start,
      end,
      colors.map((c) => Skia.Color(c)),
      positions,
      TileMode.Clamp,
    );
    this.fill.setPathEffect(null);
    this.fill.setShader(shader);
    this.fill.setAlphaf(clamp(alpha, 0, 1));
    return this.fill;
  }

  private setRadialFill(
    center: SkPoint,
    radius: number,
    colors: string[],
    positions: number[] | null = null,
    alpha = 1,
  ): SkPaint {
    const shader = Skia.Shader.MakeRadialGradient(
      center,
      Math.max(0.5, radius),
      colors.map((c) => Skia.Color(c)),
      positions,
      TileMode.Clamp,
    );
    this.fill.setPathEffect(null);
    this.fill.setShader(shader);
    this.fill.setAlphaf(clamp(alpha, 0, 1));
    return this.fill;
  }

  private setDashedStroke(
    color: string,
    width: number,
    intervals: number[],
    phase = 0,
    alpha = 1,
  ): SkPaint {
    this.stroke.setShader(null);
    this.stroke.setColor(Skia.Color(color));
    this.stroke.setStrokeWidth(width);
    this.stroke.setAlphaf(clamp(alpha, 0, 1));
    this.stroke.setPathEffect(Skia.PathEffect.MakeDash(intervals, phase));
    return this.stroke;
  }

  private drawArcStroke(
    canvas: SkCanvas,
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    color: string,
    width: number,
    alpha = 1,
    segments = 14,
  ): void {
    const pts = sampleArcPoints(cx, cy, radius, startAngle, endAngle, segments);
    canvas.drawPath(Skia.Path.Polygon(pts, false), this.setStroke(color, width, alpha));
  }

  private drawDashedCircle(
    canvas: SkCanvas,
    cx: number,
    cy: number,
    radius: number,
    color: string,
    width: number,
    intervals: number[],
    phase = 0,
    alpha = 1,
  ): void {
    canvas.drawCircle(cx, cy, radius, this.setDashedStroke(color, width, intervals, phase, alpha));
    this.stroke.setPathEffect(null);
  }

  /**
   * Recibe eventos puramente visuales de la simulación (sin afectar estado ni replay).
   * Sincroniza la onda de deflexión de escudo y chispas de minas con audio/háptica.
   */
  public notifyEvent(ev: FractureEventPayload): void {
    if (ev.type === 'shieldDeflect' && ev.x !== undefined && ev.y !== undefined) {
      this.pendingDeflectEvents.push({ x: ev.x, y: ev.y });
      if (this.pendingDeflectEvents.length > 8) this.pendingDeflectEvents.shift();
    } else if (ev.type === 'mineDeployed' && ev.x !== undefined && ev.y !== undefined) {
      this.pendingMineEvents.push({ x: ev.x, y: ev.y });
      if (this.pendingMineEvents.length > 8) this.pendingMineEvents.shift();
    }
  }

  private resetFX(sim: FractureSimulation): void {
    this.craters = [];
    this.shards = [];
    this.playerExhaustFX = [];
    this.minerDustFX = [];
    this.shieldDeflectFX = [];
    this.pendingDeflectEvents = [];
    this.pendingMineEvents = [];
    this.prevBrokenBossNodes.clear();
    this.rammerTrails.clear();
    this.wheelTravel = 0;
    this.prevPlayerSpeed = Math.hypot(sim.player.vx, sim.player.vy);
    this.prevDestroyedBarrels = new Set(sim.barrels.filter((b) => b.destroyed).map((b) => b.id));
    this.prevEnemies = new Map(
      sim.enemies.map((e) => [e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role }]),
    );
    this.lastBossPhase = sim.boss?.phase ?? 0;
    if (sim.boss) {
      this.lastBossPos = { x: sim.boss.x, y: sim.boss.y, radius: sim.boss.radius };
      sim.boss.weakNodes.forEach((n, idx) => {
        if (n.destroyed) this.prevBrokenBossNodes.add(idx);
      });
    }
    this.lastSeenTick = sim.tickCount;
    this.lastSeenSector = sim.sector;
    this.lastSeenSeed = sim.seedString;
  }

  private pushCrater(crater: VoronoiCrater): void {
    this.craters.push(crater);
    if (this.craters.length > 18) this.craters.shift();
  }

  private pushShards(next: VoronoiShard[]): void {
    this.shards.push(...next);
    if (this.shards.length > 96) this.shards.splice(0, this.shards.length - 96);
  }

  private ensureArenaCache(sim: FractureSimulation, biome: BiomeConfig): SkPicture {
    const sig = `${sim.seedString}:${sim.biomeId}:${sim.obstacles.length}:${sim.obstacles[0]?.x ?? 0}`;
    if (this.arenaPicture && this.arenaSignature === sig) {
      return this.arenaPicture;
    }
    this.arenaSignature = sig;
    let seed = hashSeedToUint32(sig) || 1;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT));

    // Base solarizada de hormigón del bioma
    canvas.drawRect(
      Skia.XYWHRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT),
      this.setFill(rgbCss(biome.floorRgb)),
    );

    // Losas alternas discretas y grietas deterministas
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

    // Parches de desgaste y polvo solarizado
    for (let i = 0; i < 28; i++) {
      const px = rand() * ARENA_WIDTH;
      const py = rand() * ARENA_HEIGHT;
      const pr = 46 + rand() * 85;
      canvas.drawCircle(
        px,
        py,
        pr,
        this.setRadialFill(
          { x: px, y: py },
          pr,
          [
            i % 2 === 0 ? FRACTURE_PALETTE.arenaDust : FRACTURE_PALETTE.arenaCrack,
            'rgba(0, 0, 0, 0)',
          ],
          [0, 1],
          i % 2 === 0 ? 0.14 : 0.12,
        ),
      );
    }

    // Rejilla táctica industrial
    const gridPaint = this.setStroke(rgbCss(biome.wallRgb, 0.24), 1.5);
    for (let x = GRID_STEP; x < ARENA_WIDTH; x += GRID_STEP) {
      canvas.drawLine(x, 0, x, ARENA_HEIGHT, gridPaint);
    }
    for (let y = GRID_STEP; y < ARENA_HEIGHT; y += GRID_STEP) {
      canvas.drawLine(0, y, ARENA_WIDTH, y, gridPaint);
    }

    // Grietas estructurales y líneas de fractura en el suelo
    const crackPaint = this.setStroke(FRACTURE_PALETTE.arenaCrack, 1.4, 0.52);
    for (let i = 0; i < 20; i++) {
      let cx = 80 + rand() * (ARENA_WIDTH - 160);
      let cy = 80 + rand() * (ARENA_HEIGHT - 160);
      const pts: SkPoint[] = [{ x: cx, y: cy }];
      const steps = 3 + Math.floor(rand() * 3);
      let ang = rand() * Math.PI * 2;
      for (let s = 0; s < steps; s++) {
        ang += (rand() - 0.5) * 1.1;
        const len = 18 + rand() * 34;
        cx += Math.cos(ang) * len;
        cy += Math.sin(ang) * len;
        pts.push({ x: cx, y: cy });
      }
      canvas.drawPath(Skia.Path.Polygon(pts, false), crackPaint);
    }

    // Superficies deterministas compartidas 1:1 con la física (charcos + arena/chatarra suelta)
    this.cachedPuddles = [];
    const surfaceZones =
      sim.surfaceZones.length > 0
        ? sim.surfaceZones
        : generateSurfaceZones(sim.seedString, ARENA_WIDTH, ARENA_HEIGHT, sim.obstacles, biome.id);
    for (const z of surfaceZones) {
      if (z.points.length < 3) continue;
      const points: SkPoint[] = z.points.map((pt) => ({ x: pt.x, y: pt.y }));
      canvas.save();
      canvas.translate(z.x, z.y);
      canvas.rotate(z.rotation * RAD_TO_DEG, 0, 0);
      const path = Skia.Path.Polygon(points, true);
      if (z.isPuddle) {
        const puddleKind = z.kind as BakedPuddle['kind'];
        this.cachedPuddles.push({ x: z.x, y: z.y, rx: z.rx, ry: z.ry, rotation: z.rotation, kind: puddleKind, points });
        const colTop = puddleKind === 'coolant' ? 'rgba(18, 52, 62, 0.85)' : biome.primaryPuddleColor[0];
        const colBot = puddleKind === 'coolant' ? 'rgba(12, 24, 30, 0.92)' : biome.primaryPuddleColor[2];
        canvas.drawPath(
          path,
          this.setLinearFill({ x: -z.rx, y: -z.ry }, { x: z.rx, y: z.ry }, [colTop, colBot]),
        );
        canvas.drawPath(
          path,
          this.setStroke(puddleKind === 'coolant' ? 'rgba(103, 232, 249, 0.34)' : biome.primaryPuddleRim, 1.6),
        );
      } else if (z.kind === 'sand') {
        canvas.drawPath(path, this.setFill('rgba(182, 162, 130, 0.34)'));
        canvas.drawPath(path, this.setStroke('rgba(214, 192, 152, 0.28)', 2));
      } else if (z.kind === 'scrap') {
        canvas.drawPath(path, this.setFill('rgba(58, 52, 46, 0.38)'));
        canvas.drawPath(path, this.setStroke('rgba(148, 136, 122, 0.3)', 1.8));
      }
      canvas.restore();
    }

    // Sombras direccionales + AO estático de los obstáculos
    for (const ob of sim.obstacles) {
      if (ob.kind === 'barricade') continue;
      const shPts: SkPoint[] = [
        { x: ob.x + SUN_DIR_X * 16, y: ob.y + SUN_DIR_Y * 16 },
        { x: ob.x + ob.w + SUN_DIR_X * 16, y: ob.y + SUN_DIR_Y * 16 },
        { x: ob.x + ob.w + SUN_DIR_X * 16, y: ob.y + ob.h + SUN_DIR_Y * 16 },
        { x: ob.x + SUN_DIR_X * 16, y: ob.y + ob.h + SUN_DIR_Y * 16 },
      ];
      canvas.drawPath(Skia.Path.Polygon(shPts, true), this.setFill('rgba(14, 12, 10, 0.34)'));
      canvas.drawRect(
        Skia.XYWHRect(ob.x - 6, ob.y - 6, ob.w + 12, ob.h + 12),
        this.setFill('rgba(14, 12, 10, 0.18)'),
      );
      // Cuerpo del búnker con bisel superior y remaches en esquinas
      canvas.drawRect(Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h), this.setFill(biome.wallBaseHex));
      canvas.drawRect(
        Skia.XYWHRect(ob.x + 3, ob.y + 3, Math.max(0, ob.w - 6), Math.max(0, ob.h - 10)),
        this.setFill(biome.wallTopHex),
      );
      // Borde Fresnel solar superior-izquierdo
      canvas.drawLine(
        ob.x + 2,
        ob.y + 2,
        ob.x + ob.w - 2,
        ob.y + 2,
        this.setStroke(FRACTURE_PALETTE.amberHot, 1.4, 0.28),
      );
      canvas.drawLine(
        ob.x + 2,
        ob.y + 2,
        ob.x + 2,
        ob.y + ob.h - 8,
        this.setStroke(FRACTURE_PALETTE.amberHot, 1.4, 0.22),
      );
      canvas.drawRect(
        Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
        this.setStroke(FRACTURE_PALETTE.wallEdge, 2.2),
      );
      canvas.drawRect(
        Skia.XYWHRect(ob.x + 4, ob.y + ob.h - 6, Math.max(0, ob.w - 8), 3),
        this.setFill(FRACTURE_PALETTE.wallHazard, 0.58),
      );
      if (ob.w > 32 && ob.h > 32) {
        this.drawRivet(canvas, ob.x + 8, ob.y + 8, 1.8);
        this.drawRivet(canvas, ob.x + ob.w - 8, ob.y + 8, 1.8);
        this.drawRivet(canvas, ob.x + 8, ob.y + ob.h - 12, 1.8);
        this.drawRivet(canvas, ob.x + ob.w - 8, ob.y + ob.h - 12, 1.8);
      }
    }

    // Borde perimetral industrial
    canvas.drawRect(
      Skia.XYWHRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT),
      this.setStroke(biome.wallBaseHex, 16),
    );
    canvas.drawRect(
      Skia.XYWHRect(8, 8, ARENA_WIDTH - 16, ARENA_HEIGHT - 16),
      this.setStroke(FRACTURE_PALETTE.amber, 2, 0.42),
    );

    const pic = recorder.finishRecordingAsPicture();
    this.arenaPicture = pic;
    return pic;
  }

  private syncAndStepFX(sim: FractureSimulation): void {
    if (
      this.lastSeenTick < 0 ||
      sim.tickCount < this.lastSeenTick ||
      sim.sector !== this.lastSeenSector ||
      sim.seedString !== this.lastSeenSeed
    ) {
      this.resetFX(sim);
      return;
    }

    const ticksElapsed = sim.tickCount - this.lastSeenTick;
    if (ticksElapsed === 0 && this.pendingDeflectEvents.length === 0 && this.pendingMineEvents.length === 0) {
      return;
    }
    const dt = Math.min(0.05, Math.max(1 / 120, ticksElapsed / 60));
    const canEmit = sim.phase === 'PLAYING' || sim.phase === 'REPLAY';
    const baseSeed = hashSeedToUint32(`${sim.seedString}:${sim.sector}`);

    // 1. Barriles detonados -> cráter Voronoi + metralla
    for (const b of sim.barrels) {
      if (b.destroyed && !this.prevDestroyedBarrels.has(b.id)) {
        this.prevDestroyedBarrels.add(b.id);
        if (canEmit) {
          const s = (baseSeed ^ Math.imul(b.id + 17, 2654435761)) >>> 0;
          this.pushCrater(
            createVoronoiCrater(s, b.x, b.y, Math.min(72, b.blastRadius * 0.62), sim.tickCount),
          );
          this.pushShards(
            createVoronoiShards(
              s ^ 0x9e37,
              b.x,
              b.y,
              b.radius * 1.15,
              7,
              FRACTURE_PALETTE.rust,
              FRACTURE_PALETTE.amberHot,
              1.15,
            ),
          );
        }
      }
    }

    // 2. Enemigos vivos/caídos + estela de embestidor + polvo de minero
    const liveIds = new Set<number>();
    for (const e of sim.enemies) {
      liveIds.add(e.id);
      this.prevEnemies.set(e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role });
      if (e.role === 'rammer' && e.state === 'attack') {
        let hist = this.rammerTrails.get(e.id);
        if (!hist) {
          hist = [];
          this.rammerTrails.set(e.id, hist);
        }
        hist.push({ x: e.x, y: e.y });
        if (hist.length > 12) hist.shift();
      } else {
        this.rammerTrails.delete(e.id);
      }

      if (
        !sim.reducedMotion &&
        canEmit &&
        e.role === 'miner' &&
        e.state === 'telegraph' &&
        this.nextVisRand() < 0.45
      ) {
        const rearAng = e.angle + Math.PI + (this.nextVisRand() - 0.5) * 1.1;
        const spd = 30 + this.nextVisRand() * 65;
        this.minerDustFX.push({
          x: e.x - Math.cos(e.angle) * (e.radius * 0.9),
          y: e.y - Math.sin(e.angle) * (e.radius * 0.9),
          vx: Math.cos(rearAng) * spd,
          vy: Math.sin(rearAng) * spd,
          life: 0.42,
          maxLife: 0.42,
          size: 3 + this.nextVisRand() * 3.5,
          color: this.nextVisRand() < 0.35 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.minerDust,
        });
      }
    }
    for (const id of [...this.rammerTrails.keys()]) {
      if (!liveIds.has(id)) this.rammerTrails.delete(id);
    }

    // Eventos shieldDeflect y mineDeployed
    while (this.pendingDeflectEvents.length > 0) {
      const ev = this.pendingDeflectEvents.shift()!;
      let bestShield: FractureEnemy | null = null;
      let bestDist = 110;
      for (const e of sim.enemies) {
        if (e.role !== 'shield') continue;
        const d = Math.hypot(e.x - ev.x, e.y - ev.y);
        if (d < bestDist) {
          bestDist = d;
          bestShield = e;
        }
      }
      if (bestShield) {
        const localAng = Math.atan2(ev.y - bestShield.y, ev.x - bestShield.x) - bestShield.angle;
        const maxLife = sim.reducedMotion ? 0.14 : 0.32;
        this.shieldDeflectFX.push({ enemyId: bestShield.id, angle: localAng, life: maxLife, maxLife });
      }
    }
    while (this.pendingMineEvents.length > 0) {
      const ev = this.pendingMineEvents.shift()!;
      if (!sim.reducedMotion) {
        for (let k = 0; k < 6; k++) {
          const ang = this.nextVisRand() * Math.PI * 2;
          const spd = 45 + this.nextVisRand() * 85;
          this.minerDustFX.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.48,
            maxLife: 0.48,
            size: 2.5 + this.nextVisRand() * 3,
            color: k < 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.minerDust,
          });
        }
      }
    }

    if (canEmit) {
      for (const [id, prev] of [...this.prevEnemies]) {
        if (!liveIds.has(id)) {
          this.prevEnemies.delete(id);
          const s = (baseSeed ^ Math.imul(id + 91, 2246822519)) >>> 0;
          const color =
            prev.role === 'turret'
              ? FRACTURE_PALETTE.enemyHeavy
              : prev.role === 'shield'
                ? FRACTURE_PALETTE.hullHighlight
                : prev.role === 'miner'
                  ? FRACTURE_PALETTE.enemyMinerTop
                  : prev.role === 'rammer'
                    ? FRACTURE_PALETTE.enemyRammerTop
                    : FRACTURE_PALETTE.enemyBody;
          const rim =
            prev.role === 'shield'
              ? FRACTURE_PALETTE.cyan
              : prev.role === 'rammer' || prev.role === 'miner'
                ? FRACTURE_PALETTE.amberHot
                : FRACTURE_PALETTE.amber;
          const count = prev.role === 'turret' || prev.role === 'artillery' ? 8 : prev.role === 'shield' ? 9 : prev.role === 'rammer' ? 7 : prev.role === 'miner' ? 6 : 4;
          const scale = prev.role === 'drone' ? 0.85 : prev.role === 'shield' ? 1.15 : 1.0;
          this.pushShards(createVoronoiShards(s, prev.x, prev.y, prev.radius * 1.1, count, color, rim, scale));
          if (prev.role === 'turret' || prev.role === 'artillery' || prev.role === 'shield') {
            this.pushCrater(createVoronoiCrater(s ^ 0x51a7, prev.x, prev.y, 42, sim.tickCount));
          }
        }
      }
    } else {
      for (const [id] of [...this.prevEnemies]) {
        if (!liveIds.has(id)) this.prevEnemies.delete(id);
      }
    }

    // 3. Fases, nodos rotos y derrota del jefe
    if (sim.boss) {
      if (canEmit && this.lastBossPhase > 0 && sim.boss.phase > this.lastBossPhase) {
        const s = (baseSeed ^ Math.imul(sim.boss.phase * 31 + sim.tickCount, 3266489917)) >>> 0;
        this.pushCrater(createVoronoiCrater(s, sim.boss.x, sim.boss.y, 88, sim.tickCount));
        this.pushShards(
          createVoronoiShards(
            s ^ 0x7f4a,
            sim.boss.x,
            sim.boss.y,
            sim.boss.radius,
            10,
            FRACTURE_PALETTE.bossPlateDredger,
            FRACTURE_PALETTE.amberHot,
            1.35,
          ),
        );
      }
      sim.boss.weakNodes.forEach((node, idx) => {
        if (node.destroyed && !this.prevBrokenBossNodes.has(idx)) {
          this.prevBrokenBossNodes.add(idx);
          if (canEmit) {
            const nx = sim.boss!.x + Math.cos(node.angle) * (sim.boss!.radius + 10);
            const ny = sim.boss!.y + Math.sin(node.angle) * (sim.boss!.radius + 10);
            const s = (baseSeed ^ Math.imul(idx + 53 + sim.tickCount, 2654435761)) >>> 0;
            this.pushShards(
              createVoronoiShards(s, nx, ny, 16, 6, FRACTURE_PALETTE.bossPlateSlag, FRACTURE_PALETTE.amberHot, 1.15),
            );
          }
        }
      });
      this.lastBossPhase = sim.boss.phase;
      this.lastBossPos = { x: sim.boss.x, y: sim.boss.y, radius: sim.boss.radius };
    } else if (this.lastBossPhase > 0) {
      if (canEmit) {
        const s = (baseSeed ^ Math.imul(sim.tickCount + 999, 668265263)) >>> 0;
        this.pushCrater(createVoronoiCrater(s, this.lastBossPos.x, this.lastBossPos.y, 96, sim.tickCount));
        this.pushShards(
          createVoronoiShards(
            s ^ 0xb055,
            this.lastBossPos.x,
            this.lastBossPos.y,
            this.lastBossPos.radius,
            12,
            FRACTURE_PALETTE.bossPlateDredger,
            FRACTURE_PALETTE.amberHot,
            1.45,
          ),
        );
      }
      this.prevBrokenBossNodes.clear();
      this.lastBossPhase = 0;
    }

    // 4. Rodadura, partículas de escape/daño del jugador y física balística visual
    if (sim.phase !== 'PAUSED' && sim.phase !== 'CHOICE') {
      const p = sim.player;
      const pSpeed = Math.hypot(p.vx, p.vy);
      const accel = (pSpeed - this.prevPlayerSpeed) / Math.max(0.008, dt);
      this.prevPlayerSpeed = pSpeed;

      if (!sim.reducedMotion) {
        const forwardDot = p.vx * Math.cos(p.angle) + p.vy * Math.sin(p.angle);
        this.wheelTravel += forwardDot * dt;
      }

      if (!sim.reducedMotion && canEmit) {
        const rearX = p.x - Math.cos(p.angle) * (p.radius * 1.08);
        const rearY = p.y - Math.sin(p.angle) * (p.radius * 1.08);
        const rearAng = p.angle + Math.PI;
        if (p.isTurbo) {
          for (let k = 0; k < 2; k++) {
            const a = rearAng + (this.nextVisRand() - 0.5) * 0.65;
            const spd = 95 + this.nextVisRand() * 115;
            this.playerExhaustFX.push({
              x: rearX + (this.nextVisRand() - 0.5) * 4,
              y: rearY + (this.nextVisRand() - 0.5) * 4,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              life: 0.24 + this.nextVisRand() * 0.14,
              maxLife: 0.38,
              size: 2.8 + this.nextVisRand() * 2.5,
              kind: 'turbo',
            });
          }
        } else if (pSpeed > 55 || accel > 120) {
          if (this.nextVisRand() < (accel > 160 ? 0.72 : 0.38)) {
            const a = rearAng + (this.nextVisRand() - 0.5) * 0.9;
            const spd = 25 + this.nextVisRand() * 55;
            const isSpark = accel > 240 && this.nextVisRand() < 0.38;
            this.playerExhaustFX.push({
              x: rearX,
              y: rearY,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              life: isSpark ? 0.2 : 0.44,
              maxLife: isSpark ? 0.2 : 0.44,
              size: isSpark ? 2.2 : 3.2 + this.nextVisRand() * 2.8,
              kind: isSpark ? 'spark' : 'smoke',
            });
          }
        }

        const hpRatio = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
        if (hpRatio < 0.55 && this.nextVisRand() < (hpRatio < 0.3 ? 0.65 : 0.3)) {
          const isSpark = hpRatio < 0.38 && this.nextVisRand() < 0.35;
          const a = this.nextVisRand() * Math.PI * 2;
          const spd = isSpark ? 75 + this.nextVisRand() * 90 : 12 + this.nextVisRand() * 24;
          this.playerExhaustFX.push({
            x: p.x + (this.nextVisRand() - 0.5) * p.radius * 0.7,
            y: p.y + (this.nextVisRand() - 0.5) * p.radius * 0.7,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - (isSpark ? 0 : 16),
            life: isSpark ? 0.22 : 0.55,
            maxLife: isSpark ? 0.22 : 0.55,
            size: isSpark ? 2.1 : 4 + this.nextVisRand() * 3.5,
            kind: isSpark ? 'spark' : 'smoke',
          });
        }
        if (this.playerExhaustFX.length > 90) {
          this.playerExhaustFX.splice(0, this.playerExhaustFX.length - 90);
        }
      }

      for (let i = this.playerExhaustFX.length - 1; i >= 0; i--) {
        const fx = this.playerExhaustFX[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.playerExhaustFX.splice(i, 1);
          continue;
        }
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= 0.94;
        fx.vy *= 0.94;
      }
      for (let i = this.minerDustFX.length - 1; i >= 0; i--) {
        const fx = this.minerDustFX[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.minerDustFX.splice(i, 1);
          continue;
        }
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= 0.92;
        fx.vy *= 0.92;
      }
      if (this.minerDustFX.length > 60) {
        this.minerDustFX.splice(0, this.minerDustFX.length - 60);
      }
      for (let i = this.shieldDeflectFX.length - 1; i >= 0; i--) {
        const w = this.shieldDeflectFX[i];
        w.life -= dt;
        if (w.life <= 0) this.shieldDeflectFX.splice(i, 1);
      }

      const gravity = 460;
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.life -= dt;
        if (sh.life <= 0) {
          this.shards.splice(i, 1);
          continue;
        }
        if (!sh.settled) {
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vz -= gravity * dt;
          sh.z += sh.vz * dt;
          sh.angle += sh.vAngle * dt;
          sh.vx *= 0.96;
          sh.vy *= 0.96;
          sh.vAngle *= 0.95;
          if (sh.z <= 0) {
            sh.z = 0;
            if (Math.abs(sh.vz) > 48) {
              sh.vz = -sh.vz * 0.34;
              sh.vx *= 0.58;
              sh.vy *= 0.58;
              sh.vAngle *= 0.52;
            } else {
              sh.vz = 0;
              sh.vx = 0;
              sh.vy = 0;
              sh.vAngle = 0;
              sh.settled = true;
            }
          }
        }
      }
    }

    this.lastSeenTick = sim.tickCount;
  }

  private getBlastLightBounce(sim: FractureSimulation, x: number, y: number): number {
    if (sim.reducedMotion || sim.blastRings.length === 0) return 0;
    let total = 0;
    for (const r of sim.blastRings) {
      const dist = Math.hypot(x - r.x, y - r.y);
      const reach = r.maxRadius * 2.2;
      if (dist < reach) {
        total += (1 - dist / reach) * Math.max(0, r.life / Math.max(0.01, r.maxLife));
      }
    }
    return clamp(total, 0, 1);
  }

  private drawRivet(canvas: SkCanvas, x: number, y: number, r = 1.4): void {
    canvas.drawCircle(x, y, r, this.setFill(FRACTURE_PALETTE.rivetShadow));
    canvas.drawCircle(x - r * 0.25, y - r * 0.25, r * 0.45, this.setFill(FRACTURE_PALETTE.rivetGlint));
  }

  private drawHazardStripes(
    canvas: SkCanvas,
    x: number,
    y: number,
    w: number,
    h: number,
    stripeColor: string,
    darkColor: string = FRACTURE_PALETTE.hazardDark,
    pitch = 4,
  ): void {
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), this.setFill(darkColor));
    const paint = this.setFill(stripeColor);
    for (let sx = x - h; sx < x + w + h; sx += pitch * 2) {
      const quad: SkPoint[] = [
        { x: sx, y: y + h },
        { x: sx + pitch, y: y + h },
        { x: sx + pitch + h * 0.75, y },
        { x: sx + h * 0.75, y },
      ];
      canvas.drawPath(Skia.Path.Polygon(quad, true), paint);
    }
    canvas.restore();
  }

  private drawBattleDamageOverlay(
    canvas: SkCanvas,
    r: number,
    hpRatio: number,
    tick: number,
    seedId: number,
    reducedMotion: boolean,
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

    const sx = Math.cos(phase) * r * 0.28;
    const sy = Math.sin(phase) * r * 0.28;
    canvas.drawCircle(
      0,
      0,
      r * 0.9,
      this.setRadialFill(
        { x: sx, y: sy },
        r * (critical ? 0.76 : 0.62),
        [FRACTURE_PALETTE.scorchCore, FRACTURE_PALETTE.scorchFade],
        [0, 1],
      ),
    );

    const cracks = critical ? 4 : heavy ? 3 : 2;
    const crackColor = critical
      ? FRACTURE_PALETTE.amberHot
      : heavy
        ? FRACTURE_PALETTE.amber
        : FRACTURE_PALETTE.rust;
    const crackPaint = this.setStroke(crackColor, critical ? 1.55 : 1.05, critical ? pulse : 0.62);
    for (let i = 0; i < cracks; i++) {
      const a = phase + i * 2.15;
      const pts: SkPoint[] = [
        { x: Math.cos(a) * r * 0.08, y: Math.sin(a) * r * 0.08 },
        { x: Math.cos(a + 0.22) * r * 0.44, y: Math.sin(a + 0.22) * r * 0.44 },
        { x: Math.cos(a - 0.14) * r * 0.76, y: Math.sin(a - 0.14) * r * 0.76 },
      ];
      canvas.drawPath(Skia.Path.Polygon(pts, false), crackPaint);
    }

    if (heavy) {
      const puffCount = critical ? 3 : 2;
      for (let i = 0; i < puffCount; i++) {
        const cycle = reducedMotion ? 0.45 : (tick * 0.045 + i * 0.37 + seedId * 0.11) % 1;
        const pa = phase + 1.4 + i * 1.9;
        const px = Math.cos(pa) * r * (0.28 + cycle * 0.32);
        const py = Math.sin(pa) * r * (0.28 + cycle * 0.32) - (reducedMotion ? 0 : cycle * 6);
        const pr = 2.8 + cycle * (critical ? 5.2 : 3.6);
        canvas.drawCircle(
          px,
          py,
          pr,
          this.setFill(
            critical ? FRACTURE_PALETTE.smokeDark : FRACTURE_PALETTE.smokeLight,
            (1 - cycle * 0.75) * (critical ? 0.68 : 0.48),
          ),
        );
      }
      const sparkOn = reducedMotion || Math.sin(tick * 0.55 + seedId * 3.1) > 0.2;
      if (sparkOn) {
        const sa = phase + (reducedMotion ? 0.5 : Math.floor(tick / 4) * 1.7 + seedId);
        canvas.drawCircle(
          Math.cos(sa) * r * 0.48,
          Math.sin(sa) * r * 0.48,
          critical ? 2.1 : 1.5,
          this.setFill(FRACTURE_PALETTE.amberHot),
        );
      }
    }

    if (critical) {
      const notchA = phase + Math.PI * 0.65;
      canvas.save();
      canvas.rotate(notchA * RAD_TO_DEG, 0, 0);
      const notch = Skia.Path.Polygon(
        [
          { x: r * 0.52, y: -4.5 },
          { x: r * 0.88, y: -2.5 },
          { x: r * 0.84, y: 5 },
          { x: r * 0.48, y: 3.2 },
        ],
        true,
      );
      canvas.drawPath(notch, this.setFill(FRACTURE_PALETTE.enemyCavityDark));
      canvas.drawPath(notch, this.setStroke(FRACTURE_PALETTE.rust, 1.4));
      canvas.restore();
    }
  }

  private drawDynamicShadowAndAO(
    canvas: SkCanvas,
    x: number,
    y: number,
    radius: number,
    elevation: number,
    vx = 0,
    vy = 0,
    isDrifting = false,
  ): void {
    const speed = Math.hypot(vx, vy);
    const stretch = speed > 20 ? Math.min(0.45, speed / 780) + (isDrifting ? 0.16 : 0) : 0;
    const shiftX = speed > 20 ? -(vx / speed) * Math.min(12, speed * 0.022) : 0;
    const shiftY = speed > 20 ? -(vy / speed) * Math.min(12, speed * 0.022) : 0;

    // Contact AO
    canvas.drawCircle(
      x,
      y,
      radius * 1.28,
      this.setRadialFill({ x, y }, radius * 1.28, ['rgba(14, 12, 10, 0.42)', 'rgba(14, 12, 10, 0)'], [0.15, 1]),
    );

    // Sombra direccional solar estirada por velocidad y derrape
    const sx = x + SUN_DIR_X * elevation + shiftX;
    const sy = y + SUN_DIR_Y * elevation + shiftY;
    canvas.save();
    canvas.translate(sx, sy);
    if (speed > 20) {
      canvas.rotate(Math.atan2(vy, vx) * RAD_TO_DEG, 0, 0);
      canvas.scale(1 + stretch * 0.85, 0.86 - stretch * 0.12);
    }
    canvas.drawCircle(
      0,
      0,
      radius * 1.15,
      this.setRadialFill({ x: 0, y: 0 }, radius * 1.15, ['rgba(14, 12, 10, 0.34)', 'rgba(14, 12, 10, 0)'], [0.15, 1]),
    );
    canvas.restore();
  }

  public recordFrame(
    sim: FractureSimulation,
    width: number,
    height: number,
    input: FractureInput,
  ): SkPicture {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.syncAndStepFX(sim);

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

    canvas.drawRect(Skia.XYWHRect(0, 0, width, height), this.setFill(FRACTURE_PALETTE.chromeBg));

    const viewScale = computeEffectiveViewScale(width, height, sim.camera.zoom ?? 1);
    canvas.save();
    canvas.translate(width / 2, height / 2);
    canvas.scale(viewScale, viewScale);
    canvas.translate(-sim.camera.x + shakeX, -sim.camera.y + shakeY);

    // 1. Arena pre-cocinada en GPU (hormigón, losas, grietas, charcos, búnkeres, AO y bordes)
    canvas.drawPicture(this.ensureArenaCache(sim, biome));

    // 1b. Cráteres Voronoi persistentes
    this.drawVoronoiCraters(canvas);

    // 1c. Reflejo sutil de entidades cercanas sobre charcos
    this.drawPuddleReflections(canvas, sim);

    // 2. Marcas persistentes de derrape desde FRACTURE_PALETTE.skidMark (o estela cosmética)
    const trailStyle = getTrailStyle(this.equippedCosmetics.trail);
    const customTrail = this.equippedCosmetics.trail !== 'tactical_rubber';
    for (const s of sim.skidHistory) {
      canvas.drawLine(
        s.x1,
        s.y1,
        s.x2,
        s.y2,
        this.setStroke(
          customTrail ? trailStyle.skidColor : FRACTURE_PALETTE.skidMark,
          4.2,
          clamp(s.alpha * 1.1, 0, 1),
        ),
      );
    }

    // 3. Estelas compartidas (drift + turbo)
    this.drawTrailRibbonSkia(
      canvas,
      sim.driftTrailLeft,
      customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.amber,
      customTrail ? trailStyle.sparkColor : FRACTURE_PALETTE.amberHot,
      4.5,
    );
    this.drawTrailRibbonSkia(
      canvas,
      sim.driftTrailRight,
      customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.amber,
      customTrail ? trailStyle.sparkColor : FRACTURE_PALETTE.amberHot,
      4.5,
    );
    this.drawTrailRibbonSkia(
      canvas,
      sim.turboTrail,
      customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.cyan,
      customTrail ? trailStyle.turboCore : FRACTURE_PALETTE.cyanCore,
      10,
    );

    // 4. Zonas eléctricas
    for (const z of sim.electricZones) {
      const ratio = clamp(z.life / Math.max(0.01, z.maxLife), 0, 1);
      canvas.drawCircle(
        z.x,
        z.y,
        z.radius,
        this.setRadialFill({ x: z.x, y: z.y }, z.radius, ['rgba(34, 211, 238, 0.24)', 'rgba(14, 165, 233, 0)'], [0, 1], Math.min(1, ratio * 1.2)),
      );
      this.drawDashedCircle(canvas, z.x, z.y, z.radius, FRACTURE_PALETTE.cyan, 2, [8, 6], 0, Math.min(1, ratio * 1.2));
      if (!sim.reducedMotion) {
        const phase = sim.tickCount * 0.35 + z.id;
        canvas.drawLine(
          z.x + Math.cos(phase) * z.radius * 0.65,
          z.y + Math.sin(phase) * z.radius * 0.65,
          z.x + Math.cos(phase + 2.4) * z.radius * 0.5,
          z.y + Math.sin(phase + 2.4) * z.radius * 0.5,
          this.setStroke(FRACTURE_PALETTE.cyanCore, 1.5, Math.min(1, ratio * 1.2)),
        );
      }
    }

    // 5. Botín diferenciado con halo SSS
    this.drawPickups(canvas, sim);

    // 6. Minas
    for (const m of sim.mines) {
      const armed = m.armTimer <= 0;
      const pulse = m.triggered ? 0.5 + 0.5 * Math.sin(sim.tickCount * 0.6) : 0.3;
      this.drawDashedCircle(
        canvas,
        m.x,
        m.y,
        m.blastRadius * (m.triggered ? 0.96 : 0.48),
        m.triggered ? FRACTURE_PALETTE.amberHot : armed ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.trimSteel,
        m.triggered ? 2.2 : 1.2,
        [5, 5],
        0,
        m.triggered ? 0.9 : armed ? 0.36 : 0.24,
      );
      canvas.drawCircle(m.x, m.y, m.radius, this.setFill(FRACTURE_PALETTE.enemyPlateMid));
      canvas.drawCircle(m.x, m.y, m.radius, this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.drawCircle(
        m.x,
        m.y,
        4.5,
        this.setFill(
          m.triggered ? FRACTURE_PALETTE.amberHot : armed ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.trimSteel,
          0.65 + pulse * 0.35,
        ),
      );
    }

    // 6b. Props narrativos interactivos / destructibles
    if (sim.storyProps && sim.storyProps.length > 0) {
      const spPulse = sim.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(sim.presentationTick * 0.08);
      for (const sp of sim.storyProps) {
        if (sp.destroyed) {
          canvas.drawCircle(sp.x, sp.y, sp.radius * 0.85, this.setFill('rgba(42, 37, 32, 0.45)'));
          canvas.drawCircle(sp.x, sp.y, sp.radius * 0.85, this.setStroke(FRACTURE_PALETTE.inkDark, 1.5, 0.5));
          canvas.drawLine(
            sp.x - sp.radius * 0.45,
            sp.y - sp.radius * 0.35,
            sp.x + sp.radius * 0.45,
            sp.y + sp.radius * 0.35,
            this.setStroke('#57534E', 1.4, 0.65),
          );
          continue;
        }
        const ringColor = sp.scanned
          ? '#94A3B8'
          : sp.relicId
            ? FRACTURE_PALETTE.cyan
            : FRACTURE_PALETTE.amber;
        const scanRadius = sp.radius + 32;
        if (sp.scanned) {
          canvas.drawCircle(sp.x, sp.y, scanRadius, this.setStroke(ringColor, 1.2, 0.32));
        } else {
          this.drawDashedCircle(
            canvas,
            sp.x,
            sp.y,
            scanRadius,
            ringColor,
            1.7,
            [7, 5],
            0,
            0.34 + spPulse * 0.24,
          );
        }
        if (!sp.scanned && sp.scanProgress > 0.01) {
          this.drawArcStroke(
            canvas,
            sp.x,
            sp.y,
            scanRadius + 4,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * Math.min(1, sp.scanProgress),
            FRACTURE_PALETTE.cyan,
            3,
            0.92,
            18,
          );
        }
        const hitTint = sp.hitFlash > 0;
        const baseFill =
          hitTint
            ? FRACTURE_PALETTE.amberHot
            : sp.kind === 'abandoned_wreck'
              ? '#4B443E'
              : sp.kind === 'signal_relay'
                ? '#334155'
                : sp.kind === 'warning_beacon'
                  ? '#1E293B'
                  : '#1C1917';
        const rimColor = sp.scanned
          ? '#64748B'
          : sp.kind === 'warning_beacon'
            ? FRACTURE_PALETTE.amber
            : sp.kind === 'black_box_cache' || sp.kind === 'signal_relay'
              ? FRACTURE_PALETTE.cyan
              : FRACTURE_PALETTE.inkDark;

        if (sp.kind === 'abandoned_wreck') {
          canvas.drawRect(
            Skia.XYWHRect(sp.x - sp.radius * 0.9, sp.y - sp.radius * 0.6, sp.radius * 1.8, sp.radius * 1.2),
            this.setFill(baseFill),
          );
          canvas.drawRect(
            Skia.XYWHRect(sp.x - sp.radius * 0.9, sp.y - sp.radius * 0.6, sp.radius * 1.8, sp.radius * 1.2),
            this.setStroke(FRACTURE_PALETTE.inkDark, 2),
          );
        } else if (sp.kind === 'signal_relay') {
          const hex = Array.from({ length: 6 }, (_, i) => {
            const a = sp.angle + (Math.PI / 3) * i;
            return { x: sp.x + Math.cos(a) * sp.radius, y: sp.y + Math.sin(a) * sp.radius };
          });
          const hp = Skia.Path.Polygon(hex, true);
          canvas.drawPath(hp, this.setFill(baseFill));
          canvas.drawPath(hp, this.setStroke(rimColor, 2));
        } else if (sp.kind === 'warning_beacon') {
          const tri = [
            { x: sp.x + Math.cos(sp.angle) * sp.radius, y: sp.y + Math.sin(sp.angle) * sp.radius },
            { x: sp.x + Math.cos(sp.angle + 2.2) * sp.radius, y: sp.y + Math.sin(sp.angle + 2.2) * sp.radius },
            { x: sp.x + Math.cos(sp.angle - 2.2) * sp.radius, y: sp.y + Math.sin(sp.angle - 2.2) * sp.radius },
          ];
          const tp = Skia.Path.Polygon(tri, true);
          canvas.drawPath(tp, this.setFill(baseFill));
          canvas.drawPath(tp, this.setStroke(rimColor, 2.2));
        } else {
          const s = sp.radius * 0.82;
          canvas.drawRect(Skia.XYWHRect(sp.x - s, sp.y - s, s * 2, s * 2), this.setFill(baseFill));
          canvas.drawRect(Skia.XYWHRect(sp.x - s, sp.y - s, s * 2, s * 2), this.setStroke(rimColor, 2));
          canvas.drawRect(
            Skia.XYWHRect(sp.x - s * 0.65, sp.y - s * 0.2, s * 1.3, s * 0.4),
            this.setFill(sp.scanned ? '#475569' : FRACTURE_PALETTE.amber),
          );
        }

        if (!sp.scanned && sp.relicId) {
          const by = sp.y - sp.radius - 11 - (sim.reducedMotion ? 0 : spPulse * 2.5);
          const dm = Skia.Path.Polygon(
            [
              { x: sp.x, y: by - 5.5 },
              { x: sp.x + 5, y: by },
              { x: sp.x, y: by + 5.5 },
              { x: sp.x - 5, y: by },
            ],
            true,
          );
          canvas.drawPath(dm, this.setFill(FRACTURE_PALETTE.cyan));
          canvas.drawPath(dm, this.setStroke(FRACTURE_PALETTE.inkDark, 1.4));
        }
      }
    }

    // 7. Barriles reactivos cilíndricos
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      this.drawDynamicShadowAndAO(canvas, b.x, b.y, b.radius, 12);
      this.drawDashedCircle(canvas, b.x, b.y, b.blastRadius * 0.45, FRACTURE_PALETTE.rust, 1.2, [5, 6], 0, 0.28);
      canvas.drawCircle(
        b.x,
        b.y,
        b.radius,
        this.setRadialFill(
          { x: b.x - SUN_DIR_X * 6, y: b.y - SUN_DIR_Y * 6 },
          b.radius * 1.15,
          b.flashTimer > 0
            ? [FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.amber]
            : ['#FB923C', FRACTURE_PALETTE.rust, '#7C2D12'],
          b.flashTimer > 0 ? [0, 1] : [0, 0.55, 1],
        ),
      );
      canvas.drawCircle(b.x, b.y, b.radius, this.setStroke(FRACTURE_PALETTE.inkDark, 2.2));
      this.drawArcStroke(canvas, b.x, b.y, b.radius - 1.5, Math.PI * 0.9, Math.PI * 1.65, FRACTURE_PALETTE.amberHot, 1.8, 0.62, 10);
      canvas.drawPath(
        Skia.Path.Polygon(
          [
            { x: b.x, y: b.y - 7 },
            { x: b.x + 7, y: b.y + 5 },
            { x: b.x - 7, y: b.y + 5 },
          ],
          true,
        ),
        this.setFill(FRACTURE_PALETTE.amberHot),
      );
    }

    // 8. Barricadas destructibles dinámicas + rebote de luz ámbar en obstáculos
    for (const ob of sim.obstacles) {
      if (ob.kind === 'barricade') {
        if (ob.destroyed) {
          canvas.drawRect(
            Skia.XYWHRect(ob.x + 2, ob.y + 2, Math.max(0, ob.w - 4), Math.max(0, ob.h - 4)),
            this.setFill('rgba(38, 32, 26, 0.42)'),
          );
          canvas.drawRect(
            Skia.XYWHRect(ob.x + 3, ob.y + 3, Math.max(0, ob.w - 6), Math.max(0, ob.h - 6)),
            this.setStroke('rgba(180, 128, 72, 0.34)', 1.5),
          );
          continue;
        }
        const hpRatio = clamp((ob.hp ?? 45) / Math.max(1, ob.maxHp ?? 45), 0, 1);
        const damaged = hpRatio <= 0.55;
        canvas.drawRect(
          Skia.XYWHRect(ob.x + 6, ob.y + 7, ob.w, ob.h),
          this.setFill('rgba(14, 12, 10, 0.36)'),
        );
        canvas.drawRect(
          Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
          this.setFill(damaged ? '#3A312A' : '#4C433A'),
        );
        canvas.drawRect(
          Skia.XYWHRect(ob.x + 3, ob.y + 3, Math.max(0, ob.w - 6), Math.max(0, ob.h - 6)),
          this.setFill(damaged ? '#5A4A3D' : '#6A5B4C'),
        );
        if (damaged) {
          canvas.drawLine(
            ob.x + ob.w * 0.2,
            ob.y + ob.h * 0.18,
            ob.x + ob.w * 0.78,
            ob.y + ob.h * 0.8,
            this.setStroke(FRACTURE_PALETTE.amberHot, 1.6, 0.82),
          );
        }
        canvas.drawRect(
          Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
          this.setStroke(damaged ? FRACTURE_PALETTE.amberHot : '#26201A', 2),
        );
        continue;
      }
      if (ob.destroyed) continue;
      const bounce = this.getBlastLightBounce(sim, ob.x + ob.w / 2, ob.y + ob.h / 2);
      if (bounce > 0.05) {
        canvas.drawRect(
          Skia.XYWHRect(ob.x, ob.y, ob.w, ob.h),
          this.setStroke(FRACTURE_PALETTE.amber, 2.5, bounce * 0.65),
        );
      }
    }

    // 9. Telegrafiados tácticos avanzados, puertas de desafío y eventos de sector
    this.drawChallengeGates(canvas, sim);
    this.drawSectorEventOverlay(canvas, sim);
    this.drawEnemyTelegraphs(canvas, sim);

    // 10. Ondas de explosión
    for (const ring of sim.blastRings) {
      const ratio = clamp(ring.life / Math.max(0.01, ring.maxLife), 0, 1);
      if (!sim.reducedMotion && ratio > 0.25) {
        canvas.drawCircle(
          ring.x,
          ring.y,
          ring.radius,
          this.setRadialFill(
            { x: ring.x, y: ring.y },
            ring.radius,
            ['rgba(254, 243, 199, 0.4)', 'rgba(245, 158, 11, 0.2)', 'rgba(234, 88, 12, 0)'],
            [0, 0.5, 1],
            ratio,
          ),
        );
      }
      canvas.drawCircle(ring.x, ring.y, ring.radius, this.setStroke(ring.color, 4 * ratio + 1.5, ratio));
    }

    // 11. Fragmentos balísticos Voronoi
    this.drawVoronoiShards(canvas, sim);

    // 12. Enemigos detallados (8 roles)
    const waveTier = Math.min(3, Math.floor((sim.wave - 1) / 2));
    for (const e of sim.enemies) {
      this.drawSingleEnemy(canvas, sim, e, waveTier);
    }

    // 13. Jefe detallado
    if (sim.boss) {
      this.drawBoss(canvas, sim);
    }

    // 14. Polvo de mineros y escape/daño del jugador
    this.drawMinerDustFX(canvas);
    this.drawPlayerExhaustFX(canvas);

    // 15. Fantasma de replay fiel al chasis grabado
    if (sim.ghostState && sim.phase === 'PLAYING') {
      this.drawGhost(canvas, sim);
    }

    // 16. Jugador (silueta real, rodadura, Fresnel, daño progresivo, recoil)
    this.drawPlayer(canvas, sim);

    // 17. Proyectiles con estela direccional
    for (const p of sim.projectiles) {
      if (!p.active) continue;
      if (p.owner === 'player') {
        const isWarm = p.weapon === 'mortar' || p.weapon === 'scatter';
        const col = isWarm ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.cyan;
        const core = isWarm ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.cyanCore;
        if (!sim.reducedMotion) {
          const streak = p.weapon === 'rail' ? 0.055 : p.weapon === 'cannon' ? 0.036 : 0.025;
          canvas.drawLine(
            p.x - p.vx * streak,
            p.y - p.vy * streak,
            p.x,
            p.y,
            this.setStroke(core, p.weapon === 'rail' ? 9 : p.radius * 1.6, p.weapon === 'rail' ? 0.32 : 0.24),
          );
        }
        canvas.drawLine(p.prevX, p.prevY, p.x, p.y, this.setStroke(col, p.weapon === 'rail' ? 5 : 3));
        canvas.drawCircle(p.x, p.y, p.radius, this.setFill(core));
      } else {
        if (!sim.reducedMotion) {
          canvas.drawLine(
            p.x - p.vx * 0.03,
            p.y - p.vy * 0.03,
            p.x,
            p.y,
            this.setStroke(FRACTURE_PALETTE.amber, p.radius * 1.4, 0.28),
          );
        }
        canvas.drawCircle(p.x, p.y, p.radius, this.setFill(FRACTURE_PALETTE.rust));
        canvas.drawCircle(p.x, p.y, p.radius, this.setStroke(FRACTURE_PALETTE.amberHot, 2));
      }
    }

    // 18. Arcos Tesla
    for (const arc of sim.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = clamp(arc.life / Math.max(0.01, arc.maxLife), 0, 1);
      const path = Skia.Path.Polygon(arc.points, false);
      canvas.drawPath(path, this.setStroke(FRACTURE_PALETTE.cyan, 8, alpha * 0.5));
      canvas.drawPath(path, this.setStroke(FRACTURE_PALETTE.cyanCore, 2.4, alpha));
    }

    // 19. Partículas con resplandor cálido/cian sutil
    for (const pt of sim.particles) {
      if (!pt.active) continue;
      const alpha = clamp(pt.life / Math.max(0.01, pt.maxLife), 0, 1);
      if (pt.shape === 'ring') {
        canvas.drawCircle(pt.x, pt.y, pt.size * (1.4 - alpha * 0.4), this.setStroke(pt.color, 2, alpha));
      } else if (pt.shape === 'circle') {
        const r = pt.size * (0.65 + (1 - alpha) * 0.8);
        if (!sim.reducedMotion) {
          const warm = this.getBlastLightBounce(sim, pt.x, pt.y);
          if (warm > 0.14) {
            canvas.drawCircle(
              pt.x,
              pt.y,
              r * 1.5,
              this.setRadialFill({ x: pt.x, y: pt.y }, r * 1.5, ['rgba(254, 243, 199, 0.72)', 'rgba(245, 158, 11, 0)'], [0, 1], alpha * warm),
            );
          }
        }
        canvas.drawCircle(pt.x, pt.y, Math.max(1.2, r), this.setFill(pt.color, alpha * 0.86));
      } else {
        canvas.drawRect(
          Skia.XYWHRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 1.6),
          this.setFill(pt.color, alpha),
        );
      }
    }

    // 20. Mira adaptada al arma
    if (sim.phase === 'PLAYING') {
      this.drawCrosshair(canvas, input.aimWorldX, input.aimWorldY, sim.player.weapon.id);
    }

    canvas.restore();

    // 21. Resplandor solar atmosférico del bioma (se omite en reducedMotion)
    if (!sim.reducedMotion) {
      const sunR = Math.max(width, height) * 0.65;
      canvas.drawRect(
        Skia.XYWHRect(0, 0, width, height),
        this.setRadialFill(
          { x: 0, y: 0 },
          sunR,
          [biome.sunGlowInner, biome.sunGlowMid, 'rgba(0, 0, 0, 0)'],
          [0, 0.5, 1],
        ),
      );
    }

    // 21b. Clima dinámico determinista (respeta reducedMotion)
    this.drawWeatherOverlay(canvas, sim, width, height);

    // 22. Indicadores de enemigos fuera de pantalla con forma por rol
    if (sim.phase === 'PLAYING') {
      this.drawOffscreenIndicators(canvas, sim, width, height, viewScale);
    }

    // 23. Minimapa táctico
    if (sim.phase === 'PLAYING' || sim.phase === 'REPLAY') {
      this.drawMinimap(canvas, sim, width, height);
    }

    // 24. Viñeta solarizada de borde
    const vR = Math.max(width, height) * 0.74;
    canvas.drawRect(
      Skia.XYWHRect(0, 0, width, height),
      this.setRadialFill(
        { x: width / 2, y: height / 2 },
        vR,
        ['rgba(0, 0, 0, 0)', FRACTURE_PALETTE.arenaVignette],
        [0.48, 1],
      ),
    );
  }

  private drawVoronoiCraters(canvas: SkCanvas): void {
    for (const cr of this.craters) {
      canvas.save();
      canvas.translate(cr.x, cr.y);
      canvas.drawCircle(
        0,
        0,
        cr.radius * 1.18,
        this.setRadialFill(
          { x: 0, y: 0 },
          cr.radius * 1.18,
          [
            `rgba(18, 13, 10, ${cr.scorchAlpha.toFixed(2)})`,
            `rgba(28, 22, 16, ${(cr.scorchAlpha * 0.55).toFixed(2)})`,
            'rgba(28, 22, 16, 0)',
          ],
          [0.08, 0.65, 1],
        ),
      );
      canvas.rotate(cr.rotation * RAD_TO_DEG, 0, 0);
      for (const cell of cr.cells) {
        if (cell.originPolygon.length < 3) continue;
        const path = Skia.Path.Polygon(cell.originPolygon, true);
        canvas.drawPath(path, this.setFill('rgba(26, 20, 15, 0.42)'));
        canvas.drawPath(path, this.setStroke('rgba(12, 9, 7, 0.72)', 1.6));
      }
      canvas.restore();
    }
  }

  private drawPuddleReflections(canvas: SkCanvas, sim: FractureSimulation): void {
    for (const puddle of this.cachedPuddles) {
      const pd = Math.hypot(sim.player.x - puddle.x, sim.player.y - puddle.y);
      if (pd > puddle.rx + 120) continue;
      canvas.save();
      canvas.translate(puddle.x, puddle.y);
      canvas.rotate(puddle.rotation * RAD_TO_DEG, 0, 0);
      canvas.clipPath(Skia.Path.Polygon(puddle.points, true), ClipOp.Intersect, true);
      canvas.rotate(-puddle.rotation * RAD_TO_DEG, 0, 0);
      canvas.translate(-puddle.x, -puddle.y);

      canvas.save();
      canvas.translate(sim.player.x, sim.player.y + 16);
      canvas.scale(1, -0.78);
      canvas.rotate(-sim.player.angle * RAD_TO_DEG, 0, 0);
      canvas.drawRect(
        Skia.XYWHRect(-sim.player.radius, -sim.player.radius * 0.7, sim.player.radius * 2, sim.player.radius * 1.4),
        this.setFill(FRACTURE_PALETTE.inkDark, 0.28),
      );
      canvas.drawRect(
        Skia.XYWHRect(-sim.player.radius * 0.9, -4, sim.player.radius * 1.8, 8),
        this.setFill(sim.player.isTurbo ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan, 0.28),
      );
      canvas.restore();
      canvas.restore();
    }
  }

  private drawVoronoiShards(canvas: SkCanvas, sim: FractureSimulation): void {
    for (const sh of this.shards) {
      if (sh.polygon.length < 3) continue;
      const alpha = Math.min(1, sh.life / Math.min(0.45, sh.maxLife));
      const path = Skia.Path.Polygon(sh.polygon, true);

      canvas.save();
      canvas.translate(sh.x + SUN_DIR_X * sh.z * 0.65, sh.y + SUN_DIR_Y * sh.z * 0.65);
      canvas.rotate(sh.angle * RAD_TO_DEG, 0, 0);
      canvas.drawPath(path, this.setFill(FRACTURE_PALETTE.enemyCavityDark, alpha * (sh.settled ? 0.28 : 0.36)));
      canvas.restore();

      canvas.save();
      canvas.translate(sh.x, sh.y - sh.z * 0.55);
      canvas.rotate(sh.angle * RAD_TO_DEG, 0, 0);
      canvas.drawPath(path, this.setFill(sh.color, alpha));
      canvas.drawPath(
        path,
        this.setStroke(sh.settled ? FRACTURE_PALETTE.inkDark : sh.rimColor, sh.settled ? 1.2 : 1.5, alpha),
      );
      canvas.restore();
    }
  }

  private drawPlayerExhaustFX(canvas: SkCanvas): void {
    for (const fx of this.playerExhaustFX) {
      const ratio = clamp(fx.life / Math.max(0.01, fx.maxLife), 0, 1);
      if (fx.kind === 'turbo') {
        canvas.drawCircle(
          fx.x,
          fx.y,
          fx.size * (0.6 + (1 - ratio) * 0.5),
          this.setFill(ratio > 0.55 ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan, ratio * 0.85),
        );
      } else if (fx.kind === 'spark') {
        canvas.drawRect(
          Skia.XYWHRect(fx.x - fx.size * 0.5, fx.y - fx.size * 0.5, fx.size, fx.size),
          this.setFill(FRACTURE_PALETTE.amberHot, ratio),
        );
      } else {
        canvas.drawCircle(
          fx.x,
          fx.y,
          fx.size * (0.75 + (1 - ratio) * 0.85),
          this.setFill(FRACTURE_PALETTE.smokeLight, ratio * 0.55),
        );
      }
    }
  }

  private drawMinerDustFX(canvas: SkCanvas): void {
    for (const fx of this.minerDustFX) {
      const ratio = clamp(fx.life / Math.max(0.01, fx.maxLife), 0, 1);
      canvas.drawCircle(fx.x, fx.y, fx.size * (0.7 + (1 - ratio) * 0.7), this.setFill(fx.color, ratio * 0.72));
    }
  }

  private drawPickups(canvas: SkCanvas, sim: FractureSimulation): void {
    const pulse = sim.reducedMotion ? 1 : 1 + Math.sin(sim.tickCount * 0.16) * 0.1;
    for (const item of sim.pickups) {
      const color =
        item.kind === 'repair'
          ? FRACTURE_PALETTE.repair
          : item.kind === 'turbo'
            ? FRACTURE_PALETTE.cyan
            : FRACTURE_PALETTE.scrap;
      this.drawDynamicShadowAndAO(canvas, item.x, item.y, 10, 8);

      canvas.save();
      canvas.translate(item.x, item.y);
      canvas.scale(pulse, pulse);

      const haloR = item.kind === 'turbo' ? 21 : 18;
      canvas.drawCircle(
        0,
        0,
        haloR,
        this.setRadialFill(
          { x: 0, y: 0 },
          haloR,
          [
            item.kind === 'repair'
              ? 'rgba(61, 220, 151, 0.44)'
              : item.kind === 'turbo'
                ? 'rgba(34, 211, 238, 0.5)'
                : 'rgba(234, 179, 8, 0.4)',
            'rgba(0, 0, 0, 0)',
          ],
          [0, 1],
        ),
      );

      if (item.kind === 'repair') {
        canvas.drawRect(Skia.XYWHRect(-7, -3, 14, 6), this.setFill(color));
        canvas.drawRect(Skia.XYWHRect(-3, -7, 6, 14), this.setFill(color));
        canvas.drawRect(Skia.XYWHRect(-1.5, -1.5, 3, 3), this.setFill(FRACTURE_PALETTE.pureWhite));
      } else if (item.kind === 'turbo') {
        const dPath = Skia.Path.Polygon(
          [
            { x: 0, y: -9 },
            { x: 8, y: 0 },
            { x: 0, y: 9 },
            { x: -8, y: 0 },
          ],
          true,
        );
        canvas.drawPath(dPath, this.setFill(color));
        canvas.drawPath(dPath, this.setStroke(FRACTURE_PALETTE.inkDark, 2));
        canvas.drawCircle(0, 0, 2.4, this.setFill(FRACTURE_PALETTE.cyanCore));
      } else {
        const hPath = Skia.Path.Polygon(getRegularPolygonPoints(6, 7.5), true);
        canvas.drawPath(hPath, this.setFill(color));
        canvas.drawPath(hPath, this.setStroke(FRACTURE_PALETTE.inkDark, 2));
        canvas.drawCircle(-1.8, -1.8, 1.8, this.setFill(FRACTURE_PALETTE.amberHot));
      }
      canvas.restore();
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
    canvas.drawPath(Skia.Path.Polygon(geom.polygon, true), this.setFill(color, 0.52));

    const inner = buildTrailRibbonGeometry(trail, baseWidth * 0.45);
    if (inner.polygon.length >= 3) {
      canvas.drawPath(Skia.Path.Polygon(inner.polygon, true), this.setFill(innerColor, 0.72));
    }
  }

  private drawEnemyTelegraphs(canvas: SkCanvas, sim: FractureSimulation): void {
    for (const e of sim.enemies) {
      if (e.state !== 'telegraph') continue;
      const progress = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.telegraphDuration));

      // Contorno pulsante siguiendo la silueta exacta del enemigo
      canvas.save();
      canvas.translate(e.x, e.y);
      canvas.rotate(e.angle * RAD_TO_DEG, 0, 0);
      const pulse = sim.reducedMotion ? 0.9 : 0.45 + 0.5 * Math.sin(sim.tickCount * 0.45 + e.id);
      const scaleBoost = sim.reducedMotion ? 1.12 : 1.08 + progress * 0.12 + pulse * 0.04;
      canvas.scale(scaleBoost, scaleBoost);
      const silPath = Skia.Path.Polygon(getEnemySilhouettePoints(e.role, e.radius, e.shieldArc ?? DEFAULT_SHIELD_ARC), true);
      canvas.drawPath(
        silPath,
        this.setStroke(progress > 0.65 ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.amberHot, 2.4, pulse),
      );
      canvas.restore();

      if (e.role === 'drone') {
        canvas.save();
        canvas.translate(e.x, e.y);
        canvas.rotate(e.telegraphAngle * RAD_TO_DEG, 0, 0);
        if (e.aiAttackKind === 'dive') {
          const len = 185;
          canvas.drawRect(
            Skia.XYWHRect(0, -e.radius * 0.85, len, e.radius * 1.7),
            this.setLinearFill({ x: 0, y: 0 }, { x: len, y: 0 }, ['rgba(255, 99, 61, 0.36)', 'rgba(255, 99, 61, 0.02)']),
          );
          const col = progress > 0.65 ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.eliteStroke;
          const scroll = sim.reducedMotion ? 0 : (sim.tickCount * 4.5) % 48;
          for (let k = 0; k < 4; k++) {
            const ox = 16 + ((scroll + k * 48) % (len - 22));
            canvas.drawPath(
              Skia.Path.Polygon(
                [
                  { x: ox - 8, y: -e.radius * 0.55 },
                  { x: ox + 6, y: 0 },
                  { x: ox - 8, y: e.radius * 0.55 },
                ],
                false,
              ),
              this.setStroke(col, 2.1),
            );
          }
        } else {
          canvas.drawLine(
            e.radius * 0.8,
            0,
            420,
            0,
            this.setDashedStroke(FRACTURE_PALETTE.eliteStroke, 1.4 + progress * 1.2, [10, 7], sim.reducedMotion ? 0 : -sim.tickCount * 2.2, 0.45 + progress * 0.5),
          );
          this.stroke.setPathEffect(null);
        }
        canvas.restore();
      } else if (e.role === 'turret') {
        const patternCount = sim.wave >= 3 ? 3 : sim.wave >= 2 ? 2 : 1;
        const pat = (e.patternIndex ?? 0) % patternCount;
        const offsets = getTurretTelegraphOffsets(pat, sim.wave);
        const locked = Boolean(e.lockOn);
        for (const off of offsets) {
          const ang = e.telegraphAngle + off;
          const ray = raycastObstacles(e.x, e.y, ang, 740, sim.obstacles, 0);
          const ex = ray.x;
          const ey = ray.y;
          canvas.drawLine(
            e.x,
            e.y,
            ex,
            ey,
            this.setStroke(
              locked ? FRACTURE_PALETTE.threatPulse : pat === 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber,
              (locked ? 8 : 6) + progress * 5,
              locked ? 0.42 : 0.22 + progress * 0.24,
            ),
          );
          if (locked) {
            canvas.drawLine(e.x, e.y, ex, ey, this.setStroke(FRACTURE_PALETTE.threatPulse, 3.2));
          } else {
            canvas.drawLine(
              e.x,
              e.y,
              ex,
              ey,
              this.setDashedStroke(
                pat === 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber,
                1.6 + progress * 2.2,
                pat === 2 ? [20, 7] : [14, 8],
                sim.reducedMotion ? 0 : -sim.tickCount * 2.6,
              ),
            );
            this.stroke.setPathEffect(null);
          }
        }
      } else if (e.role === 'rammer') {
        const ray = raycastObstacles(e.x, e.y, e.telegraphAngle, 350, sim.obstacles, 0);
        const len = ray.dist;
        canvas.save();
        canvas.translate(e.x, e.y);
        canvas.rotate(e.telegraphAngle * RAD_TO_DEG, 0, 0);
        canvas.drawRect(
          Skia.XYWHRect(0, -e.radius, len, e.radius * 2),
          this.setLinearFill({ x: 0, y: 0 }, { x: len, y: 0 }, ['rgba(234, 88, 12, 0.28)', 'rgba(245, 158, 11, 0.04)']),
        );
        canvas.drawLine(0, -e.radius, len, -e.radius, this.setStroke(FRACTURE_PALETTE.amber, 2));
        canvas.drawLine(0, e.radius, len, e.radius, this.setStroke(FRACTURE_PALETTE.amber, 2));
        const scroll = sim.reducedMotion ? 0 : (sim.tickCount * 4.2) % 72;
        for (let k = -1; k < 5; k++) {
          const ox = scroll + k * 72;
          if (ox < 18 || ox > len - 15) continue;
          canvas.drawPath(
            Skia.Path.Polygon(
              [
                { x: ox - 12, y: -e.radius * 0.58 },
                { x: ox + 8, y: 0 },
                { x: ox - 12, y: e.radius * 0.58 },
              ],
              false,
            ),
            this.setStroke(FRACTURE_PALETTE.amberHot, 2.6, 0.55 + progress * 0.4),
          );
        }
        canvas.restore();
      } else if (e.role === 'artillery') {
        const darkAlpha = 0.08 + progress * 0.48;
        canvas.drawCircle(e.targetX, e.targetY, 78, this.setFill('#120C09', darkAlpha));
        canvas.drawCircle(
          e.targetX,
          e.targetY,
          78,
          this.setRadialFill(
            { x: e.targetX, y: e.targetY },
            78,
            [
              `rgba(234, 88, 12, ${(0.16 + progress * 0.3).toFixed(2)})`,
              `rgba(234, 88, 12, ${(0.22 + progress * 0.22).toFixed(2)})`,
            ],
            [0.08, 1],
          ),
        );
        this.drawDashedCircle(canvas, e.targetX, e.targetY, 78, FRACTURE_PALETTE.amber, 2.2, [16, 10], sim.reducedMotion ? 0 : -sim.tickCount * 1.4);
        canvas.drawCircle(e.targetX, e.targetY, Math.max(4, 78 * progress), this.setStroke(FRACTURE_PALETTE.amberHot, 2.4));
        canvas.drawPath(
          Skia.Path.Polygon(
            [
              { x: e.targetX, y: e.targetY - 7 },
              { x: e.targetX + 7, y: e.targetY },
              { x: e.targetX, y: e.targetY + 7 },
              { x: e.targetX - 7, y: e.targetY },
            ],
            true,
          ),
          this.setFill(FRACTURE_PALETTE.amberHot),
        );
      } else if (e.role === 'miner') {
        canvas.save();
        canvas.translate(e.x, e.y);
        canvas.rotate((sim.reducedMotion ? 0 : sim.tickCount * 0.06) * RAD_TO_DEG, 0, 0);
        const hexPath = Skia.Path.Polygon(getRegularPolygonPoints(6, e.radius + 11 + progress * 10), true);
        canvas.drawPath(hexPath, this.setDashedStroke(FRACTURE_PALETTE.amberHot, 2, [6, 5], 0));
        this.stroke.setPathEffect(null);
        canvas.restore();
      } else if (e.role === 'shield') {
        canvas.save();
        canvas.translate(e.x, e.y);
        canvas.rotate(e.telegraphAngle * RAD_TO_DEG, 0, 0);
        const arc = getShieldHalfArc(e.shieldArc ?? DEFAULT_SHIELD_ARC);
        const isLunge = e.aiAttackKind === 'lunge';
        this.drawArcStroke(
          canvas,
          0,
          0,
          e.radius + 13 + progress * 4,
          -arc,
          arc,
          isLunge ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.amberHot,
          isLunge ? 3.8 : 3.2,
          1,
          12,
        );
        if (isLunge) {
          const ox = e.radius + 24 + progress * 26;
          canvas.drawPath(
            Skia.Path.Polygon(
              [
                { x: ox - 10, y: -10 },
                { x: ox + 2, y: 0 },
                { x: ox - 10, y: 10 },
              ],
              false,
            ),
            this.setStroke(FRACTURE_PALETTE.threatPulse, 3.6),
          );
        }
        canvas.restore();
      } else if (e.role === 'hunter' && e.interceptX !== undefined && e.interceptY !== undefined) {
        canvas.drawLine(
          e.x,
          e.y,
          e.interceptX,
          e.interceptY,
          this.setDashedStroke('#FF633D', 2.2, [8, 6], 0),
        );
        this.stroke.setPathEffect(null);
        canvas.drawCircle(e.interceptX, e.interceptY, 14 + (1 - progress) * 14, this.setStroke('#FF633D', 2.2));
        canvas.drawLine(e.interceptX - 18, e.interceptY, e.interceptX + 18, e.interceptY, this.setStroke('#FF633D', 2));
        canvas.drawLine(e.interceptX, e.interceptY - 18, e.interceptX, e.interceptY + 18, this.setStroke('#FF633D', 2));
      } else if (e.role === 'repairer' && e.healTargetId) {
        const target = sim.enemies.find((cand) => cand.id === e.healTargetId);
        if (target) {
          canvas.drawLine(
            e.x,
            e.y,
            target.x,
            target.y,
            this.setDashedStroke('#3DDC97', 2.4, [6, 5], 0),
          );
          this.stroke.setPathEffect(null);
        }
      }
    }

    // Enlace activo de curación del repairer (visible incluso en estado 'attack')
    for (const e of sim.enemies) {
      if (e.role !== 'repairer' || e.state !== 'attack' || !e.healTargetId) continue;
      const target = sim.enemies.find((cand) => cand.id === e.healTargetId);
      if (!target) continue;
      canvas.drawLine(
        e.x,
        e.y,
        target.x,
        target.y,
        this.setDashedStroke('#6EE7B7', 3.2, [8, 4], 0),
      );
      this.stroke.setPathEffect(null);
      canvas.drawRect(Skia.XYWHRect(target.x - 6, target.y - target.radius - 12, 12, 3), this.setFill('#6EE7B7'));
      canvas.drawRect(Skia.XYWHRect(target.x - 1.5, target.y - target.radius - 16.5, 3, 12), this.setFill('#6EE7B7'));
    }
  }

  private drawChallengeGates(canvas: SkCanvas, sim: FractureSimulation): void {
    const ch = sim.challenge;
    if (!ch || ch.gates.length === 0) return;
    for (const gate of ch.gates) {
      const isCurrent = gate.index === ch.currentGateIndex && !gate.passed;
      const isNext = gate.index === ch.currentGateIndex + 1 && !gate.passed;
      const half = gate.width * 0.5;
      canvas.save();
      canvas.translate(gate.x, gate.y);
      canvas.rotate(gate.angle * RAD_TO_DEG, 0, 0);
      const col = gate.passed
        ? FRACTURE_PALETTE.repair
        : isCurrent
          ? FRACTURE_PALETTE.cyanCore
          : isNext
            ? FRACTURE_PALETTE.amberHot
            : FRACTURE_PALETTE.amber;
      const alpha = gate.passed
        ? 0.22
        : isCurrent
          ? sim.reducedMotion
            ? 1
            : 0.78 + Math.sin(sim.tickCount * 0.24) * 0.22
          : isNext
            ? 0.55
            : 0.26;
      const width = gate.passed ? 3 : isCurrent ? 6 : isNext ? 3.5 : 2;
      canvas.drawLine(0, -half, 0, half, this.setStroke(col, width, alpha));
      const postCol = isCurrent ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      const postR = isCurrent ? 7 : 5;
      canvas.drawCircle(0, -half, postR, this.setFill(postCol, alpha));
      canvas.drawCircle(0, half, postR, this.setFill(postCol, alpha));
      canvas.restore();
    }
  }

  private drawSectorEventOverlay(canvas: SkCanvas, sim: FractureSimulation): void {
    const ev = sim.sectorEvent;
    if (!ev || ev.phase === 'resolved') return;
    if (ev.kind === 'convoy' && ev.waypoints.length >= 2) {
      const path = Skia.Path.Polygon(ev.waypoints, false);
      canvas.drawPath(path, this.setDashedStroke(FRACTURE_PALETTE.amberHot, 2.5, [12, 10], 0.38));
      this.stroke.setPathEffect(null);
      if (ev.targetId) {
        const target = sim.enemies.find((en) => en.id === ev.targetId);
        if (target) {
          canvas.drawCircle(target.x, target.y, target.radius + 11, this.setStroke(FRACTURE_PALETTE.amberHot, 2.4, 0.85));
        }
      }
    }
  }

  private drawSingleEnemy(
    canvas: SkCanvas,
    sim: FractureSimulation,
    e: FractureEnemy,
    waveTier: number,
  ): void {
    const r = e.radius;
    const hpRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
    const elevation = e.role === 'drone' ? 20 : e.role === 'turret' ? 14 : 11;
    const elite = waveTier >= 3;
    const veteran = waveTier >= 2;
    const bounce = this.getBlastLightBounce(sim, e.x, e.y);
    const strokeColor =
      e.hitFlash > 0
        ? FRACTURE_PALETTE.amberHot
        : bounce > 0.15
          ? FRACTURE_PALETTE.amber
          : elite
            ? FRACTURE_PALETTE.eliteStroke
            : FRACTURE_PALETTE.inkDark;

    this.drawDynamicShadowAndAO(canvas, e.x, e.y, r, elevation, e.vx, e.vy, false);

    // Estela cálida con gradiente y calor lateral para embestidor
    if (e.role === 'rammer' && e.state === 'attack') {
      const trail = this.rammerTrails.get(e.id);
      if (trail && trail.length > 1) {
        const tail = trail[0];
        const head = trail[trail.length - 1];
        const paint = Skia.Paint();
        paint.setStyle(PaintStyle.Stroke);
        paint.setStrokeWidth(r * 1.1);
        paint.setStrokeCap(StrokeCap.Round);
        paint.setStrokeJoin(StrokeJoin.Round);
        paint.setAntiAlias(true);
        paint.setShader(
          Skia.Shader.MakeLinearGradient(
            tail,
            head,
            [Skia.Color('rgba(234, 88, 12, 0)'), Skia.Color('rgba(245, 158, 11, 0.34)'), Skia.Color('rgba(254, 243, 199, 0.52)')],
            [0, 0.5, 1],
            TileMode.Clamp,
          ),
        );
        canvas.drawPath(Skia.Path.Polygon(trail, false), paint);
        if (!sim.reducedMotion) {
          for (let t = 1; t < trail.length; t += 2) {
            const p0 = trail[t - 1];
            const p1 = trail[t];
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const wob = Math.sin(sim.tickCount * 0.55 + t) * 4.5;
            const nx = (-dy / len) * (r * 0.42 + wob);
            const ny = (dx / len) * (r * 0.42 + wob);
            canvas.drawLine(p0.x + nx, p0.y + ny, p1.x - nx * 0.5, p1.y - ny * 0.5, this.setStroke(FRACTURE_PALETTE.amberHot, 1.6, 0.24));
          }
        }
      }
    }

    canvas.save();
    canvas.translate(e.x, e.y);
    canvas.rotate(e.angle * RAD_TO_DEG, 0, 0);

    // Aura táctica bajo amenazas activas
    if (!sim.reducedMotion && (e.state === 'telegraph' || e.state === 'attack' || elite)) {
      const auraR = r * (e.state === 'telegraph' ? 1.75 : 1.55);
      const pulse = 0.72 + Math.sin(sim.tickCount * 0.22 + e.id) * 0.28;
      canvas.drawCircle(
        0,
        0,
        auraR,
        this.setRadialFill(
          { x: 0, y: 0 },
          auraR,
          [
            e.state === 'telegraph' || e.state === 'attack'
              ? `rgba(245, 158, 11, ${(0.28 * pulse).toFixed(2)})`
              : `rgba(234, 88, 12, ${(0.18 * pulse).toFixed(2)})`,
            'rgba(234, 88, 12, 0)',
          ],
          [0.2, 1],
        ),
      );
    }

    const hullColors = (top: string, mid: string, bot: string) =>
      e.hitFlash > 0
        ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.amber]
        : [top, mid, bot];

    if (e.role === 'drone') {
      const flicker = sim.reducedMotion ? 0.85 : 0.72 + Math.sin(sim.tickCount * 0.65 + e.id * 2.1) * 0.28;
      const plumeLen = 6 + Math.min(12, Math.hypot(e.vx, e.vy) * 0.045) * flicker;
      for (const ny of [-r * 0.36, r * 0.36]) {
        const plume = Skia.Path.Polygon(
          [
            { x: -r * 0.62, y: ny - 2.6 },
            { x: -r * 0.62 - plumeLen, y: ny },
            { x: -r * 0.62, y: ny + 2.6 },
          ],
          true,
        );
        canvas.drawPath(
          plume,
          this.setLinearFill(
            { x: -r * 0.62, y: ny },
            { x: -r * 0.62 - plumeLen, y: ny },
            [FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.amber, 'rgba(234, 88, 12, 0)'],
            [0, 0.45, 1],
          ),
        );
      }
      const finTop = Skia.Path.Polygon(
        [
          { x: -r * 0.1, y: -r * 0.92 },
          { x: -r * 1.16, y: -r * 0.78 },
          { x: -r * 0.88, y: -r * 0.42 },
        ],
        true,
      );
      const finBot = Skia.Path.Polygon(
        [
          { x: -r * 0.1, y: r * 0.92 },
          { x: -r * 1.16, y: r * 0.78 },
          { x: -r * 0.88, y: r * 0.42 },
        ],
        true,
      );
      canvas.drawPath(finTop, this.setFill(FRACTURE_PALETTE.enemyPlateDark));
      canvas.drawPath(finTop, this.setStroke(FRACTURE_PALETTE.inkDark, 1.5));
      canvas.drawPath(finBot, this.setFill(FRACTURE_PALETTE.enemyPlateDark));
      canvas.drawPath(finBot, this.setStroke(FRACTURE_PALETTE.inkDark, 1.5));

      const topTone =
        waveTier >= 3
          ? FRACTURE_PALETTE.enemyDroneTopElite
          : waveTier >= 1
            ? FRACTURE_PALETTE.enemyDroneTopMid
            : FRACTURE_PALETTE.enemyDroneTop;
      const body = Skia.Path.Polygon(getEnemySilhouettePoints('drone', r), true);
      canvas.drawPath(
        body,
        this.setLinearFill(
          { x: -r * 0.5, y: -r },
          { x: r * 0.6, y: r },
          hullColors(topTone, FRACTURE_PALETTE.enemyBody, FRACTURE_PALETTE.enemyPlateDark),
          [0, 0.52, 1],
        ),
      );
      canvas.drawPath(body, this.setStroke(strokeColor, 2.1));

      if (e.hitFlash <= 0) {
        const dorsal = Skia.Path.Polygon(
          [
            { x: r * 0.72, y: 0 },
            { x: -r * 0.12, y: -r * 0.34 },
            { x: -r * 0.52, y: -r * 0.2 },
            { x: -r * 0.52, y: r * 0.2 },
            { x: -r * 0.12, y: r * 0.34 },
          ],
          true,
        );
        canvas.drawPath(dorsal, this.setFill(FRACTURE_PALETTE.enemyDroneTopMid));
        canvas.drawPath(dorsal, this.setStroke(FRACTURE_PALETTE.seamDark, 1.1));

        canvas.drawPath(
          Skia.Path.Polygon(
            [
              { x: r + 3, y: 0 },
              { x: r * 0.24, y: -r * 0.5 },
              { x: -r * 0.28, y: -r * 0.96 },
            ],
            false,
          ),
          this.setStroke(waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke, 1.5, waveTier >= 2 ? 0.85 : 0.62),
        );
        const wingAccent = waveTier >= 1 ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.rust;
        canvas.drawPath(
          Skia.Path.Polygon(
            [
              { x: -r * 0.18, y: -r * 0.84 },
              { x: -r * 0.45, y: -r * 0.72 },
              { x: -r * 0.38, y: -r * 0.44 },
              { x: -r * 0.12, y: -r * 0.56 },
            ],
            true,
          ),
          this.setFill(wingAccent),
        );
        canvas.drawPath(
          Skia.Path.Polygon(
            [
              { x: -r * 0.18, y: r * 0.84 },
              { x: -r * 0.45, y: r * 0.72 },
              { x: -r * 0.38, y: r * 0.44 },
              { x: -r * 0.12, y: r * 0.56 },
            ],
            true,
          ),
          this.setFill(wingAccent),
        );
      }

      const engaged = Boolean(e.hasAttackToken) || e.state === 'telegraph' || e.state === 'attack';
      const eyePulse = sim.reducedMotion
        ? engaged
          ? 1
          : 0.82
        : engaged
          ? 0.72 + Math.sin(sim.tickCount * 0.58 + e.id * 1.7) * 0.28
          : 0.68 + Math.sin(sim.tickCount * 0.18 + e.id) * 0.2;
      const glowR = engaged ? 11.5 : 7.5;
      canvas.drawCircle(
        r * 0.24,
        0,
        glowR,
        this.setRadialFill(
          { x: r * 0.24, y: 0 },
          glowR,
          [engaged ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot, engaged ? FRACTURE_PALETTE.threatPulse : FRACTURE_PALETTE.amber, 'rgba(234, 88, 12, 0)'],
          [0, 0.5, 1],
          eyePulse,
        ),
      );
      canvas.drawRect(
        Skia.XYWHRect(r * 0.15, engaged ? -3.1 : -2.6, engaged ? 6.2 : 5.2, engaged ? 6.2 : 5.2),
        this.setFill(engaged ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot),
      );
    } else if (e.role === 'turret') {
      const isTelegraph = e.state === 'telegraph';
      const isAttack = e.state === 'attack';
      const recoil = isAttack ? -3.5 : 0;
      for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
        canvas.save();
        canvas.rotate(ang * RAD_TO_DEG, 0, 0);
        canvas.drawRect(Skia.XYWHRect(r * 0.52, -4.5, r * 0.62, 9), this.setFill(FRACTURE_PALETTE.enemySteelDark));
        canvas.drawRect(Skia.XYWHRect(r * 0.52, -4.5, r * 0.62, 9), this.setStroke(FRACTURE_PALETTE.inkDark, 1.8));
        this.drawRivet(canvas, r * 0.96, 0, 1.3);
        canvas.restore();
      }
      const oct = Skia.Path.Polygon(getRegularPolygonPoints(8, r * 1.04, Math.PI / 8), true);
      canvas.drawPath(oct, this.setFill(FRACTURE_PALETTE.enemyPlateMid));
      canvas.drawPath(oct, this.setStroke(FRACTURE_PALETTE.inkDark, 2));

      const barrelLen = r + 14;
      for (const by of [-8.2, 8.2]) {
        const bx = 2 + recoil;
        canvas.drawRect(
          Skia.XYWHRect(bx, by - 3.6, barrelLen, 7.2),
          this.setLinearFill(
            { x: bx, y: by - 4 },
            { x: bx + barrelLen, y: by + 4 },
            hullColors(FRACTURE_PALETTE.enemyPlateTop, FRACTURE_PALETTE.enemyPlateMid, FRACTURE_PALETTE.enemyPlateDark),
            [0, 0.52, 1],
          ),
        );
        canvas.drawRect(Skia.XYWHRect(bx, by - 3.6, barrelLen, 7.2), this.setStroke(FRACTURE_PALETTE.inkDark, 1.6));
        const ringCol = isTelegraph || isAttack ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
        canvas.drawRect(Skia.XYWHRect(bx + 7, by - 4, 3.2, 8), this.setFill(ringCol));
        canvas.drawRect(Skia.XYWHRect(bx + 13, by - 4, 2.8, 8), this.setFill(ringCol));
        canvas.drawRect(Skia.XYWHRect(bx + barrelLen - 4, by - 4.6, 5.5, 9.2), this.setFill(FRACTURE_PALETTE.enemyCavityDark));
        if (isTelegraph || isAttack) {
          const mgR = isAttack ? 12 : 9;
          canvas.drawCircle(
            bx + barrelLen + 2,
            by,
            mgR,
            this.setRadialFill({ x: bx + barrelLen + 2, y: by }, mgR, [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, 'rgba(245, 158, 11, 0)'], [0, 0.45, 1]),
          );
        }
      }

      // Tambores laterales de munición
      canvas.drawRect(Skia.XYWHRect(-r * 0.62, -r * 1.12, r * 0.88, 6.5), this.setFill(FRACTURE_PALETTE.enemyHeavy));
      canvas.drawRect(Skia.XYWHRect(-r * 0.62, r * 1.12 - 6.5, r * 0.88, 6.5), this.setFill(FRACTURE_PALETTE.enemyHeavy));

      const cr = r * 0.94;
      const dome = Skia.Path.Polygon(getEnemySilhouettePoints('turret', r), true);
      const cTop = waveTier >= 3 ? FRACTURE_PALETTE.enemyTurretTopElite : FRACTURE_PALETTE.enemyTurretTop;
      canvas.drawPath(
        dome,
        this.setLinearFill({ x: -r * 0.5, y: -r }, { x: r * 0.6, y: r }, hullColors(cTop, FRACTURE_PALETTE.enemyHeavy, FRACTURE_PALETTE.enemyPlateDark), [0, 0.52, 1]),
      );
      canvas.drawPath(dome, this.setStroke(strokeColor, 2.3));

      if (e.hitFlash <= 0) {
        if (isTelegraph || isAttack) {
          this.drawHazardStripes(canvas, -cr + 2, -cr + 4, 6, cr * 2 - 8, FRACTURE_PALETTE.amber, FRACTURE_PALETTE.hazardDark, 3.5);
        }
        canvas.drawLine(-cr + 5, -cr + 2, cr - 5, -cr + 2, this.setStroke(waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke, 1.6, waveTier >= 2 ? 0.78 : 0.48));
        const rv = cr - 5;
        this.drawRivet(canvas, -rv + 4, -rv);
        this.drawRivet(canvas, rv, -rv);
        this.drawRivet(canvas, -rv + 4, rv);
        this.drawRivet(canvas, rv, rv);
      }

      canvas.drawCircle(
        0,
        0,
        15,
        this.setRadialFill({ x: 0, y: 0 }, 15, [isTelegraph ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot, isTelegraph ? FRACTURE_PALETTE.amber : 'rgba(234, 88, 12, 0.65)', 'rgba(234, 88, 12, 0)'], [0, 0.5, 1]),
      );
      canvas.drawCircle(0, 0, 8.2, this.setFill(FRACTURE_PALETTE.enemyPlateDark));
      canvas.drawCircle(0, 0, 8.2, this.setStroke(FRACTURE_PALETTE.amber, 1.4));
      canvas.save();
      canvas.rotate((sim.reducedMotion ? 0 : sim.tickCount * (isTelegraph ? 0.24 : 0.055)) * RAD_TO_DEG, 0, 0);
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 * i) / 3;
        canvas.drawLine(0, 0, Math.cos(a) * 6.5, Math.sin(a) * 6.5, this.setStroke(isTelegraph ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot, 1.8));
      }
      canvas.restore();
      canvas.drawCircle(0, 0, 3.2, this.setFill(isTelegraph ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.rust));
    } else if (e.role === 'rammer') {
      const charging = e.state === 'attack';
      const telegraph = e.state === 'telegraph';
      if (charging || telegraph) {
        const fLen = charging ? 16 + (sim.reducedMotion ? 4 : (sim.tickCount % 4) * 3.5) : 9;
        for (const ey of [-r * 0.42, r * 0.42]) {
          canvas.drawPath(
            Skia.Path.Polygon(
              [
                { x: -r * 0.98, y: ey - 3.8 },
                { x: -r * 0.98 - fLen, y: ey },
                { x: -r * 0.98, y: ey + 3.8 },
              ],
              true,
            ),
            this.setLinearFill({ x: -r * 0.98, y: ey }, { x: -r * 0.98 - fLen, y: ey }, [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.rust, 'rgba(220, 38, 38, 0)'], [0, 0.35, 0.75, 1]),
          );
        }
      }
      // Orugas animadas
      for (const ty of [-r * 0.98, r * 0.98 - 6]) {
        canvas.drawRect(Skia.XYWHRect(-r * 0.92, ty, r * 1.48, 6), this.setFill(FRACTURE_PALETTE.treadBase));
        canvas.drawRect(Skia.XYWHRect(-r * 0.92, ty, r * 1.48, 6), this.setStroke(FRACTURE_PALETTE.inkDark, 1.5));
        const treadOff = sim.reducedMotion ? 0 : (sim.tickCount * (charging ? 1.8 : 0.45)) % 6;
        const linkPaint = this.setFill(FRACTURE_PALETTE.treadLink);
        for (let tx = -r * 0.88 + treadOff; tx < r * 0.5; tx += 6) {
          canvas.drawRect(Skia.XYWHRect(tx, ty + 1, 2.2, 4), linkPaint);
        }
      }
      // Pistones laterales
      const pistonCol = charging ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.trimSteel;
      canvas.drawRect(Skia.XYWHRect(r * 0.05, -r * 0.78, r * 0.55, 3), this.setFill(pistonCol));
      canvas.drawRect(Skia.XYWHRect(r * 0.05, r * 0.78 - 3, r * 0.55, 3), this.setFill(pistonCol));

      const hull = Skia.Path.Polygon(
        [
          { x: r * 0.72, y: -r * 0.74 },
          { x: r * 0.4, y: -r * 0.82 },
          { x: -r * 1.0, y: -r * 0.72 },
          { x: -r * 1.12, y: -r * 0.3 },
          { x: -r * 0.9, y: 0 },
          { x: -r * 1.12, y: r * 0.3 },
          { x: -r * 1.0, y: r * 0.72 },
          { x: r * 0.4, y: r * 0.82 },
          { x: r * 0.72, y: r * 0.74 },
        ],
        true,
      );
      canvas.drawPath(
        hull,
        this.setLinearFill(
          { x: -r * 0.5, y: -r },
          { x: r * 0.6, y: r },
          hullColors(waveTier >= 3 ? FRACTURE_PALETTE.enemyRammerTopElite : FRACTURE_PALETTE.enemyRammerTop, FRACTURE_PALETTE.enemyBody, FRACTURE_PALETTE.enemyPlateDark),
          [0, 0.52, 1],
        ),
      );
      canvas.drawPath(hull, this.setStroke(strokeColor, 2.3));

      // Pala / ariete soldado en V
      const plow = Skia.Path.Polygon(
        [
          { x: r + 13, y: 0 },
          { x: r * 0.34, y: -r * 0.96 },
          { x: r * 0.14, y: -r * 0.72 },
          { x: r * 0.7, y: 0 },
          { x: r * 0.14, y: r * 0.72 },
          { x: r * 0.34, y: r * 0.96 },
        ],
        true,
      );
      canvas.drawPath(
        plow,
        this.setLinearFill(
          { x: r * 0.35, y: -r },
          { x: r + 13, y: r },
          charging || e.hitFlash > 0
            ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.rust]
            : [FRACTURE_PALETTE.trimSteel, FRACTURE_PALETTE.enemyPlowMid, FRACTURE_PALETTE.enemySteelDark],
          [0, 0.45, 1],
        ),
      );
      canvas.drawPath(plow, this.setStroke(FRACTURE_PALETTE.inkDark, 2.2));
      const edgePaint = this.setStroke(charging || telegraph ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke, charging ? 2.8 : 1.8, charging || telegraph ? 1 : 0.72);
      canvas.drawLine(r + 12, 0, r * 0.36, -r * 0.9, edgePaint);
      canvas.drawLine(r + 12, 0, r * 0.36, r * 0.9, edgePaint);

      if (e.hitFlash <= 0) {
        if (telegraph || charging) {
          this.drawHazardStripes(canvas, -r * 0.82, -r * 0.42, 7, r * 0.84, FRACTURE_PALETTE.amber, FRACTURE_PALETTE.hazardDark, 3.2);
        }
        canvas.drawRect(Skia.XYWHRect(-r * 0.25, -r * 0.38, r * 0.45, r * 0.76), this.setFill(FRACTURE_PALETTE.enemyCavityDark));
        const grillPaint = this.setFill(charging ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust);
        for (let gy = -r * 0.28; gy <= r * 0.28; gy += 4.6) {
          canvas.drawRect(Skia.XYWHRect(-r * 0.2, gy - 1, r * 0.35, 2.2), grillPaint);
        }
        canvas.drawRect(Skia.XYWHRect(r * 0.32, -5.5, 4.2, 11), this.setFill(charging ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amber));
        this.drawRivet(canvas, -r * 0.48, -r * 0.56);
        this.drawRivet(canvas, -r * 0.48, r * 0.56);
      }
    } else if (e.role === 'miner') {
      const deploying = e.state === 'telegraph';
      const doorOffset = deploying ? 4.5 : 0;
      canvas.drawRect(Skia.XYWHRect(-r - 3, -9 - doorOffset, 7, 7), this.setFill(FRACTURE_PALETTE.enemySteelDark));
      canvas.drawRect(Skia.XYWHRect(-r - 3, 2 + doorOffset, 7, 7), this.setFill(FRACTURE_PALETTE.enemySteelDark));
      if (deploying) {
        canvas.drawRect(Skia.XYWHRect(-r - 2, -4, 6, 8), this.setFill(FRACTURE_PALETTE.amberHot));
      }

      const hex = Skia.Path.Polygon(getEnemySilhouettePoints('miner', r), true);
      canvas.drawPath(
        hex,
        this.setLinearFill({ x: -r * 0.5, y: -r }, { x: r * 0.6, y: r }, hullColors(FRACTURE_PALETTE.enemyMinerTop, FRACTURE_PALETTE.enemyBody, FRACTURE_PALETTE.enemyPlateDark), [0, 0.52, 1]),
      );
      canvas.drawPath(hex, this.setStroke(strokeColor, 2.4));

      if (e.hitFlash <= 0) {
        const beaconIdx = sim.reducedMotion ? 0 : Math.floor(sim.tickCount / 10) % 3;
        for (let i = 0; i < 3; i++) {
          const ba = (Math.PI * 2 * i) / 3 + Math.PI / 6;
          const lit = deploying || i === beaconIdx;
          canvas.drawCircle(
            Math.cos(ba) * r * 0.84,
            Math.sin(ba) * r * 0.84,
            lit ? 2.6 : 1.9,
            this.setFill(lit ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.enemyBeaconDim),
          );
        }
        if (deploying || e.state === 'attack') {
          this.drawHazardStripes(canvas, r * 0.42, -r * 0.34, 5, r * 0.68, FRACTURE_PALETTE.amber, FRACTURE_PALETTE.hazardDark, 3.2);
        }
        this.drawArcStroke(canvas, 0, 0, r * 0.9, Math.PI * 0.82, Math.PI * 1.58, waveTier >= 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke, 1.5, waveTier >= 2 ? 0.72 : 0.45, 10);
      }

      canvas.drawCircle(0, 0, r * 0.58, this.setFill(FRACTURE_PALETTE.enemyCavityDark));
      canvas.drawCircle(0, 0, r * 0.58, this.setStroke(FRACTURE_PALETTE.enemyPlowMid, 1.8));
      canvas.save();
      canvas.rotate((sim.reducedMotion ? 0 : sim.tickCount * (deploying ? 0.12 : 0.028)) * RAD_TO_DEG, 0, 0);
      for (let m = 0; m < 4; m++) {
        const ma = (Math.PI * 2 * m) / 4;
        const mx = Math.cos(ma) * r * 0.3;
        const my = Math.sin(ma) * r * 0.3;
        canvas.drawCircle(mx, my, 3.6, this.setFill(FRACTURE_PALETTE.enemyBody));
        canvas.drawCircle(mx, my, 1.5, this.setFill(deploying ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber));
      }
      canvas.restore();
    } else if (e.role === 'shield') {
      const halfArc = getShieldHalfArc(e.shieldArc ?? DEFAULT_SHIELD_ARC);
      const bracing = e.state === 'telegraph';
      canvas.drawRect(Skia.XYWHRect(-r * 0.96, -r * 0.92, r * 1.5, 6), this.setFill(FRACTURE_PALETTE.treadBase));
      canvas.drawRect(Skia.XYWHRect(-r * 0.96, r * 0.92 - 6, r * 1.5, 6), this.setFill(FRACTURE_PALETTE.treadBase));

      const body = Skia.Path.Polygon(
        [
          { x: r * 0.86, y: -r * 0.82 },
          { x: r * 0.86, y: r * 0.82 },
          { x: -r * 0.68, y: r * 0.72 },
          { x: -r * 1.02, y: r * 0.44 },
          { x: -r * 1.02, y: -r * 0.44 },
          { x: -r * 0.68, y: -r * 0.72 },
        ],
        true,
      );
      canvas.drawPath(
        body,
        this.setLinearFill({ x: -r * 0.5, y: -r }, { x: r * 0.6, y: r }, hullColors(FRACTURE_PALETTE.enemyShieldTop, FRACTURE_PALETTE.enemyHeavy, FRACTURE_PALETTE.enemyPlateDark), [0, 0.52, 1]),
      );
      canvas.drawPath(body, this.setStroke(strokeColor, 2.4));

      if (e.hitFlash <= 0) {
        canvas.drawLine(-r * 0.2, -r * 0.72, -r * 0.2, r * 0.72, this.setStroke(FRACTURE_PALETTE.seamDark, 1.4));
        this.drawRivet(canvas, r * 0.42, -r * 0.56);
        this.drawRivet(canvas, r * 0.42, r * 0.56);
        this.drawRivet(canvas, -r * 0.52, -r * 0.48);
        this.drawRivet(canvas, -r * 0.52, r * 0.48);
        canvas.drawLine(r * 0.5, -r * 0.46, r + 2, -r * 0.58, this.setStroke(FRACTURE_PALETTE.trimSteel, 3));
        canvas.drawLine(r * 0.5, r * 0.46, r + 2, r * 0.58, this.setStroke(FRACTURE_PALETTE.trimSteel, 3));
      }

      // Reactor trasero CIAN expuesto (señal inequívoca de flanqueo)
      const corePulse = sim.reducedMotion ? 1 : 0.85 + Math.sin(sim.tickCount * 0.22 + e.id) * 0.15;
      canvas.drawCircle(
        -r * 0.96,
        0,
        14 * corePulse,
        this.setRadialFill({ x: -r * 0.96, y: 0 }, 14 * corePulse, [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.cyanCore, 'rgba(34, 211, 238, 0.55)', 'rgba(34, 211, 238, 0)'], [0, 0.35, 0.7, 1]),
      );
      canvas.drawRect(Skia.XYWHRect(-r - 2.5, -6, 6.5, 12), this.setFill(FRACTURE_PALETTE.cyanCore));
      canvas.drawRect(Skia.XYWHRect(-r - 2.5, -6, 6.5, 12), this.setStroke(FRACTURE_PALETTE.inkDark, 1.5));

      // Escudo frontal balístico multicapa curvo
      const sr = r + 7;
      this.drawArcStroke(canvas, 0, 0, sr, -halfArc, halfArc, FRACTURE_PALETTE.inkDark, 11, 1, 14);
      this.drawArcStroke(
        canvas,
        0,
        0,
        sr,
        -halfArc + 0.03,
        halfArc - 0.03,
        bracing ? FRACTURE_PALETTE.amberHot : waveTier >= 2 ? FRACTURE_PALETTE.trimSteelLight : FRACTURE_PALETTE.trimSteel,
        6.5,
        1,
        14,
      );
      this.drawArcStroke(
        canvas,
        0,
        0,
        sr + 2.2,
        -halfArc * 0.72,
        halfArc * 0.72,
        bracing ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amber,
        bracing ? 2.8 : 2,
        1,
        10,
      );
      canvas.drawRect(Skia.XYWHRect(sr - 2.5, -4, 5.5, 8), this.setFill(bracing ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot));

      // Onda expansiva sincronizada con shieldDeflect
      const waveFX = this.shieldDeflectFX.find((w) => w.enemyId === e.id);
      if (waveFX) {
        const prog = 1 - waveFX.life / Math.max(0.01, waveFX.maxLife);
        const waveAlpha = sim.reducedMotion ? 0.8 : 1 - prog;
        const spread = sim.reducedMotion ? halfArc * 0.6 : 0.22 + prog * (halfArc * 0.9);
        const wr = sr + (sim.reducedMotion ? 5 : 4 + prog * 18);
        this.drawArcStroke(canvas, 0, 0, wr, waveFX.angle - spread, waveFX.angle + spread, FRACTURE_PALETTE.cyanCore, sim.reducedMotion ? 3.5 : 4.2 * (1 - prog) + 1.2, waveAlpha, 12);
        const ix = Math.cos(waveFX.angle) * (sr + 3);
        const iy = Math.sin(waveFX.angle) * (sr + 3);
        const igR = sim.reducedMotion ? 10 : 8 + prog * 12;
        canvas.drawCircle(
          ix,
          iy,
          igR,
          this.setRadialFill({ x: ix, y: iy }, igR, [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.cyan, 'rgba(34, 211, 238, 0)'], [0, 0.45, 1], waveAlpha),
        );
      }
    } else if (e.role === 'repairer') {
      const healing = e.state === 'attack' || e.state === 'telegraph';
      const body = Skia.Path.Polygon(getEnemySilhouettePoints('repairer', r), true);
      canvas.drawPath(
        body,
        this.setLinearFill({ x: -r * 0.5, y: -r }, { x: r * 0.6, y: r }, hullColors('#2D594B', '#1B3A31', '#0E1F1A'), [0, 0.52, 1]),
      );
      canvas.drawPath(body, this.setStroke(strokeColor, 2.2));
      if (e.hitFlash <= 0) {
        const crossCol = healing ? '#6EE7B7' : '#3DDC97';
        canvas.drawRect(Skia.XYWHRect(-r * 0.42, -2.5, r * 0.84, 5), this.setFill(crossCol));
        canvas.drawRect(Skia.XYWHRect(-2.5, -r * 0.42, 5, r * 0.84), this.setFill(crossCol));
        if (healing) {
          const pulse = sim.reducedMotion ? 0.8 : 0.65 + Math.sin(sim.tickCount * 0.35 + e.id) * 0.3;
          canvas.drawCircle(0, 0, r + 5, this.setStroke('#6EE7B7', 1.8, pulse));
        }
      }
    } else if (e.role === 'hunter') {
      const lunging = e.state === 'attack';
      const telegraph = e.state === 'telegraph';
      const plumeLen = lunging ? 18 : telegraph ? 10 : 6;
      const plume = Skia.Path.Polygon(
        [
          { x: -r * 0.9, y: -4 },
          { x: -r * 0.9 - plumeLen, y: 0 },
          { x: -r * 0.9, y: 4 },
        ],
        true,
      );
      canvas.drawPath(plume, this.setFill(telegraph || lunging ? '#FF633D' : FRACTURE_PALETTE.amberHot));
      const topTone = waveTier >= 3 ? '#5E3843' : '#452831';
      const body = Skia.Path.Polygon(getEnemySilhouettePoints('hunter', r), true);
      canvas.drawPath(
        body,
        this.setLinearFill({ x: -r * 0.5, y: -r }, { x: r * 0.6, y: r }, hullColors(topTone, '#2A191F', '#140C0F'), [0, 0.52, 1]),
      );
      canvas.drawPath(body, this.setStroke(strokeColor, 2.2));
      if (e.hitFlash <= 0) {
        const stripeCol = telegraph || lunging ? '#FF633D' : FRACTURE_PALETTE.amberHot;
        canvas.drawLine(r * 1.25, -r * 0.22, r * 0.56, -r * 0.92, this.setStroke(stripeCol, 2));
        canvas.drawLine(r * 1.25, r * 0.22, r * 0.56, r * 0.92, this.setStroke(stripeCol, 2));
        const pulse = sim.reducedMotion ? 1 : 0.78 + Math.sin(sim.tickCount * 0.4 + e.id) * 0.22;
        canvas.drawCircle(r * 0.32, 0, 3.6, this.setFill(telegraph || lunging ? '#FFFFFF' : '#FF633D', pulse));
      }
    } else {
      // Artillery
      const charging = e.state === 'telegraph';
      const progress = charging ? 1 - clamp(e.stateTimer / Math.max(0.01, e.telegraphDuration), 0, 1) : 0;
      for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
        canvas.save();
        canvas.rotate(a * RAD_TO_DEG, 0, 0);
        canvas.drawRect(Skia.XYWHRect(r * 0.65, -4.2, r * 0.52, 8.4), this.setFill(FRACTURE_PALETTE.enemySteelDark));
        canvas.drawRect(Skia.XYWHRect(r * 0.65, -4.2, r * 0.52, 8.4), this.setStroke(FRACTURE_PALETTE.inkDark, 1.5));
        canvas.drawRect(Skia.XYWHRect(r * 1.02, -3, 2.5, 6), this.setFill(FRACTURE_PALETTE.amber));
        canvas.restore();
      }
      canvas.drawCircle(
        0,
        0,
        r,
        this.setRadialFill(
          { x: -r * 0.3, y: -r * 0.3 },
          r * 1.1,
          e.hitFlash > 0
            ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amber]
            : [waveTier >= 3 ? FRACTURE_PALETTE.enemyArtilleryTopElite : FRACTURE_PALETTE.enemyArtilleryTop, FRACTURE_PALETTE.enemyBody, FRACTURE_PALETTE.enemyPlateDark],
          e.hitFlash > 0 ? [0, 1] : [0, 0.65, 1],
        ),
      );
      canvas.drawCircle(0, 0, r, this.setStroke(strokeColor, 2.4));

      if (e.hitFlash <= 0) {
        this.drawArcStroke(canvas, 0, 0, r - 3, Math.PI * 0.85, Math.PI * 1.6, FRACTURE_PALETTE.eliteStroke, 1.4, 0.45, 10);
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + 0.25;
          this.drawRivet(canvas, Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5), 1.3);
        }
        canvas.drawRect(Skia.XYWHRect(-r * 0.82, -9, 7, 18), this.setFill(FRACTURE_PALETTE.enemyPlateDark));
        for (const sy of [-5.5, 0, 5.5]) {
          canvas.drawCircle(-r * 0.65, sy, 2.3, this.setFill(FRACTURE_PALETTE.scrap));
        }
        canvas.save();
        canvas.translate(-3, -r * 0.62);
        canvas.rotate((sim.reducedMotion ? 0 : sim.tickCount * 0.08) * RAD_TO_DEG, 0, 0);
        canvas.drawLine(-4.5, 0, 4.5, 0, this.setStroke(FRACTURE_PALETTE.amberHot, 1.6));
        canvas.drawCircle(0, 0, 1.8, this.setFill(FRACTURE_PALETTE.amber));
        canvas.restore();
      }
      canvas.drawRect(Skia.XYWHRect(-7, -10.5, 16, 4), this.setFill(FRACTURE_PALETTE.trimSteel));
      canvas.drawRect(Skia.XYWHRect(-7, 6.5, 16, 4), this.setFill(FRACTURE_PALETTE.trimSteel));
      const recoil = charging ? -2 * progress : 0;
      canvas.drawRect(
        Skia.XYWHRect(-9 + recoil, -8.5, 24, 17),
        this.setLinearFill({ x: -9 + recoil, y: -8 }, { x: 15 + recoil, y: 8 }, hullColors(FRACTURE_PALETTE.enemyPlateTop, FRACTURE_PALETTE.enemyPlateMid, FRACTURE_PALETTE.enemyPlateDark), [0, 0.52, 1]),
      );
      canvas.drawRect(Skia.XYWHRect(-9 + recoil, -8.5, 24, 17), this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      const collarCol = charging ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
      canvas.drawRect(Skia.XYWHRect(-1 + recoil, -9, 3.5, 18), this.setFill(collarCol));
      canvas.drawRect(Skia.XYWHRect(10 + recoil, -9, 5, 18), this.setFill(collarCol));
      const bx = 15 + recoil;
      canvas.drawRect(Skia.XYWHRect(bx - 2, -5.2, 3, 10.4), this.setFill(charging ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.enemyCavityDark));
      if (charging) {
        const gR = 10 + progress * 10;
        canvas.drawCircle(
          bx + 1,
          0,
          gR,
          this.setRadialFill({ x: bx + 1, y: 0 }, gR, [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, 'rgba(234, 88, 12, 0)'], [0, 0.45, 1]),
        );
      }
    }

    // Daño de batalla progresivo compartido
    this.drawBattleDamageOverlay(canvas, r, hpRatio, sim.tickCount, e.id, sim.reducedMotion);

    // Ventana de aturdimiento
    if (e.state === 'stun') {
      const pulse = sim.reducedMotion ? 0.85 : 0.6 + Math.sin(sim.tickCount * 0.35 + e.id) * 0.35;
      this.drawDashedCircle(canvas, 0, 0, r + 9, FRACTURE_PALETTE.repair, 2.4, [7, 5], sim.reducedMotion ? 0 : -sim.tickCount * 1.4, pulse);
    }

    // Insignia veterana/élite
    if (veteran && e.hitFlash <= 0) {
      const chevronPaint = this.setStroke(elite ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot, elite ? 1.8 : 1.4);
      canvas.drawPath(
        Skia.Path.Polygon([{ x: -4, y: -r * 0.62 }, { x: 0, y: -r * 0.48 }, { x: 4, y: -r * 0.62 }], false),
        chevronPaint,
      );
      if (elite) {
        canvas.drawPath(
          Skia.Path.Polygon([{ x: -4, y: -r * 0.78 }, { x: 0, y: -r * 0.64 }, { x: 4, y: -r * 0.78 }], false),
          chevronPaint,
        );
      }
    }

    canvas.restore();

    // Barra de vida industrial biselada con muescas
    if (e.hp < e.maxHp) {
      const bw = e.role === 'shield' || e.role === 'turret' || e.role === 'artillery' ? 40 : 34;
      const bh = 6;
      const x = e.x - bw / 2;
      const y = e.y - r - 14;
      canvas.drawRect(Skia.XYWHRect(x - 1, y - 1, bw + 2, bh + 2), this.setFill(FRACTURE_UI_TOKENS.bg, 0.9));
      canvas.drawRect(
        Skia.XYWHRect(x - 1, y - 1, bw + 2, bh + 2),
        this.setStroke(waveTier >= 3 ? FRACTURE_PALETTE.eliteStroke : 'rgba(255,255,255,0.2)', 1),
      );
      canvas.drawRect(
        Skia.XYWHRect(x, y, bw * hpRatio, bh),
        this.setLinearFill(
          { x, y },
          { x, y: y + bh },
          hpRatio < 0.35 ? ['#FDBA74', '#DC2626'] : [FRACTURE_PALETTE.eliteStroke, FRACTURE_PALETTE.wallHazard],
        ),
      );
      canvas.drawRect(Skia.XYWHRect(x + bw * 0.33, y, 1, bh), this.setFill(FRACTURE_UI_TOKENS.bg, 0.45));
      canvas.drawRect(Skia.XYWHRect(x + bw * 0.66, y, 1, bh), this.setFill(FRACTURE_UI_TOKENS.bg, 0.45));
      canvas.drawRect(Skia.XYWHRect(x, y, bw * hpRatio, 1.4), this.setFill(FRACTURE_PALETTE.pureWhite, 0.28));
    }
  }

  private drawBoss(canvas: SkCanvas, sim: FractureSimulation): void {
    const b: FractureBossState | null = sim.boss;
    if (!b) return;
    const isVoltaic = b.kind === 'voltaic_guardian';
    const isSlag = b.kind === 'slag_sovereign';
    const sides = getBossSides(b.kind);
    const accent = isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
    const rage = clamp(1 - b.hp / Math.max(1, b.maxHp), 0, 1);
    const beamOffsets = isSlag ? [0, getSlagSecondLaserOffset(rage)] : [0];

    this.drawDynamicShadowAndAO(canvas, b.x, b.y, b.radius * 1.12, 22);

    // Corredor de embestida
    if (b.state === 'telegraph_dash' || b.state === 'dash') {
      const ang = Math.atan2(b.dashTargetY - b.y, b.dashTargetX - b.x);
      const dist = Math.hypot(b.dashTargetX - b.x, b.dashTargetY - b.y);
      canvas.save();
      canvas.translate(b.x, b.y);
      canvas.rotate(ang * RAD_TO_DEG, 0, 0);
      if (b.state === 'telegraph_dash') {
        canvas.drawRect(Skia.XYWHRect(0, -b.radius * 0.78, dist, b.radius * 1.56), this.setFill('rgba(34, 211, 238, 0.14)'));
        canvas.drawRect(Skia.XYWHRect(0, -b.radius * 0.78, dist, b.radius * 1.56), this.setDashedStroke(FRACTURE_PALETTE.cyan, 2.5, [14, 10]));
        this.stroke.setPathEffect(null);
      } else {
        canvas.drawRect(Skia.XYWHRect(-dist * 0.2, -b.radius * 0.72, dist * 0.2, b.radius * 1.44), this.setFill('rgba(103, 232, 249, 0.25)'));
      }
      canvas.restore();
    }

    // Anillo expansivo (duración 0.78s sincronizada con simulation.ts)
    if (b.state === 'shock_ring') {
      const prog = clamp(1 - b.stateTimer / 0.78, 0, 1);
      this.drawDashedCircle(canvas, b.x, b.y, 280, isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.rust, 2, [12, 8]);
      this.drawDashedCircle(
        canvas,
        b.x,
        b.y,
        70 + prog * 210,
        isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot,
        5,
        [16, 10],
      );
    }

    // Telegrafiado o haz láser (doble en Soberano de Escoria Mk-V, recortado contra obstáculos)
    if (b.state === 'telegraph_laser') {
      for (const off of beamOffsets) {
        const ang = b.laserAngle + off;
        const ray = raycastObstacles(b.x, b.y, ang, 960, sim.obstacles, 0);
        canvas.drawLine(
          b.x,
          b.y,
          ray.x,
          ray.y,
          this.setDashedStroke(isVoltaic ? FRACTURE_PALETTE.cyan : b.phase === 3 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber, 3, [18, 12]),
        );
        this.stroke.setPathEffect(null);
        const endA = ang + b.laserSweepDir * 0.42;
        this.drawArcStroke(canvas, b.x, b.y, 92, Math.min(ang, endA), Math.max(ang, endA), accent, 2, 0.55, 10);
      }
    } else if (b.state === 'laser') {
      for (const off of beamOffsets) {
        const ang = b.laserAngle + off;
        const ray = raycastObstacles(b.x, b.y, ang, 960, sim.obstacles, 0);
        const ex = ray.x;
        const ey = ray.y;
        canvas.drawLine(b.x, b.y, ex, ey, this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyan : b.phase === 3 ? FRACTURE_PALETTE.rust : FRACTURE_PALETTE.amber, 34, 0.4));
        canvas.drawLine(b.x, b.y, ex, ey, this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyan : b.phase === 3 ? FRACTURE_PALETTE.rust : FRACTURE_PALETTE.amber, 18));
        canvas.drawLine(b.x, b.y, ex, ey, this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot, 7));
      }
    }

    if (b.transitionFlash > 0) {
      canvas.drawCircle(
        b.x,
        b.y,
        b.radius + 14 + (1 - b.transitionFlash) * 44,
        this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyanCore : b.phase === 3 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber, 5, b.transitionFlash * 0.75),
      );
    }

    canvas.save();
    canvas.translate(b.x, b.y);

    // Chasis principal
    const hullPoly = Skia.Path.Polygon(getRegularPolygonPoints(sides, b.radius, Math.PI / sides), true);
    const hullStops =
      b.hitFlash > 0
        ? [isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot, isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber]
        : isVoltaic
          ? ['#334155', '#18202B', '#0C1118']
          : isSlag
            ? ['#6B4230', '#3B231A', '#1A110E']
            : ['#5A5046', '#332C26', '#1A1613'];
    canvas.drawPath(hullPoly, this.setRadialFill({ x: -14, y: -14 }, b.radius * 1.1, hullStops, b.hitFlash > 0 ? [0, 1] : [0, 0.65, 1]));
    canvas.drawPath(hullPoly, this.setStroke(FRACTURE_PALETTE.inkDark, 3.5));

    // Fresnel arc
    this.drawArcStroke(
      canvas,
      0,
      0,
      b.radius - 3,
      Math.PI * 0.82,
      Math.PI * 1.65,
      isVoltaic ? FRACTURE_PALETTE.cyanCore : b.phase === 3 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.eliteStroke,
      b.phase === 3 ? 3 : 2.2,
      0.72,
      14,
    );

    // Blindaje interior, costillas, placas desprendidas y zócalos quemados
    if (b.hitFlash <= 0) {
      const innerPoly = Skia.Path.Polygon(getRegularPolygonPoints(sides, b.radius * 0.74, Math.PI / sides), true);
      canvas.drawPath(
        innerPoly,
        this.setFill(
          isVoltaic
            ? FRACTURE_PALETTE.bossPlateVoltaicInner
            : isSlag
              ? FRACTURE_PALETTE.bossPlateSlagInner
              : FRACTURE_PALETTE.bossPlateDredgerInner,
        ),
      );
      canvas.drawPath(innerPoly, this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyan : isSlag ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.eliteStroke, 1.6, 0.62));

      const phaseLost = b.phase === 3 ? 3 : b.phase === 2 ? 1 : 0;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides;
        const detached = i < phaseLost * 2 && i % 2 === 0;
        canvas.drawLine(
          Math.cos(a) * b.radius * 0.42,
          Math.sin(a) * b.radius * 0.42,
          Math.cos(a) * b.radius * (detached ? 0.68 : 0.94),
          Math.sin(a) * b.radius * (detached ? 0.68 : 0.94),
          this.setStroke(detached ? FRACTURE_PALETTE.enemyCavityDark : FRACTURE_PALETTE.rivetShadow, 3),
        );
        const vx = Math.cos(a + Math.PI / sides) * b.radius * 0.84;
        const vy = Math.sin(a + Math.PI / sides) * b.radius * 0.84;
        if (detached) {
          canvas.drawCircle(vx, vy, 3.4, this.setFill(FRACTURE_PALETTE.enemyCavityDark));
          canvas.drawCircle(vx, vy, 3.4, this.setStroke(FRACTURE_PALETTE.rust, 1.2));
        } else if (i % 2 === 0) {
          canvas.drawCircle(vx, vy, 2.3, this.setFill(accent));
        } else {
          this.drawRivet(canvas, vx, vy, 2.2);
        }
      }

      for (const node of b.weakNodes) {
        if (!node.destroyed) continue;
        const sx = Math.cos(node.angle) * (b.radius - 2);
        const sy = Math.sin(node.angle) * (b.radius - 2);
        canvas.drawCircle(sx, sy, 8.5, this.setFill(FRACTURE_PALETTE.enemyCavityDark));
        canvas.drawCircle(sx, sy, 8.5, this.setStroke(FRACTURE_PALETTE.rust, 1.6));
      }

      const ventColor = isVoltaic ? FRACTURE_PALETTE.cyanDeep : FRACTURE_PALETTE.rust;
      for (const va of [Math.PI * 0.5, -Math.PI * 0.5]) {
        canvas.save();
        canvas.rotate(va * RAD_TO_DEG, 0, 0);
        canvas.drawRect(Skia.XYWHRect(-10, b.radius * 0.52, 20, 4), this.setFill(ventColor, 0.55));
        canvas.drawRect(Skia.XYWHRect(-7, b.radius * 0.62, 14, 3), this.setFill(ventColor, 0.55));
        canvas.restore();
      }
    }

    // Grietas estructurales en fases 2 y 3
    if (b.phase >= 2) {
      const crackCount = b.phase === 3 ? 6 : 3;
      const crackPaint = this.setStroke(isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot, b.phase === 3 ? 2.6 : 1.8);
      for (let i = 0; i < crackCount; i++) {
        const ca = (Math.PI * 2 * i) / crackCount + 0.35;
        canvas.drawPath(
          Skia.Path.Polygon(
            [
              { x: Math.cos(ca) * 14, y: Math.sin(ca) * 14 },
              { x: Math.cos(ca + 0.14) * b.radius * 0.56, y: Math.sin(ca + 0.14) * b.radius * 0.56 },
              { x: Math.cos(ca - 0.08) * b.radius * 0.92, y: Math.sin(ca - 0.08) * b.radius * 0.92 },
            ],
            false,
          ),
          crackPaint,
        );
      }
    }

    // Nodos débiles o placas orbitales
    if (b.weakNodes.length > 0) {
      for (const node of b.weakNodes) {
        if (node.destroyed) continue;
        const nx = Math.cos(node.angle) * (b.radius + 14);
        const ny = Math.sin(node.angle) * (b.radius + 14);
        canvas.drawCircle(nx, ny, 11, this.setFill(node.hitFlash > 0 ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot));
        canvas.drawCircle(nx, ny, 11, this.setStroke(FRACTURE_PALETTE.inkDark, 2.2));
        const ratio = Math.max(0, node.hp / Math.max(1, node.maxHp));
        canvas.drawRect(Skia.XYWHRect(nx - 12, ny - 18, 24, 4), this.setFill(FRACTURE_PALETTE.inkDark));
        canvas.drawRect(Skia.XYWHRect(nx - 11, ny - 17, 22 * ratio, 2), this.setFill(FRACTURE_PALETTE.amber));
      }
    } else {
      const rot = sim.tickCount * (b.phase === 1 ? 0.025 : 0.04);
      for (let i = 0; i < b.weakNodesActive; i++) {
        const a = rot + i * Math.PI;
        this.drawArcStroke(canvas, 0, 0, b.radius + 9, a - 0.62, a + 0.62, accent, 7, 1, 10);
        this.drawArcStroke(canvas, 0, 0, b.radius + 12.5, a - 0.62, a + 0.62, FRACTURE_PALETTE.inkDark, 1.6, 1, 10);
      }
    }

    // Núcleo energético SSS
    const corePulse = sim.reducedMotion ? 1 : 1 + Math.sin(sim.tickCount * (b.phase === 3 ? 0.34 : 0.14)) * 0.12;
    const coreR = (b.phase === 3 ? 26 : 19) * corePulse;
    canvas.drawCircle(
      0,
      0,
      coreR * 1.9,
      this.setRadialFill(
        { x: 0, y: 0 },
        coreR * 1.9,
        isVoltaic
          ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.cyanCore, 'rgba(34, 211, 238, 0.55)', 'rgba(34, 211, 238, 0)']
          : b.phase === 3
            ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, 'rgba(234, 88, 12, 0.6)', 'rgba(234, 88, 12, 0)']
            : [FRACTURE_PALETTE.amberHot, 'rgba(245, 158, 11, 0.48)', 'rgba(245, 158, 11, 0)'],
        isVoltaic || b.phase === 3 ? [0, 0.32, 0.68, 1] : [0, 0.5, 1],
      ),
    );
    canvas.drawCircle(0, 0, b.phase === 3 ? 15 : 12, this.setFill(isVoltaic ? FRACTURE_PALETTE.cyanCore : b.phase === 3 ? FRACTURE_PALETTE.pureWhite : FRACTURE_PALETTE.amberHot));
    canvas.drawCircle(0, 0, b.phase === 3 ? 15 : 12, this.setStroke(FRACTURE_PALETTE.inkDark, 2));

    // Emisores frontales del láser
    for (const off of beamOffsets) {
      canvas.save();
      canvas.rotate((b.laserAngle + off) * RAD_TO_DEG, 0, 0);
      canvas.drawRect(
        Skia.XYWHRect(b.radius - 10, -7, 16, 14),
        this.setFill(isVoltaic ? FRACTURE_PALETTE.cyan : b.state === 'laser' || b.state === 'telegraph_laser' ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust),
      );
      canvas.drawRect(Skia.XYWHRect(b.radius - 10, -7, 16, 14), this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.restore();
    }

    canvas.restore();
  }

  private drawGhost(canvas: SkCanvas, sim: FractureSimulation): void {
    const g = sim.ghostState;
    if (!g) return;
    const r = sim.player.radius;
    const ghostChassis: ChassisId = g.chassisId ?? sim.player.chassis.id;
    const path = Skia.Path.Polygon(getChassisSilhouettePoints(ghostChassis, r), true);

    canvas.save();
    canvas.translate(g.x, g.y);
    canvas.rotate(g.angle * RAD_TO_DEG, 0, 0);
    canvas.drawPath(path, this.setFill('rgba(34, 211, 238, 0.14)'));
    canvas.drawPath(path, this.setDashedStroke(g.isTurbo ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan, 1.8, [5, 4], 0, 0.55));
    this.stroke.setPathEffect(null);
    canvas.restore();
  }

  private drawPlayer(canvas: SkCanvas, sim: FractureSimulation): void {
    const p = sim.player;
    const hpRatio = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
    const bounce = this.getBlastLightBounce(sim, p.x, p.y);
    const playerSpeed = Math.hypot(p.vx, p.vy);
    const livery = getLiveryStyle(this.equippedCosmetics.livery);
    const useCustomLivery = this.equippedCosmetics.livery !== 'industrial';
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

    // Señal diegética discreta de calidad de derrape (sin añadir ruido al HUD)
    if (sim.driftQuality === 'stable' || sim.driftQuality === 'excellent') {
      const isExc = sim.driftQuality === 'excellent';
      const spread = isExc ? 1.15 : 0.82;
      const pts = sampleArcPoints(p.x, p.y, p.radius + 9, p.angle + Math.PI - spread, p.angle + Math.PI + spread, 12);
      if (pts.length > 1) {
        const pulse = sim.reducedMotion ? 1 : 0.85 + Math.sin(sim.tickCount * 0.25) * 0.15;
        canvas.drawPath(
          Skia.Path.Polygon(pts, false),
          this.setStroke(
            isExc ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot,
            isExc ? 2.6 : 1.9,
            (isExc ? 0.65 : 0.42) * pulse,
          ),
        );
      }
    }

    // Arcos breves direccionales de Near Miss (rama estática si reducedMotion === true)
    if (sim.nearMissArcs.length > 0) {
      for (const arc of sim.nearMissArcs) {
        const lifeRatio = clamp(arc.life / Math.max(0.01, arc.maxLife), 0, 1);
        const expand = sim.reducedMotion ? 0 : (1 - lifeRatio) * 14;
        const pts = sampleArcPoints(
          p.x,
          p.y,
          p.radius + 14 + expand,
          arc.angle - 0.55,
          arc.angle + 0.55,
          10,
        );
        if (pts.length > 1) {
          canvas.drawPath(
            Skia.Path.Polygon(pts, false),
            this.setStroke(
              FRACTURE_PALETTE.cyanCore,
              2.6 * (sim.reducedMotion ? 1 : 0.6 + lifeRatio * 0.6),
              (sim.reducedMotion ? 0.72 : 0.9) * lifeRatio,
            ),
          );
        }
      }
    }

    this.drawDynamicShadowAndAO(canvas, p.x, p.y, p.radius * 1.08, 12, p.vx, p.vy, p.isDrifting);

    const chassisPts = getChassisSilhouettePoints(p.chassis.id, p.radius);
    const chassisPath = Skia.Path.Polygon(chassisPts, true);

    // Motion blur en turbo / derrape de alta velocidad
    if (!sim.reducedMotion && (p.isTurbo || (p.isDrifting && playerSpeed > 235)) && playerSpeed > 180) {
      const blurCol = p.isTurbo ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
      for (const ghost of [
        { scale: 0.042, alpha: 0.14 },
        { scale: 0.021, alpha: 0.24 },
      ]) {
        canvas.save();
        canvas.translate(p.x - p.vx * ghost.scale, p.y - p.vy * ghost.scale);
        canvas.rotate(p.angle * RAD_TO_DEG, 0, 0);
        canvas.drawPath(chassisPath, this.setFill(blurCol, ghost.alpha));
        canvas.restore();
      }
    }

    canvas.save();
    canvas.translate(p.x, p.y);

    // Chasis principal
    canvas.save();
    canvas.rotate(p.angle * RAD_TO_DEG, 0, 0);

    // Ruedas/orugas con banda de rodadura animada según velocidad
    const treadPhase = sim.reducedMotion ? 0 : ((this.wheelTravel % 6) + 6) % 6;
    const drawWheel = (x: number, y: number, w: number, h: number) => {
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), this.setFill(FRACTURE_PALETTE.treadBase));
      canvas.drawRect(Skia.XYWHRect(x, y, w, h), this.setStroke(FRACTURE_PALETTE.inkDark, 1.2));
      const linkPaint = this.setFill(FRACTURE_PALETTE.treadLink);
      for (let tx = x + treadPhase; tx < x + w - 1; tx += 6) {
        canvas.drawRect(Skia.XYWHRect(tx, y + 1, 2.2, Math.max(2, h - 2)), linkPaint);
      }
    };
    const wx = p.radius * 0.62;
    const wy = p.radius * 0.78;
    if (p.chassis.id === 'siege') {
      drawWheel(-p.radius * 0.96, -p.radius * 1.04, p.radius * 1.9, 8.5);
      drawWheel(-p.radius * 0.96, p.radius * 1.04 - 8.5, p.radius * 1.9, 8.5);
    } else if (p.chassis.id === 'harpoon') {
      drawWheel(wx - 7, -wy - 4, 15, 6);
      drawWheel(wx - 7, wy - 2, 15, 6);
      drawWheel(-wx - 9, -wy - 4, 17, 7);
      drawWheel(-wx - 9, wy - 3, 17, 7);
    } else {
      drawWheel(wx - 7, -wy - 2, 13, 5);
      drawWheel(wx - 7, wy - 3, 13, 5);
      drawWheel(-wx - 8, -wy - 3, 15, 6);
      drawWheel(-wx - 8, wy - 3, 15, 6);
    }

    // Gradiente metálico del casco
    canvas.drawPath(
      chassisPath,
      this.setLinearFill(
        { x: -p.radius * 0.5, y: -p.radius },
        { x: p.radius * 0.6, y: p.radius },
        p.hitFlash > 0
          ? [FRACTURE_PALETTE.pureWhite, FRACTURE_PALETTE.amberHot, FRACTURE_PALETTE.amber]
          : [FRACTURE_PALETTE.hullHighlight, hullColor, FRACTURE_PALETTE.hullShadow],
        [0, 0.52, 1],
      ),
    );
    canvas.drawPath(chassisPath, this.setStroke(FRACTURE_PALETTE.inkDark, 2.6));

    // Specular highlight, edge shadow y Fresnel rim light real recortado al chasis
    if (p.hitFlash <= 0) {
      canvas.save();
      canvas.clipPath(chassisPath, ClipOp.Intersect, true);
      canvas.drawRect(
        Skia.XYWHRect(-p.radius * 1.6, -p.radius * 1.2, p.radius * 3.2, p.radius * 2.4),
        this.setLinearFill(
          { x: -p.radius, y: -p.radius },
          { x: p.radius * 0.3, y: p.radius * 0.25 },
          ['rgba(226, 232, 240, 0.26)', 'rgba(226, 232, 240, 0)'],
          [0, 0.45],
        ),
      );
      canvas.drawRect(
        Skia.XYWHRect(-p.radius * 1.6, -p.radius * 1.2, p.radius * 3.2, p.radius * 2.4),
        this.setLinearFill(
          { x: 0, y: 0 },
          { x: p.radius, y: p.radius },
          ['rgba(11, 12, 15, 0)', 'rgba(11, 12, 15, 0.44)'],
          [0.45, 1],
        ),
      );
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(-p.radius * 1.65, -p.radius * 1.25, p.radius * 3.3, p.radius * 1.28), ClipOp.Intersect, true);
      canvas.drawPath(
        chassisPath,
        this.setStroke(
          p.isTurbo || sim.driftBonusActive
            ? FRACTURE_PALETTE.cyanCore
            : bounce > 0.15
              ? FRACTURE_PALETTE.amberHot
              : FRACTURE_PALETTE.hullSpec,
          p.isTurbo ? 3.8 : 2.8,
          p.isTurbo || sim.driftBonusActive ? 0.94 : bounce > 0.15 ? 0.55 + bounce * 0.4 : 0.56,
        ),
      );
      canvas.restore();
      canvas.restore();

      // Líneas de placas y remaches por chasis
      const seamPaint = this.setStroke(FRACTURE_PALETTE.seamDark, 1.25);
      if (p.chassis.id === 'siege') {
        canvas.drawRect(Skia.XYWHRect(p.radius * 0.96, -p.radius * 0.58, 4.5, p.radius * 1.16), this.setFill(FRACTURE_PALETTE.amber));
        canvas.drawLine(p.radius * 0.45, -p.radius * 0.85, p.radius * 0.45, p.radius * 0.85, seamPaint);
        canvas.drawLine(-p.radius * 0.52, -p.radius * 0.88, -p.radius * 0.52, p.radius * 0.88, seamPaint);
        this.drawRivet(canvas, p.radius * 0.65, -p.radius * 0.66, 1.45);
        this.drawRivet(canvas, p.radius * 0.65, p.radius * 0.66, 1.45);
        this.drawRivet(canvas, -p.radius * 0.82, -p.radius * 0.68, 1.45);
        this.drawRivet(canvas, -p.radius * 0.82, p.radius * 0.68, 1.45);
      } else if (p.chassis.id === 'harpoon') {
        const tipPaint = this.setStroke(FRACTURE_PALETTE.cyanCore, 1.7);
        canvas.drawLine(p.radius * 0.86, -p.radius * 0.3, p.radius * 1.38, -p.radius * 0.24, tipPaint);
        canvas.drawLine(p.radius * 0.86, p.radius * 0.3, p.radius * 1.38, p.radius * 0.24, tipPaint);
        canvas.drawLine(-p.radius * 0.38, -p.radius * 0.72, -p.radius * 0.38, p.radius * 0.72, seamPaint);
        this.drawRivet(canvas, p.radius * 0.58, -p.radius * 0.5, 1.35);
        this.drawRivet(canvas, p.radius * 0.58, p.radius * 0.5, 1.35);
        this.drawRivet(canvas, -p.radius * 0.72, -p.radius * 0.52, 1.35);
        this.drawRivet(canvas, -p.radius * 0.72, p.radius * 0.52, 1.35);
      } else {
        canvas.drawLine(p.radius * 0.56, -p.radius * 0.34, -p.radius * 0.58, -p.radius * 0.44, seamPaint);
        canvas.drawLine(p.radius * 0.56, p.radius * 0.34, -p.radius * 0.58, p.radius * 0.44, seamPaint);
        this.drawRivet(canvas, p.radius * 0.08, -p.radius * 0.62, 1.3);
        this.drawRivet(canvas, p.radius * 0.08, p.radius * 0.62, 1.3);
        this.drawRivet(canvas, -p.radius * 0.66, -p.radius * 0.48, 1.3);
        this.drawRivet(canvas, -p.radius * 0.66, p.radius * 0.48, 1.3);
      }
    }

    // Franja energética cian aliada
    canvas.drawRect(
      Skia.XYWHRect(-p.radius * 0.78, -3.5, p.radius * 1.5, 7),
      this.setFill(p.isTurbo || sim.driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan),
    );

    // Daño visual progresivo del vehículo jugador
    this.drawBattleDamageOverlay(canvas, p.radius * 0.92, hpRatio, sim.tickCount, 901, sim.reducedMotion);

    // Chorro dinámico de turbo
    if (p.isTurbo) {
      const turboRatio = Math.max(0.25, p.turbo / Math.max(1, p.turboMax));
      const flicker = sim.reducedMotion ? 0 : (sim.tickCount % 6) * (0.6 + turboRatio * 0.8);
      const jetLen = 14 + turboRatio * 20 + flicker;
      const glowR = 18 + turboRatio * 18;
      canvas.drawCircle(
        -p.radius * 1.28,
        0,
        glowR,
        this.setRadialFill(
          { x: -p.radius * 1.1, y: 0 },
          glowR,
          [FRACTURE_PALETTE.cyanCore, `rgba(34, 211, 238, ${(0.45 + turboRatio * 0.35).toFixed(2)})`, 'rgba(34, 211, 238, 0)'],
          [0, 0.5, 1],
        ),
      );
      canvas.drawPath(
        Skia.Path.Polygon(
          [
            { x: -p.radius * 1.05, y: -5 - turboRatio * 3.5 },
            { x: -p.radius * 1.05 - jetLen, y: 0 },
            { x: -p.radius * 1.05, y: 5 + turboRatio * 3.5 },
          ],
          true,
        ),
        this.setFill(FRACTURE_PALETTE.cyanCore),
      );
    } else if (sim.reducedMotion && playerSpeed > 80) {
      canvas.drawCircle(-p.radius * 1.22, 0, 5.5, this.setFill(FRACTURE_PALETTE.smokeLight));
    }

    canvas.restore();

    // Torreta twin-stick con retroceso sincronizado a muzzleFlash y 5 siluetas de arma
    canvas.save();
    canvas.rotate(p.turretAngle * RAD_TO_DEG, 0, 0);
    const recoilStrength =
      p.weapon.id === 'mortar' ? 6.5 : p.weapon.id === 'rail' ? 5.2 : p.weapon.id === 'scatter' ? 4.8 : 3.2;
    const recoil = p.muzzleFlash > 0 ? -Math.min(1, p.muzzleFlash / 0.08) * recoilStrength : 0;
    canvas.translate(recoil, 0);

    canvas.drawCircle(
      0,
      0,
      10,
      this.setRadialFill({ x: -3, y: -3 }, 11, [FRACTURE_PALETTE.hullSpec, FRACTURE_PALETTE.trimSteel, FRACTURE_PALETTE.turretDark], [0, 0.55, 1]),
    );
    canvas.drawCircle(0, 0, 10, this.setStroke(FRACTURE_PALETTE.inkDark, 2.2));

    if (p.weapon.id === 'rail') {
      canvas.drawRect(Skia.XYWHRect(5, -5.5, 24, 3.6), this.setFill(FRACTURE_PALETTE.turretDark));
      canvas.drawRect(Skia.XYWHRect(5, 1.9, 24, 3.6), this.setFill(FRACTURE_PALETTE.turretDark));
      canvas.drawRect(Skia.XYWHRect(9, -1.6, 17, 3.2), this.setFill(FRACTURE_PALETTE.cyanCore));
    } else if (p.weapon.id === 'mortar') {
      canvas.drawRect(Skia.XYWHRect(3, -7, 17, 14), this.setFill(FRACTURE_PALETTE.panelSurface));
      canvas.drawRect(Skia.XYWHRect(3, -7, 17, 14), this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.drawRect(Skia.XYWHRect(14, -6.5, 6.5, 13), this.setFill(FRACTURE_PALETTE.amber));
    } else if (p.weapon.id === 'scatter') {
      canvas.drawRect(Skia.XYWHRect(4, -8, 17, 16), this.setFill(FRACTURE_PALETTE.panelSurface));
      canvas.drawRect(Skia.XYWHRect(4, -8, 17, 16), this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.drawRect(Skia.XYWHRect(16, -6.5, 6.5, 5), this.setFill(FRACTURE_PALETTE.rust));
      canvas.drawRect(Skia.XYWHRect(16, 1.5, 6.5, 5), this.setFill(FRACTURE_PALETTE.rust));
    } else if (p.weapon.id === 'tesla') {
      canvas.drawRect(Skia.XYWHRect(5, -5, 11, 10), this.setFill(FRACTURE_PALETTE.panelSurface));
      canvas.drawRect(Skia.XYWHRect(5, -5, 11, 10), this.setStroke(FRACTURE_PALETTE.inkDark, 2));
      canvas.drawLine(15, -4, 25, -6.5, this.setStroke(FRACTURE_PALETTE.cyanCore, 2.4));
      canvas.drawLine(15, 4, 25, 6.5, this.setStroke(FRACTURE_PALETTE.cyanCore, 2.4));
      canvas.drawCircle(22, 0, 3.2, this.setFill(FRACTURE_PALETTE.cyanCore));
    } else {
      canvas.drawRect(Skia.XYWHRect(5, -5, 22, 3.6), this.setFill(FRACTURE_PALETTE.panelSurface));
      canvas.drawRect(Skia.XYWHRect(5, 1.4, 22, 3.6), this.setFill(FRACTURE_PALETTE.panelSurface));
      canvas.drawRect(Skia.XYWHRect(19, -5.2, 4, 10.4), this.setFill(FRACTURE_PALETTE.amber));
    }

    if (p.muzzleFlash > 0) {
      canvas.drawCircle(
        28,
        0,
        18,
        this.setRadialFill(
          { x: 28, y: 0 },
          18,
          [
            FRACTURE_PALETTE.pureWhite,
            p.weapon.id === 'rail' || p.weapon.id === 'tesla' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot,
            'rgba(245, 158, 11, 0)',
          ],
          [0, 0.4, 1],
        ),
      );
    }

    canvas.restore();

    if (p.invulnTimer > 0 && sim.tickCount % 6 < 3) {
      canvas.drawCircle(0, 0, p.radius + 9, this.setStroke(FRACTURE_PALETTE.cyan, 2));
    }

    canvas.restore();
  }

  private drawCrosshair(canvas: SkCanvas, wx: number, wy: number, weaponId: WeaponId): void {
    const col = weaponId === 'mortar' || weaponId === 'scatter' ? FRACTURE_UI_TOKENS.warning : FRACTURE_UI_TOKENS.text;
    const r = weaponId === 'mortar' ? 14 : weaponId === 'scatter' ? 13 : weaponId === 'tesla' ? 11 : 10;
    const p = this.setStroke(col, 1.6, 0.86);
    canvas.drawCircle(wx, wy, r, p);
    canvas.drawLine(wx - r - 5, wy, wx - r + 3, wy, p);
    canvas.drawLine(wx + r - 3, wy, wx + r + 5, wy, p);
    canvas.drawLine(wx, wy - r - 5, wx, wy - r + 3, p);
    canvas.drawLine(wx, wy + r - 3, wx, wy + r + 5, p);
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
      if (sx >= 10 && sx <= width - 10 && sy >= 10 && sy <= height - 10) continue;
      const ang = Math.atan2(sy - halfH, sx - halfW);
      const ix = clamp(sx, pad, width - pad);
      const iy = clamp(sy, pad + 54, height - pad - 54);
      canvas.save();
      canvas.translate(ix, iy);
      canvas.rotate(ang * RAD_TO_DEG, 0, 0);
      const col = e.role === 'shield' ? FRACTURE_PALETTE.cyan : e.role === 'repairer' ? '#3DDC97' : e.role === 'hunter' ? '#FF633D' : FRACTURE_PALETTE.amber;
      if (e.role === 'turret') {
        canvas.drawRect(Skia.XYWHRect(-5, -5, 10, 10), this.setFill(col));
        canvas.drawRect(Skia.XYWHRect(-5, -5, 10, 10), this.setStroke(FRACTURE_PALETTE.inkDark, 1.4));
      } else if (e.role === 'rammer') {
        canvas.drawPath(Skia.Path.Polygon([{ x: 9, y: 0 }, { x: -1, y: -6 }, { x: -1, y: 6 }], true), this.setFill(col));
        canvas.drawPath(Skia.Path.Polygon([{ x: 2, y: 0 }, { x: -7, y: -5 }, { x: -7, y: 5 }], true), this.setFill(col));
      } else if (e.role === 'artillery') {
        canvas.drawCircle(0, 0, 5.5, this.setStroke(col, 1.6));
        canvas.drawCircle(0, 0, 2.2, this.setFill(col));
      } else if (e.role === 'miner') {
        const hex = Skia.Path.Polygon(getRegularPolygonPoints(6, 6), true);
        canvas.drawPath(hex, this.setFill(col));
        canvas.drawPath(hex, this.setStroke(FRACTURE_PALETTE.inkDark, 1.4));
      } else if (e.role === 'shield') {
        this.drawArcStroke(canvas, 0, 0, 6.5, -0.95, 0.95, FRACTURE_PALETTE.cyanCore, 2.6, 1, 8);
      } else if (e.role === 'repairer') {
        canvas.drawRect(Skia.XYWHRect(-5, -1.8, 10, 3.6), this.setFill('#3DDC97'));
        canvas.drawRect(Skia.XYWHRect(-1.8, -5, 3.6, 10), this.setFill('#3DDC97'));
      } else if (e.role === 'hunter') {
        canvas.drawPath(
          Skia.Path.Polygon([{ x: 9, y: 0 }, { x: -3, y: -6.5 }, { x: -7, y: 0 }, { x: -3, y: 6.5 }], true),
          this.setFill('#FF633D'),
        );
      } else {
        canvas.drawPath(
          Skia.Path.Polygon([{ x: 8, y: 0 }, { x: -5, y: -4.5 }, { x: -3, y: 0 }, { x: -5, y: 4.5 }], true),
          this.setFill(col),
        );
      }
      canvas.restore();
    }

    if (sim.boss) {
      const bx = (sim.boss.x - sim.camera.x) * viewScale + halfW;
      const by = (sim.boss.y - sim.camera.y) * viewScale + halfH;
      if (bx < 10 || bx > width - 10 || by < 10 || by > height - 10) {
        const ang = Math.atan2(by - halfH, bx - halfW);
        const ix = clamp(bx, pad + 6, width - pad - 6);
        const iy = clamp(by, pad + 84, height - pad - 54);
        canvas.save();
        canvas.translate(ix, iy);
        canvas.rotate(ang * RAD_TO_DEG, 0, 0);
        const tri = Skia.Path.Polygon([{ x: 13, y: 0 }, { x: -8, y: -9 }, { x: -8, y: 9 }], true);
        canvas.drawPath(tri, this.setFill(FRACTURE_PALETTE.rust));
        canvas.drawPath(tri, this.setStroke(FRACTURE_PALETTE.amberHot, 2));
        canvas.restore();
      }
    }
  }

  private drawMinimap(canvas: SkCanvas, sim: FractureSimulation, width: number, _height: number): void {
    const mapW = 112;
    const mapH = Math.round((ARENA_HEIGHT / ARENA_WIDTH) * mapW);
    const x0 = width - mapW - 14;
    const y0 = 56;
    const sx = mapW / ARENA_WIDTH;
    const sy = mapH / ARENA_HEIGHT;

    canvas.drawRect(Skia.XYWHRect(x0, y0, mapW, mapH), this.setFill(FRACTURE_UI_TOKENS.bg, 0.82));
    canvas.drawRect(Skia.XYWHRect(x0, y0, mapW, mapH), this.setStroke(FRACTURE_UI_TOKENS.borderStrong, 1.2));

    const obsPaint = this.setFill('rgba(146, 150, 161, 0.36)');
    for (const ob of sim.obstacles) {
      canvas.drawRect(
        Skia.XYWHRect(x0 + ob.x * sx, y0 + ob.y * sy, Math.max(2, ob.w * sx), Math.max(2, ob.h * sy)),
        obsPaint,
      );
    }
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      canvas.drawRect(Skia.XYWHRect(x0 + b.x * sx - 1.2, y0 + b.y * sy - 1.2, 2.4, 2.4), this.setFill(FRACTURE_PALETTE.threatPulse, 0.8));
    }
    for (const m of sim.mines) {
      canvas.drawRect(Skia.XYWHRect(x0 + m.x * sx - 1, y0 + m.y * sy - 1, 2, 2), this.setFill(FRACTURE_PALETTE.eliteStroke, 0.8));
    }
    for (const e of sim.enemies) {
      canvas.drawCircle(x0 + e.x * sx, y0 + e.y * sy, e.role === 'shield' ? 2.4 : 1.9, this.setFill(FRACTURE_PALETTE.amber));
    }
    if (sim.boss) {
      const bx = x0 + sim.boss.x * sx;
      const by = y0 + sim.boss.y * sy;
      canvas.drawCircle(bx, by, 3.8, this.setFill(sim.boss.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyanCore : FRACTURE_UI_TOKENS.error));
      canvas.drawCircle(bx, by, 3.8, this.setStroke(FRACTURE_UI_TOKENS.bg, 1));
    }
    canvas.drawCircle(x0 + sim.player.x * sx, y0 + sim.player.y * sy, 2.9, this.setFill(FRACTURE_PALETTE.cyanCore));
  }

  private drawWeatherOverlay(canvas: SkCanvas, sim: FractureSimulation, w: number, h: number): void {
    const weather = sim.weather;
    if (!weather || weather.intensity <= 0.01) return;
    const intensity = clamp(weather.intensity, 0, 1);
    const t = sim.reducedMotion ? 0 : sim.tickCount * 0.016;

    if (weather.kind === 'sandstorm') {
      canvas.drawRect(
        Skia.XYWHRect(0, 0, w, h),
        this.setRadialFill(
          { x: w * 0.5, y: h * 0.5 },
          Math.max(w, h) * 0.72,
          [
            `rgba(218, 165, 92, ${(intensity * 0.08).toFixed(3)})`,
            `rgba(196, 128, 52, ${(intensity * 0.32).toFixed(3)})`,
          ],
          [0, 1],
        ),
      );
      if (!sim.reducedMotion) {
        const dustPaint = this.setStroke(`rgba(242, 206, 146, ${(intensity * 0.24).toFixed(3)})`, 1.4, 1);
        for (let i = 0; i < 14; i++) {
          const seed = i * 97.3;
          const x = ((seed * 13 + t * 420) % (w + 160)) - 80;
          const y = (seed * 29) % h;
          canvas.drawLine(x, y, x + 48, y + 6, dustPaint);
        }
      }
    } else if (weather.kind === 'crosswind') {
      const dir = Math.cos(weather.windAngle) >= 0 ? 1 : -1;
      const windPaint = this.setStroke(`rgba(206, 232, 245, ${(intensity * 0.3).toFixed(3)})`, 1.4, 1);
      for (let i = 0; i < 12; i++) {
        const base = i * 113.7;
        const rawX = (base * 17 + t * 520 * dir) % (w + 140);
        const x = rawX < -70 ? rawX + w + 140 : rawX;
        const y = ((base * 41) % Math.max(40, h - 40)) + 20;
        canvas.drawLine(x, y, x + dir * 52, y, windPaint);
        canvas.drawLine(x + dir * 52, y, x + dir * 42, y - 4, windPaint);
        canvas.drawLine(x + dir * 52, y, x + dir * 42, y + 4, windPaint);
      }
    } else if (weather.kind === 'rain') {
      canvas.drawRect(
        Skia.XYWHRect(0, 0, w, h),
        this.setFill(`rgba(20, 42, 62, ${(intensity * 0.14).toFixed(3)})`, 1),
      );
      const rainPaint = this.setStroke(`rgba(176, 224, 248, ${(intensity * 0.4).toFixed(3)})`, 1.1, 1);
      const count = sim.reducedMotion ? 18 : 34;
      for (let i = 0; i < count; i++) {
        const base = i * 73.1;
        const x = ((base * 19 + t * 240) % (w + 80)) - 40;
        const y = ((base * 37 + t * 660) % (h + 80)) - 40;
        canvas.drawLine(x, y, x - 10, y + 24, rainPaint);
      }
    }
  }
}
