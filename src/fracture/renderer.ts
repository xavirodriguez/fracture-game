import { FrameTimeMeter, drawTrailRibbon } from '@arcadekernel/renderer-canvas';
import { FRACTURE_PALETTE } from './palette';
import {
  SUN_DIR_X,
  SUN_DIR_Y,
  bakeArenaAssets,
  type BakedArenaAssets,
  type FracturePuddle,
} from './proceduralTextures';
import { ARENA_HEIGHT, ARENA_WIDTH, type FractureSimulation } from './simulation';
import { hashSeedToUint32 } from './storage';
import {
  createVoronoiCrater,
  createVoronoiShards,
  type VoronoiCrater,
  type VoronoiShard,
} from './voronoi';
import { getBiomeById, type BiomeConfig } from './biomes';
import type { ChassisId, EnemyRole, FractureEnemy, FractureInput, WeaponId } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Traza la silueta distintiva de cada chasis (compartida entre jugador, motion blur y ghost replay). */
function traceChassisPath(ctx: CanvasRenderingContext2D, chassisId: ChassisId, r: number): void {
  ctx.beginPath();
  if (chassisId === 'siege') {
    // Plataforma ancha acorazada con palas frontales en ángulo
    ctx.moveTo(r * 1.12, -r * 0.62);
    ctx.lineTo(r * 1.24, -r * 0.44);
    ctx.lineTo(r * 1.24, r * 0.44);
    ctx.lineTo(r * 1.12, r * 0.62);
    ctx.lineTo(r * 0.56, r * 0.88);
    ctx.lineTo(-r * 1.06, r * 0.86);
    ctx.lineTo(-r * 1.12, -r * 0.86);
    ctx.lineTo(r * 0.56, -r * 0.88);
  } else if (chassisId === 'harpoon') {
    // Proa bifurcada en V tipo quilla / catamarán táctico
    ctx.moveTo(r * 1.38, -r * 0.24);
    ctx.lineTo(r * 0.88, -r * 0.14);
    ctx.lineTo(r * 0.88, r * 0.14);
    ctx.lineTo(r * 1.38, r * 0.24);
    ctx.lineTo(r * 1.08, r * 0.64);
    ctx.lineTo(-r * 0.96, r * 0.72);
    ctx.lineTo(-r * 1.12, r * 0.42);
    ctx.lineTo(-r * 0.82, 0);
    ctx.lineTo(-r * 1.12, -r * 0.42);
    ctx.lineTo(-r * 0.96, -r * 0.72);
    ctx.lineTo(r * 1.08, -r * 0.64);
  } else {
    // Interceptor K-4: flecha estrecha aerodinámica
    ctx.moveTo(r * 1.42, 0);
    ctx.lineTo(r * 0.55, r * 0.56);
    ctx.lineTo(-r * 0.52, r * 0.64);
    ctx.lineTo(-r * 1.18, r * 0.52);
    ctx.lineTo(-r * 0.95, 0);
    ctx.lineTo(-r * 1.18, -r * 0.52);
    ctx.lineTo(-r * 0.52, -r * 0.64);
    ctx.lineTo(r * 0.55, -r * 0.56);
  }
  ctx.closePath();
}

/** Traza la silueta esquemática del arma de torreta (usada en el fantasma de replay). */
function strokeTurretWeaponOutline(ctx: CanvasRenderingContext2D, weaponId: WeaponId): void {
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.stroke();
  if (weaponId === 'rail') {
    ctx.strokeRect(7, -4.5, 22, 3);
    ctx.strokeRect(7, 1.5, 22, 3);
  } else if (weaponId === 'mortar') {
    ctx.strokeRect(4, -6.5, 16, 13);
  } else if (weaponId === 'scatter') {
    ctx.strokeRect(4, -7.5, 15, 15);
  } else if (weaponId === 'tesla') {
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(22, -6);
    ctx.moveTo(8, 4);
    ctx.lineTo(22, 6);
    ctx.stroke();
  } else {
    ctx.strokeRect(6, -4.5, 19, 3);
    ctx.strokeRect(6, 1.5, 19, 3);
  }
}

/**
 * Escala de cámara adaptativa compartida entre Canvas 2D, screenToWorld,
 * indicadores fuera de pantalla y el shader PBR WebGL2 (FR-012).
 */
export function computeAdaptiveViewScale(viewW: number, viewH: number): number {
  const minRatio = Math.min(viewW / 1080, viewH / 640);
  return Math.max(0.58, Math.min(1, minRatio));
}

/**
 * Renderizador Canvas 2D solarizado industrial de FRACTURE (Etapa 1).
 * Integra:
 *  - Procedural noise pre-cocinado offscreen por semilla (hormigón/polvo/grietas)
 *  - Ambient occlusion estático (búnkeres/muros) y dinámico de contacto (ruedas/enemigos/barriles)
 *  - Soft directional shadows coherentes con el vector solar único
 *  - Planar reflection focalizada en charcos de aceite/refrigerante
 *  - Fresnel rim light direccional + rebote dinámico cian/ámbar
 *  - Subsurface scattering simulado en polvo iluminado por explosiones y núcleos calientes
 * Usa utilidades reales de @arcadekernel/renderer-canvas (drawTrailRibbon y FrameTimeMeter).
 */
export class FractureCanvasRenderer {
  public readonly frameMeter = new FrameTimeMeter();
  private baked: BakedArenaAssets | null = null;
  private bakedObsSignature = '';

  // Estado puramente visual de fractura Voronoi (no altera la simulación ni hashes de replay)
  private craters: VoronoiCrater[] = [];
  private shards: VoronoiShard[] = [];
  private prevDestroyedBarrels = new Set<number>();
  private prevEnemies = new Map<number, { x: number; y: number; radius: number; role: EnemyRole }>();
  private rammerTrails = new Map<number, Array<{ x: number; y: number }>>();
  private lastBossPhase = 0;
  private lastBossPos = { x: 0, y: 0, radius: 44 };
  private lastSeenTick = -1;
  private lastSeenSector = -1;
  private lastSeenSeed = '';
  private lastRenderMs = 0;

  private ensureBaked(sim: FractureSimulation): BakedArenaAssets {
    const sig = `${sim.seedString}:${sim.biomeId}:${sim.obstacles.length}:${sim.obstacles[0]?.x ?? 0}`;
    if (!this.baked || this.bakedObsSignature !== sig) {
      this.baked = bakeArenaAssets(sim.seedString, ARENA_WIDTH, ARENA_HEIGHT, sim.obstacles, sim.biomeId);
      this.bakedObsSignature = sig;
    }
    return this.baked;
  }

  public getBakedAssets(sim: FractureSimulation): BakedArenaAssets {
    return this.ensureBaked(sim);
  }

  private resetFractureFX(sim: FractureSimulation): void {
    this.craters = [];
    this.shards = [];
    this.prevDestroyedBarrels = new Set(sim.barrels.filter((b) => b.destroyed).map((b) => b.id));
    this.prevEnemies = new Map(
      sim.enemies.map((e) => [e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role }]),
    );
    this.rammerTrails.clear();
    this.lastBossPhase = sim.boss?.phase ?? 0;
    if (sim.boss) {
      this.lastBossPos = { x: sim.boss.x, y: sim.boss.y, radius: sim.boss.radius };
    }
    this.lastSeenTick = sim.tickCount;
    this.lastSeenSector = sim.sector;
    this.lastSeenSeed = sim.seedString;
  }

  private pushCrater(crater: VoronoiCrater): void {
    this.craters.push(crater);
    if (this.craters.length > 22) {
      this.craters.shift();
    }
  }

  private pushShards(next: VoronoiShard[]): void {
    this.shards.push(...next);
    if (this.shards.length > 110) {
      this.shards.splice(0, this.shards.length - 110);
    }
  }

  private syncAndStepFractureFX(sim: FractureSimulation, dt: number): void {
    if (
      this.lastSeenTick < 0 ||
      sim.tickCount < this.lastSeenTick ||
      sim.sector !== this.lastSeenSector ||
      sim.seedString !== this.lastSeenSeed
    ) {
      this.resetFractureFX(sim);
      return;
    }

    const canEmit = sim.phase === 'PLAYING' || sim.phase === 'REPLAY';
    const baseSeed = hashSeedToUint32(`${sim.seedString}:${sim.sector}`);

    // 1. Barriles recién detonados -> cráter Voronoi + fragmentos oxidados
    for (const b of sim.barrels) {
      if (b.destroyed && !this.prevDestroyedBarrels.has(b.id)) {
        this.prevDestroyedBarrels.add(b.id);
        if (canEmit) {
          const s = (baseSeed ^ Math.imul(b.id + 17, 2654435761)) >>> 0;
          this.pushCrater(createVoronoiCrater(s, b.x, b.y, Math.min(72, b.blastRadius * 0.62), sim.tickCount));
          this.pushShards(
            createVoronoiShards(s ^ 0x9e37, b.x, b.y, b.radius * 1.15, 7, FRACTURE_PALETTE.rust, FRACTURE_PALETTE.amberHot, 1.15),
          );
        }
      }
    }

    // 2. Enemigos recién destruidos -> placas Voronoi metálicas diferenciadas por rol
    const liveIds = new Set<number>();
    for (const e of sim.enemies) {
      liveIds.add(e.id);
      this.prevEnemies.set(e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role });
      // Actualizar cinta visual continua de carga para embestidores
      if (!sim.reducedMotion && e.role === 'rammer' && e.state === 'attack') {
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
    }
    for (const id of [...this.rammerTrails.keys()]) {
      if (!liveIds.has(id)) this.rammerTrails.delete(id);
    }

    if (canEmit) {
      for (const [id, prev] of this.prevEnemies) {
        if (!liveIds.has(id)) {
          this.prevEnemies.delete(id);
          const s = (baseSeed ^ Math.imul(id + 91, 2246822519)) >>> 0;
          const color =
            prev.role === 'turret'
              ? FRACTURE_PALETTE.enemyHeavy
              : prev.role === 'shield'
                ? '#475569'
                : prev.role === 'miner'
                  ? '#3A2E25'
                  : prev.role === 'rammer'
                    ? '#4B281E'
                    : FRACTURE_PALETTE.enemyBody;
          const rim =
            prev.role === 'shield'
              ? FRACTURE_PALETTE.cyan
              : prev.role === 'rammer' || prev.role === 'miner'
                ? FRACTURE_PALETTE.amberHot
                : FRACTURE_PALETTE.amber;
          const count =
            prev.role === 'turret' || prev.role === 'artillery'
              ? 8
              : prev.role === 'shield'
                ? 9
                : prev.role === 'rammer'
                  ? 7
                  : prev.role === 'miner'
                    ? 6
                    : 4;
          const scale = prev.role === 'drone' ? 0.85 : prev.role === 'shield' ? 1.15 : 1.0;
          this.pushShards(createVoronoiShards(s, prev.x, prev.y, prev.radius * 1.1, count, color, rim, scale));
          if (prev.role === 'turret' || prev.role === 'artillery' || prev.role === 'shield') {
            this.pushCrater(createVoronoiCrater(s ^ 0x51a7, prev.x, prev.y, prev.role === 'shield' ? 40 : 44, sim.tickCount));
          }
        }
      }
    } else {
      for (const id of [...this.prevEnemies.keys()]) {
        if (!liveIds.has(id)) this.prevEnemies.delete(id);
      }
    }

    // 3. Transición de fase o destrucción del jefe Núcleo Dragador Mk-III
    if (sim.boss) {
      if (canEmit && this.lastBossPhase > 0 && sim.boss.phase > this.lastBossPhase) {
        const s = (baseSeed ^ Math.imul(sim.boss.phase * 31 + sim.tickCount, 3266489917)) >>> 0;
        this.pushCrater(createVoronoiCrater(s, sim.boss.x, sim.boss.y, 88, sim.tickCount));
        this.pushShards(
          createVoronoiShards(s ^ 0x7f4a, sim.boss.x, sim.boss.y, sim.boss.radius, 10, '#3B322A', FRACTURE_PALETTE.amberHot, 1.35),
        );
      }
      this.lastBossPhase = sim.boss.phase;
      this.lastBossPos = { x: sim.boss.x, y: sim.boss.y, radius: sim.boss.radius };
    } else if (this.lastBossPhase > 0) {
      if (canEmit) {
        const s = (baseSeed ^ Math.imul(sim.tickCount + 999, 668265263)) >>> 0;
        this.pushCrater(createVoronoiCrater(s, this.lastBossPos.x, this.lastBossPos.y, 96, sim.tickCount));
        this.pushShards(
          createVoronoiShards(s ^ 0xb055, this.lastBossPos.x, this.lastBossPos.y, this.lastBossPos.radius, 12, '#4A3F35', FRACTURE_PALETTE.amberHot, 1.45),
        );
      }
      this.lastBossPhase = 0;
    }

    // 4. Física visual balística ligera (gravedad, rebote único y rozamiento en suelo)
    if (sim.phase !== 'PAUSED' && sim.phase !== 'CHOICE') {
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

  public screenToWorld(
    sim: FractureSimulation,
    screenX: number,
    screenY: number,
    viewW: number,
    viewH: number,
  ): { x: number; y: number } {
    const scale = computeAdaptiveViewScale(viewW, viewH);
    return {
      x: (screenX - viewW / 2) / scale + sim.camera.x,
      y: (screenY - viewH / 2) / scale + sim.camera.y,
    };
  }

  private getBlastLightBounce(sim: FractureSimulation, x: number, y: number): number {
    if (sim.reducedMotion || sim.blastRings.length === 0) return 0;
    let total = 0;
    for (const r of sim.blastRings) {
      const dist = Math.hypot(x - r.x, y - r.y);
      const reach = r.maxRadius * 2.2;
      if (dist < reach) {
        const lifeFade = Math.max(0, r.life / r.maxLife);
        total += (1 - dist / reach) * lifeFade;
      }
    }
    return clamp(total, 0, 1);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    sim: FractureSimulation,
    width: number,
    height: number,
    input: FractureInput,
  ): void {
    const startMs = performance.now();
    const dt = this.lastRenderMs > 0 ? Math.min(0.05, Math.max(0.001, (startMs - this.lastRenderMs) / 1000)) : 1 / 60;
    this.lastRenderMs = startMs;
    const assets = this.ensureBaked(sim);
    this.syncAndStepFractureFX(sim, dt);

    const shakeAmt = sim.reducedMotion ? sim.camera.shake * 0.2 : sim.camera.shake;
    const shakeX = shakeAmt > 0.1 ? Math.sin(sim.tickCount * 1.9) * shakeAmt : 0;
    const shakeY = shakeAmt > 0.1 ? Math.cos(sim.tickCount * 2.3) * shakeAmt : 0;

    // Fondo exterior slate
    ctx.fillStyle = FRACTURE_PALETTE.chromeBg;
    ctx.fillRect(0, 0, width, height);

    const viewScale = computeAdaptiveViewScale(width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(viewScale, viewScale);
    ctx.translate(-sim.camera.x + shakeX, -sim.camera.y + shakeY);

    // 1. Terreno pre-cocinado (procedural noise + losas + grietas + fracturas Voronoi + greebling + AO + sombras)
    ctx.drawImage(assets.arenaCanvas, 0, 0);

    // 1b. Cráteres Voronoi dinámicos persistentes en suelo
    this.drawVoronoiCraters(ctx);

    const biome = getBiomeById(sim.biomeId);
    // 2. Charcos de aceite/refrigerante/escoria/salmuera con planar reflection focalizada
    this.drawPuddlesWithPlanarReflections(ctx, sim, assets.puddles, biome);

    // 3. Huellas de derrape en suelo
    this.drawSkidHistory(ctx, sim);

    // 4. Estelas reales de @arcadekernel/renderer-canvas drawTrailRibbon
    if (sim.driftTrailLeft.count > 1) {
      drawTrailRibbon(ctx, sim.driftTrailLeft, {
        color: FRACTURE_PALETTE.amber,
        innerColor: FRACTURE_PALETTE.amberHot,
        width: 4.5,
      });
    }
    if (sim.driftTrailRight.count > 1) {
      drawTrailRibbon(ctx, sim.driftTrailRight, {
        color: FRACTURE_PALETTE.amber,
        innerColor: FRACTURE_PALETTE.amberHot,
        width: 4.5,
      });
    }
    if (sim.turboTrail.count > 1) {
      drawTrailRibbon(ctx, sim.turboTrail, {
        color: FRACTURE_PALETTE.cyan,
        innerColor: FRACTURE_PALETTE.cyanCore,
        width: 10,
      });
    }

    this.drawElectricZones(ctx, sim);
    this.drawPickups(ctx, sim);
    this.drawMines(ctx, sim);
    this.drawBarrels(ctx, sim);
    // Re-dibujar techos de obstáculos con rim solar encima de huellas para mantener profundidad
    this.drawObstacleTops(ctx, sim);
    this.drawEnemyTelegraphs(ctx, sim);
    this.drawBlastRings(ctx, sim);
    this.drawVoronoiShards(ctx, sim);
    this.drawEnemies(ctx, sim);
    this.drawBoss(ctx, sim);
    this.drawGhost(ctx, sim);
    this.drawPlayer(ctx, sim);
    this.drawProjectiles(ctx, sim);
    this.drawLightningArcs(ctx, sim);
    this.drawParticlesWithSSS(ctx, sim);
    this.drawFloatingTexts(ctx, sim);

    if (sim.phase === 'PLAYING') {
      this.drawCrosshair(ctx, input.aimWorldX, input.aimWorldY, sim.player.weapon.id);
    }

    ctx.restore();

    // Resplandor solar atmosférico sutil teñido por el bioma activo
    if (!sim.reducedMotion) {
      const sunGlow = ctx.createRadialGradient(0, 0, 20, 0, 0, Math.max(width, height) * 0.65);
      sunGlow.addColorStop(0, biome.sunGlowInner);
      sunGlow.addColorStop(0.5, biome.sunGlowMid);
      sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, width, height);
    }

    if (sim.phase === 'PLAYING') {
      this.drawOffscreenIndicators(ctx, sim, width, height, viewScale);
    }

    if (sim.phase === 'PLAYING' || sim.phase === 'REPLAY') {
      this.drawMinimap(ctx, sim, width, height);
    }

    // Viñeta solarizada de borde
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.38,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.74,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, FRACTURE_PALETTE.arenaVignette);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const frameMs = Math.max(0.5, performance.now() - startMs);
    this.frameMeter.record(frameMs);
  }

  private drawPuddlesWithPlanarReflections(
    ctx: CanvasRenderingContext2D,
    sim: FractureSimulation,
    puddles: FracturePuddle[],
    biome: BiomeConfig,
  ): void {
    const waveOffset = Math.sin(sim.tickCount * 0.05) * 2.5;

    for (const puddle of puddles) {
      ctx.save();
      ctx.translate(puddle.x, puddle.y);
      ctx.rotate(puddle.rotation);

      ctx.beginPath();
      puddle.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();

      // Base líquida oscura matizada por bioma con leve reflejo del cielo solarizado
      const baseGrad = ctx.createLinearGradient(-puddle.rx, -puddle.ry, puddle.rx, puddle.ry);
      if (puddle.kind === 'coolant') {
        baseGrad.addColorStop(0, 'rgba(18, 52, 62, 0.86)');
        baseGrad.addColorStop(0.55, 'rgba(12, 34, 42, 0.92)');
        baseGrad.addColorStop(1, 'rgba(14, 18, 22, 0.94)');
      } else {
        baseGrad.addColorStop(0, biome.primaryPuddleColor[0]);
        baseGrad.addColorStop(0.55, biome.primaryPuddleColor[1]);
        baseGrad.addColorStop(1, biome.primaryPuddleColor[2]);
      }
      ctx.fillStyle = baseGrad;
      ctx.fill();

      // Clip interior para Planar Reflection de entidades y explosiones cercanas
      ctx.save();
      ctx.clip();

      // Banda de reflejo del cielo solarizado con sutil ondulación
      ctx.fillStyle =
        puddle.kind === 'coolant'
          ? 'rgba(34, 211, 238, 0.14)'
          : puddle.kind === 'slag'
            ? 'rgba(251, 146, 60, 0.16)'
            : puddle.kind === 'brine'
              ? 'rgba(125, 211, 252, 0.16)'
              : 'rgba(253, 230, 138, 0.09)';
      ctx.fillRect(-puddle.rx, -puddle.ry * 0.55 + waveOffset, puddle.rx * 2, puddle.ry * 0.42);

      // Des-rotar para dibujar reflejos invertidos en coordenadas relativas del mundo
      ctx.rotate(-puddle.rotation);
      ctx.translate(-puddle.x, -puddle.y);

      // Reflejo planar del vehículo jugador si está cerca del charco
      const pd = Math.hypot(sim.player.x - puddle.x, sim.player.y - puddle.y);
      if (pd < puddle.rx + 120) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.translate(sim.player.x + waveOffset * 0.4, sim.player.y + 18);
        ctx.scale(1, -0.78);
        ctx.rotate(-sim.player.angle);
        ctx.fillStyle = sim.player.isTurbo ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
        ctx.fillRect(-sim.player.radius * 0.9, -4, sim.player.radius * 1.8, 8);
        ctx.fillStyle = '#0B0D10';
        ctx.fillRect(-sim.player.radius, -sim.player.radius * 0.7, sim.player.radius * 2, sim.player.radius * 1.4);
        ctx.restore();
      }

      // Reflejo de enemigos cercanos
      for (const e of sim.enemies) {
        if (Math.hypot(e.x - puddle.x, e.y - puddle.y) > puddle.rx + 90) continue;
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.translate(e.x, e.y + 14);
        ctx.scale(1, -0.7);
        ctx.fillStyle = e.role === 'drone' ? FRACTURE_PALETTE.amber : '#181412';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Reflejo del jefe cercano
      if (sim.boss && Math.hypot(sim.boss.x - puddle.x, sim.boss.y - puddle.y) < puddle.rx + 150) {
        ctx.save();
        ctx.globalAlpha = 0.26;
        ctx.translate(sim.boss.x, sim.boss.y + 22);
        ctx.scale(1, -0.7);
        ctx.fillStyle = sim.boss.phase === 3 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
        ctx.beginPath();
        ctx.arc(0, 0, sim.boss.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Reflejo de proyectiles brillantes sobre el charco
      for (const proj of sim.projectiles) {
        if (!proj.active) continue;
        if (Math.hypot(proj.x - puddle.x, proj.y - puddle.y) > puddle.rx + 60) continue;
        ctx.fillStyle = proj.owner === 'player' ? 'rgba(34, 211, 238, 0.45)' : 'rgba(245, 158, 11, 0.45)';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y + 10, proj.radius * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Reflejo de explosiones y anillos de energía
      for (const r of sim.blastRings) {
        if (Math.hypot(r.x - puddle.x, r.y - puddle.y) > puddle.rx + r.maxRadius + 50) continue;
        const alpha = Math.max(0, r.life / r.maxLife) * 0.42;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(r.x, r.y + 10, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Roughness especular en el borde orientado al sol
      ctx.strokeStyle = puddle.kind === 'coolant' ? 'rgba(103, 232, 249, 0.34)' : biome.primaryPuddleRim;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawVoronoiCraters(ctx: CanvasRenderingContext2D): void {
    for (const cr of this.craters) {
      ctx.save();
      ctx.translate(cr.x, cr.y);

      // Marca de quemadura radial
      const scorch = ctx.createRadialGradient(0, 0, cr.radius * 0.08, 0, 0, cr.radius * 1.18);
      scorch.addColorStop(0, `rgba(18, 13, 10, ${cr.scorchAlpha.toFixed(2)})`);
      scorch.addColorStop(0.65, `rgba(28, 22, 16, ${(cr.scorchAlpha * 0.55).toFixed(2)})`);
      scorch.addColorStop(1, 'rgba(28, 22, 16, 0)');
      ctx.fillStyle = scorch;
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // Celdas Voronoi agrietadas con borde solar
      ctx.rotate(cr.rotation);
      for (const cell of cr.cells) {
        if (cell.originPolygon.length < 3) continue;
        ctx.beginPath();
        cell.originPolygon.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(26, 20, 15, 0.42)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(12, 9, 7, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Pequeño labio superior iluminado por el sol
        ctx.strokeStyle = 'rgba(220, 198, 162, 0.14)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(cell.originPolygon[0].x, cell.originPolygon[0].y);
        ctx.lineTo(cell.originPolygon[1].x, cell.originPolygon[1].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawVoronoiShards(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const sh of this.shards) {
      if (sh.polygon.length < 3) continue;
      const alpha = Math.min(1, sh.life / Math.min(0.45, sh.maxLife));
      const speed = Math.hypot(sh.vx, sh.vy);

      // Sombra proyectada proporcional a la altura Z del fragmento
      ctx.save();
      ctx.globalAlpha = alpha * (sh.settled ? 0.28 : 0.36);
      ctx.translate(sh.x + SUN_DIR_X * sh.z * 0.65, sh.y + SUN_DIR_Y * sh.z * 0.65);
      ctx.rotate(sh.angle);
      ctx.fillStyle = '#0E0B09';
      ctx.beginPath();
      sh.polygon.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Per-object motion blur en fragmentos rápidos (se desactiva en reducedMotion)
      if (!sim.reducedMotion && !sh.settled && speed > 110) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.26;
        ctx.translate(sh.x - sh.vx * 0.022, sh.y - sh.vy * 0.022);
        ctx.rotate(sh.angle - sh.vAngle * 0.022);
        ctx.fillStyle = sh.rimColor;
        ctx.beginPath();
        sh.polygon.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Placa poligonal Voronoi con reborde metálico
      ctx.save();
      ctx.globalAlpha = alpha;
      const lift = sh.z * 0.55;
      ctx.translate(sh.x, sh.y - lift);
      ctx.rotate(sh.angle);
      ctx.fillStyle = sh.color;
      ctx.strokeStyle = sh.settled ? FRACTURE_PALETTE.inkDark : sh.rimColor;
      ctx.lineWidth = sh.settled ? 1.2 : 1.5;
      ctx.beginPath();
      sh.polygon.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSkidHistory(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const seg of sim.skidHistory) {
      ctx.strokeStyle = `rgba(26, 22, 18, ${(seg.alpha * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
  }

  private drawObstacleTops(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    // Re-afirmar Fresnel solar y rebote dinámico ámbar en búnkeres cercanos a explosiones
    for (const obs of sim.obstacles) {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const bounce = this.getBlastLightBounce(sim, cx, cy);
      if (bounce > 0.05) {
        ctx.strokeStyle = `rgba(245, 158, 11, ${(bounce * 0.65).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      }
    }
  }

  private drawDynamicShadowAndAO(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    elevation: number,
  ): void {
    // Ambient occlusion de contacto directamente bajo el objeto
    const aoGrad = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 1.28);
    aoGrad.addColorStop(0, 'rgba(14, 12, 10, 0.42)');
    aoGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
    ctx.fillStyle = aoGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Soft directional shadow proyectada según altura y vector solar
    const sx = x + SUN_DIR_X * elevation;
    const sy = y + SUN_DIR_Y * elevation;
    const shGrad = ctx.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius * 1.2);
    shGrad.addColorStop(0, 'rgba(14, 12, 10, 0.34)');
    shGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, radius * 1.15, radius * 0.92, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBarrels(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      this.drawDynamicShadowAndAO(ctx, b.x, b.y, b.radius, 12);

      // Radio reactivo punteado tenue
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.blastRadius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cilindro con sombreado volumétrico radial (falso normal/roughness cilíndrico)
      const cylGrad = ctx.createRadialGradient(
        b.x - SUN_DIR_X * 6,
        b.y - SUN_DIR_Y * 6,
        2,
        b.x,
        b.y,
        b.radius,
      );
      if (b.flashTimer > 0) {
        cylGrad.addColorStop(0, FRACTURE_PALETTE.amberHot);
        cylGrad.addColorStop(1, FRACTURE_PALETTE.amber);
      } else {
        cylGrad.addColorStop(0, '#FB923C');
        cylGrad.addColorStop(0.55, FRACTURE_PALETTE.rust);
        cylGrad.addColorStop(1, '#7C2D12');
      }
      ctx.fillStyle = cylGrad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Fresnel rim light direccional solar
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius - 1.5, Math.PI * 0.9, Math.PI * 1.65);
      ctx.stroke();

      // Núcleo de peligro SSS (sutil brillo caliente interno)
      ctx.fillStyle = FRACTURE_PALETTE.amberHot;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 7);
      ctx.lineTo(b.x + 7, b.y + 5);
      ctx.lineTo(b.x - 7, b.y + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const pulse = 1 + Math.sin(sim.tickCount * 0.16) * 0.1;
    for (const item of sim.pickups) {
      const color =
        item.kind === 'repair'
          ? FRACTURE_PALETTE.repair
          : item.kind === 'turbo'
            ? FRACTURE_PALETTE.cyan
            : FRACTURE_PALETTE.scrap;

      this.drawDynamicShadowAndAO(ctx, item.x, item.y, 10, 8);

      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(pulse, pulse);

      // Halo SSS sutil bajo piezas energéticas
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      glow.addColorStop(0, item.kind === 'repair' ? 'rgba(52, 211, 153, 0.34)' : item.kind === 'turbo' ? 'rgba(34, 211, 238, 0.38)' : 'rgba(234, 179, 8, 0.3)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 2;

      if (item.kind === 'repair') {
        ctx.fillRect(-7, -3, 14, 6);
        ctx.fillRect(-3, -7, 6, 14);
      } else if (item.kind === 'turbo') {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6;
          const px = Math.cos(a) * 7.5;
          const py = Math.sin(a) * 7.5;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const e of sim.enemies) {
      if (e.state !== 'telegraph') continue;
      const progress = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.telegraphDuration));

      if (e.role === 'turret') {
        const patternCount = sim.wave >= 3 ? 3 : sim.wave >= 2 ? 2 : 1;
        const pat = (e.patternIndex ?? 0) % patternCount;
        ctx.save();
        ctx.strokeStyle = pat === 2 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber;
        ctx.lineWidth = (pat === 2 ? 2.2 : 1.5) + progress * 3;
        ctx.setLineDash(pat === 2 ? [18, 6] : [12, 8]);
        const guideOffsets = pat === 1 ? [-0.22, 0, 0.22] : pat === 2 ? [-0.035, 0.035] : [0];
        for (const off of guideOffsets) {
          const ang = e.telegraphAngle + off;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(ang) * 720, e.y + Math.sin(ang) * 720);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.role === 'rammer') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.telegraphAngle);
        ctx.fillStyle = FRACTURE_PALETTE.telegraphFill;
        ctx.fillRect(0, -e.radius, 340, e.radius * 2);
        ctx.strokeStyle = FRACTURE_PALETTE.telegraphStroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -e.radius, 340, e.radius * 2);
        ctx.fillStyle = FRACTURE_PALETTE.amber;
        for (let k = 0; k < 3; k++) {
          const ox = 70 + k * 90;
          ctx.beginPath();
          ctx.moveTo(ox + 22, 0);
          ctx.lineTo(ox, -10);
          ctx.lineTo(ox, 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (e.role === 'artillery') {
        ctx.save();
        ctx.fillStyle = FRACTURE_PALETTE.dangerFill;
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 78, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = FRACTURE_PALETTE.amber;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 78 * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.role === 'miner') {
        ctx.save();
        ctx.strokeStyle = FRACTURE_PALETTE.amber;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 10 + progress * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.role === 'shield') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.telegraphAngle);
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 3;
        const arc = (e.shieldArc ?? 1.2) * 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 12, -arc, arc);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const e of sim.enemies) {
      this.drawSingleEnemy(ctx, sim, e);
    }
  }

  private drawSingleEnemy(ctx: CanvasRenderingContext2D, sim: FractureSimulation, e: FractureEnemy): void {
    const elevation = e.role === 'drone' ? 20 : e.role === 'turret' ? 14 : 11;
    const waveTier = Math.min(3, Math.floor((sim.wave - 1) / 2));
    this.drawDynamicShadowAndAO(ctx, e.x, e.y, e.radius, elevation);

    // Cinta continua de motion blur para embestidores en carga (respetando reducedMotion)
    if (!sim.reducedMotion && e.role === 'rammer' && e.state === 'attack') {
      const trail = this.rammerTrails.get(e.id);
      if (trail && trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let t = 1; t < trail.length; t++) {
          const frac = t / (trail.length - 1);
          const p0 = trail[t - 1];
          const p1 = trail[t];
          ctx.strokeStyle =
            frac > 0.65
              ? `rgba(253, 230, 138, ${(frac * 0.42).toFixed(2)})`
              : `rgba(245, 158, 11, ${(frac * 0.34).toFixed(2)})`;
          ctx.lineWidth = 4 + frac * (e.radius * 1.15);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    const bounce = this.getBlastLightBounce(sim, e.x, e.y);

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);

    const bodyColor =
      e.hitFlash > 0
        ? FRACTURE_PALETTE.amberHot
        : e.role === 'turret'
          ? FRACTURE_PALETTE.enemyHeavy
          : FRACTURE_PALETTE.enemyBody;

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = bounce > 0.15 ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 2.4;

    if (e.role === 'drone') {
      // Ala delta compacta con cola abierta y muescas de propulsor
      ctx.beginPath();
      ctx.moveTo(e.radius + 3, 0);
      ctx.lineTo(-e.radius * 0.25, -e.radius * 0.92);
      ctx.lineTo(-e.radius * 1.05, -e.radius * 0.62);
      ctx.lineTo(-e.radius * 0.55, -e.radius * 0.22);
      ctx.lineTo(-e.radius * 0.72, 0);
      ctx.lineTo(-e.radius * 0.55, e.radius * 0.22);
      ctx.lineTo(-e.radius * 1.05, e.radius * 0.62);
      ctx.lineTo(-e.radius * 0.25, e.radius * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fresnel rim light del dron
      ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 2, 0);
      ctx.lineTo(-e.radius * 0.25, -e.radius * 0.86);
      ctx.stroke();
      // Núcleo visor
      ctx.fillStyle = FRACTURE_PALETTE.enemyAccent;
      ctx.fillRect(-2, -3, 7, 6);
      if (waveTier >= 1) {
        ctx.fillStyle = FRACTURE_PALETTE.amber;
        ctx.fillRect(-e.radius * 0.65, -e.radius * 0.55, 5, 2.2);
        ctx.fillRect(-e.radius * 0.65, e.radius * 0.55 - 2.2, 5, 2.2);
      }
    } else if (e.role === 'turret') {
      ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.strokeRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-e.radius + 2, -e.radius + 2, e.radius * 2 - 4, e.radius * 2 - 4);
      // Remaches de esquina por escalado de oleada
      if (waveTier >= 1) {
        ctx.fillStyle = '#E2E8F0';
        const rv = e.radius - 5;
        ctx.fillRect(-rv - 1, -rv - 1, 3, 3);
        ctx.fillRect(rv - 2, -rv - 1, 3, 3);
        ctx.fillRect(-rv - 1, rv - 2, 3, 3);
        ctx.fillRect(rv - 2, rv - 2, 3, 3);
      }
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(2, -7.5, e.radius + 11, 5);
      ctx.fillRect(2, 2.5, e.radius + 11, 5);
      // Núcleo térmico SSS
      const coreGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      coreGlow.addColorStop(0, e.state === 'telegraph' ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.amber);
      coreGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.state === 'telegraph' ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.role === 'rammer') {
      // Ariete hidráulico alargado con pala frontal y pistones laterales
      ctx.fillStyle = '#2B2521';
      ctx.fillRect(-e.radius * 0.65, -e.radius * 0.98, e.radius * 1.1, 4.5);
      ctx.fillRect(-e.radius * 0.65, e.radius * 0.98 - 4.5, e.radius * 1.1, 4.5);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(e.radius + 11, 0);
      ctx.lineTo(e.radius * 0.32, -e.radius * 0.88);
      ctx.lineTo(-e.radius * 1.05, -e.radius * 0.72);
      ctx.lineTo(-e.radius * 1.15, -e.radius * 0.28);
      ctx.lineTo(-e.radius * 0.92, 0);
      ctx.lineTo(-e.radius * 1.15, e.radius * 0.28);
      ctx.lineTo(-e.radius * 1.05, e.radius * 0.72);
      ctx.lineTo(e.radius * 0.32, e.radius * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pala / ariete frontal en ángulo
      ctx.strokeStyle = e.state === 'attack' ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.58)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 10, 0);
      ctx.lineTo(e.radius * 0.34, -e.radius * 0.82);
      ctx.stroke();
      ctx.fillStyle = e.state === 'attack' ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust;
      ctx.fillRect(4, -9, 7, 18);
      if (waveTier >= 1) {
        ctx.fillStyle = FRACTURE_PALETTE.amber;
        ctx.fillRect(-e.radius * 0.55, -5, 6, 10);
      }
    } else if (e.role === 'miner') {
      // Chasis hexagonal industrial con bahía de minas ámbar
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI * 2 * k) / 6;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Anillo interior y núcleo de mina
      ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = e.state === 'telegraph' ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.rust;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Pequeñas compuertas traseras
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(-e.radius - 2, -6, 6, 12);
    } else if (e.role === 'shield') {
      // Plataforma acorazada con escudo frontal grueso direccional
      ctx.fillStyle = e.hitFlash > 0 ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.enemyHeavy;
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.9, -e.radius * 0.85);
      ctx.lineTo(e.radius * 0.9, e.radius * 0.85);
      ctx.lineTo(-e.radius, e.radius * 0.62);
      ctx.lineTo(-e.radius, -e.radius * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Núcleo vulnerable trasero (señal visual clara de flanqueo)
      ctx.fillStyle = FRACTURE_PALETTE.cyan;
      ctx.fillRect(-e.radius - 1, -5, 5, 10);
      // Arco metálico de escudo frontal que deflecta disparos frontales
      const halfArc = (e.shieldArc ?? 1.25) * 0.5;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 6, -halfArc, halfArc);
      ctx.stroke();
      ctx.strokeStyle = e.state === 'telegraph' ? FRACTURE_PALETTE.amberHot : waveTier >= 2 ? FRACTURE_PALETTE.amber : '#E2E8F0';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 6, -halfArc, halfArc);
      ctx.stroke();
      // Franja de advertencia en el centro del escudo
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(e.radius + 2, -4, 6, 8);
    } else {
      // Artillería: base circular blindada con tambor mortero pesado
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = waveTier >= 2 ? FRACTURE_PALETTE.amberHot : 'rgba(253, 230, 138, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius - 2, Math.PI * 0.85, Math.PI * 1.6);
      ctx.stroke();
      ctx.fillStyle = '#2B2521';
      ctx.fillRect(-8, -8, 21, 16);
      ctx.strokeRect(-8, -8, 21, 16);
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(8, -6, 6, 12);
    }

    // Galón discreto de rango por oleada en hostiles veteranos (tier >= 2)
    if (waveTier >= 2) {
      ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -e.radius + 5);
      ctx.lineTo(1, -e.radius + 8);
      ctx.lineTo(6, -e.radius + 5);
      ctx.stroke();
    }
    ctx.restore();

    if (e.hp < e.maxHp) {
      const bw = 34;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = FRACTURE_PALETTE.inkDark;
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 5);
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 11, (bw - 2) * ratio, 3);
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const b = sim.boss;
    if (!b) return;

    const isVoltaic = b.kind === 'voltaic_guardian';
    const isSlag = b.kind === 'slag_sovereign';

    this.drawDynamicShadowAndAO(ctx, b.x, b.y, b.radius * 1.12, 22);

    // Telegrafiado o corredor de embestida (Guardiana Voltáica)
    if (b.state === 'telegraph_dash' || b.state === 'dash') {
      const ang = Math.atan2(b.dashTargetY - b.y, b.dashTargetX - b.x);
      const dist = Math.hypot(b.dashTargetX - b.x, b.dashTargetY - b.y);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      if (b.state === 'telegraph_dash') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
        ctx.fillRect(0, -b.radius * 0.78, dist, b.radius * 1.56);
        ctx.strokeStyle = FRACTURE_PALETTE.cyan;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([14, 10]);
        ctx.strokeRect(0, -b.radius * 0.78, dist, b.radius * 1.56);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
        ctx.fillRect(-dist * 0.2, -b.radius * 0.72, dist * 0.2, b.radius * 1.44);
      }
      ctx.restore();
    }

    // Telegrafiado o anillo expansivo térmico/voltáico
    if (b.state === 'shock_ring') {
      const prog = Math.max(0, 1 - b.stateTimer / 0.85);
      const r = 70 + prog * 310;
      ctx.save();
      ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Telegrafiado o haz láser activo (doble barrido para Soberano de Escoria Mk-V)
    const beamOffsets = isSlag ? [0, Math.PI] : [0];
    if (b.state === 'telegraph_laser') {
      const maxLen = 960;
      ctx.save();
      ctx.strokeStyle = isVoltaic
        ? FRACTURE_PALETTE.cyan
        : b.phase === 3
          ? FRACTURE_PALETTE.amberHot
          : FRACTURE_PALETTE.amber;
      ctx.lineWidth = 2.5 + (sim.tickCount % 4) * 0.6;
      ctx.setLineDash([18, 12]);
      for (const off of beamOffsets) {
        const ang = b.laserAngle + off;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(ang) * maxLen, b.y + Math.sin(ang) * maxLen);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // Arco indicando dirección de barrido (señal no basada solo en color)
      ctx.strokeStyle = isVoltaic ? 'rgba(34, 211, 238, 0.5)' : 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 2;
      for (const off of beamOffsets) {
        const startA = b.laserAngle + off;
        const endA = startA + b.laserSweepDir * 0.42;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 92, Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.state === 'laser') {
      const maxLen = 960;
      ctx.save();
      ctx.lineCap = 'round';
      for (const off of beamOffsets) {
        const ang = b.laserAngle + off;
        const ex = b.x + Math.cos(ang) * maxLen;
        const ey = b.y + Math.sin(ang) * maxLen;
        ctx.strokeStyle = isVoltaic
          ? 'rgba(34, 211, 238, 0.36)'
          : b.phase === 3
            ? 'rgba(234, 88, 12, 0.45)'
            : 'rgba(245, 158, 11, 0.36)';
        ctx.lineWidth = 34 + (sim.tickCount % 3) * 3;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = isVoltaic
          ? FRACTURE_PALETTE.cyan
          : b.phase === 3
            ? FRACTURE_PALETTE.rust
            : FRACTURE_PALETTE.amber;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Anillo visual de transición de fase
    if (b.transitionFlash > 0) {
      ctx.save();
      ctx.globalAlpha = b.transitionFlash * 0.75;
      ctx.strokeStyle = isVoltaic
        ? FRACTURE_PALETTE.cyanCore
        : b.phase === 3
          ? FRACTURE_PALETTE.amberHot
          : FRACTURE_PALETTE.amber;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 14 + (1 - b.transitionFlash) * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(b.x, b.y);

    // Chasis principal diferenciado por jefe
    const sides = isVoltaic ? 6 : isSlag ? 10 : 8;
    const hullGrad = ctx.createRadialGradient(-14, -14, 6, 0, 0, b.radius);
    if (b.hitFlash > 0) {
      hullGrad.addColorStop(0, isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot);
      hullGrad.addColorStop(1, isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber);
    } else if (isVoltaic) {
      hullGrad.addColorStop(0, '#334155');
      hullGrad.addColorStop(0.65, '#18202B');
      hullGrad.addColorStop(1, '#0C1118');
    } else if (isSlag) {
      hullGrad.addColorStop(0, '#6B4230');
      hullGrad.addColorStop(0.62, '#3B231A');
      hullGrad.addColorStop(1, '#1A110E');
    } else {
      hullGrad.addColorStop(0, '#5A5046');
      hullGrad.addColorStop(0.65, '#332C26');
      hullGrad.addColorStop(1, '#1A1613');
    }
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides + Math.PI / sides;
      const px = Math.cos(a) * b.radius;
      const py = Math.sin(a) * b.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fresnel rim light direccional
    ctx.strokeStyle = isVoltaic
      ? 'rgba(103, 232, 249, 0.78)'
      : b.phase === 3
        ? 'rgba(254, 243, 199, 0.85)'
        : 'rgba(253, 230, 138, 0.56)';
    ctx.lineWidth = b.phase === 3 ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius - 3, Math.PI * 0.82, Math.PI * 1.65);
    ctx.stroke();

    // Daño estructural progresivo por fase: grietas incandescentes y placas desprendidas
    if (b.phase >= 2) {
      const crackCount = b.phase === 3 ? 6 : 3;
      ctx.save();
      ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = b.phase === 3 ? 2.6 : 1.8;
      for (let cIdx = 0; cIdx < crackCount; cIdx++) {
        const ca = (Math.PI * 2 * cIdx) / crackCount + 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * 14, Math.sin(ca) * 14);
        ctx.lineTo(Math.cos(ca + 0.14) * (b.radius * 0.56), Math.sin(ca + 0.14) * (b.radius * 0.56));
        ctx.lineTo(Math.cos(ca - 0.08) * (b.radius * 0.92), Math.sin(ca - 0.08) * (b.radius * 0.92));
        ctx.stroke();
      }
      // Placas de blindaje desplazadas en Fase 3
      if (b.phase === 3) {
        ctx.fillStyle = isVoltaic ? '#1E293B' : '#2C1B14';
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 1.6;
        for (const pa of [0.6, 2.3, 4.1]) {
          ctx.save();
          ctx.rotate(pa);
          ctx.translate(b.radius * 0.72, 0);
          ctx.rotate(0.24);
          ctx.fillRect(-6, -10, 12, 20);
          ctx.strokeRect(-6, -10, 12, 20);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Placas orbitales (Dredger / Voltaic) o nodos débiles destructibles (Soberano de Escoria Mk-V)
    if (b.weakNodes.length > 0) {
      for (const node of b.weakNodes) {
        if (node.destroyed) continue;
        const nx = Math.cos(node.angle) * (b.radius + 14);
        const ny = Math.sin(node.angle) * (b.radius + 14);
        ctx.save();
        ctx.translate(nx, ny);
        ctx.fillStyle = node.hitFlash > 0 ? '#FFFFFF' : FRACTURE_PALETTE.amberHot;
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Mini barra de integridad del nodo débil
        const bw = 24;
        const ratio = Math.max(0, node.hp / Math.max(1, node.maxHp));
        ctx.fillStyle = FRACTURE_PALETTE.inkDark;
        ctx.fillRect(-bw / 2, -18, bw, 4);
        ctx.fillStyle = FRACTURE_PALETTE.amber;
        ctx.fillRect(-bw / 2 + 1, -17, (bw - 2) * ratio, 2);
        ctx.restore();
      }
    } else {
      const rot = sim.tickCount * (b.phase === 1 ? 0.025 : 0.04);
      for (let i = 0; i < b.weakNodesActive; i++) {
        const a = rot + i * Math.PI;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 9, -0.62, 0.62);
        ctx.stroke();
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 12.5, -0.62, 0.62);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Núcleo energético SSS del reactor
    const corePulse = 1 + Math.sin(sim.tickCount * (b.phase === 3 ? 0.34 : 0.14)) * 0.12;
    const coreRadius = (b.phase === 3 ? 26 : 19) * corePulse;
    const sss = ctx.createRadialGradient(0, 0, 2, 0, 0, coreRadius * 1.9);
    if (isVoltaic) {
      sss.addColorStop(0, '#FFFFFF');
      sss.addColorStop(0.32, FRACTURE_PALETTE.cyanCore);
      sss.addColorStop(0.68, 'rgba(34, 211, 238, 0.55)');
      sss.addColorStop(1, 'rgba(34, 211, 238, 0)');
    } else if (b.phase === 3) {
      sss.addColorStop(0, '#FFFFFF');
      sss.addColorStop(0.32, FRACTURE_PALETTE.amberHot);
      sss.addColorStop(0.68, 'rgba(234, 88, 12, 0.6)');
      sss.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else if (b.phase === 2) {
      sss.addColorStop(0, FRACTURE_PALETTE.amberHot);
      sss.addColorStop(0.5, 'rgba(234, 88, 12, 0.55)');
      sss.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else {
      sss.addColorStop(0, FRACTURE_PALETTE.amberHot);
      sss.addColorStop(0.5, 'rgba(245, 158, 11, 0.45)');
      sss.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = sss;
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isVoltaic
      ? FRACTURE_PALETTE.cyanCore
      : b.phase === 3
        ? '#FFFFFF'
        : FRACTURE_PALETTE.amberHot;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.phase === 3 ? 15 : 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Emisores frontales direccionales del láser
    for (const off of beamOffsets) {
      ctx.save();
      ctx.rotate(b.laserAngle + off);
      ctx.fillStyle = isVoltaic
        ? FRACTURE_PALETTE.cyan
        : b.state === 'laser' || b.state === 'telegraph_laser'
          ? FRACTURE_PALETTE.amberHot
          : FRACTURE_PALETTE.rust;
      ctx.fillRect(b.radius - 10, -7, 16, 14);
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(b.radius - 10, -7, 16, 14);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawGhost(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const g = sim.ghostState;
    if (!g || sim.phase !== 'PLAYING') return;

    const r = sim.player.radius;
    const ghostChassis: ChassisId = g.chassisId ?? sim.player.chassis.id;
    const ghostWeapon: WeaponId = g.weaponId ?? sim.player.weapon.id;
    ctx.save();
    ctx.translate(g.x, g.y);

    // Etiqueta discreta del fantasma
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(103, 232, 249, 0.72)';
    ctx.fillText('FANTASMA', 0, -r - 12);

    // Chasis translúcido fiel a la silueta grabada
    ctx.save();
    ctx.rotate(g.angle);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.strokeStyle = g.isTurbo ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    traceChassisPath(ctx, ghostChassis, r);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Torreta fantasma fiel al arma grabada
    ctx.save();
    ctx.rotate(g.turretAngle);
    ctx.globalAlpha = 0.46;
    ctx.strokeStyle = FRACTURE_PALETTE.cyan;
    ctx.lineWidth = 1.6;
    strokeTurretWeaponOutline(ctx, ghostWeapon);
    ctx.restore();

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const p = sim.player;
    const bounce = this.getBlastLightBounce(sim, p.x, p.y);
    const hullColor =
      p.hitFlash > 0
        ? FRACTURE_PALETTE.amberHot
        : p.chassis.id === 'siege'
          ? FRACTURE_PALETTE.hullSiege
          : p.chassis.id === 'harpoon'
            ? FRACTURE_PALETTE.hullHarpoon
            : FRACTURE_PALETTE.hullInterceptor;

    // AO de contacto + sombra direccional suave bajo el vehículo
    this.drawDynamicShadowAndAO(ctx, p.x, p.y, p.radius * 1.08, 12);

    // Per-object motion blur del vehículo en turbo o derrape de alta velocidad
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
        traceChassisPath(ctx, p.chassis.id, p.radius);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    // Chasis principal
    ctx.save();
    ctx.rotate(p.angle);

    // Ruedas u orugas industriales diferenciadas por chasis
    ctx.fillStyle = FRACTURE_PALETTE.inkDark;
    const wx = p.radius * 0.62;
    const wy = p.radius * 0.78;
    if (p.chassis.id === 'siege') {
      // Orugas acorazadas anchas
      ctx.fillRect(-p.radius * 0.96, -p.radius * 1.02, p.radius * 1.9, 8);
      ctx.fillRect(-p.radius * 0.96, p.radius * 1.02 - 8, p.radius * 1.9, 8);
    } else if (p.chassis.id === 'harpoon') {
      ctx.fillRect(wx - 7, -wy - 4, 15, 6);
      ctx.fillRect(wx - 7, wy - 2, 15, 6);
      ctx.fillRect(-wx - 9, -wy - 4, 17, 7);
      ctx.fillRect(-wx - 9, wy - 3, 17, 7);
    } else {
      ctx.fillRect(wx - 7, -wy - 2, 13, 5);
      ctx.fillRect(wx - 7, wy - 3, 13, 5);
      ctx.fillRect(-wx - 8, -wy - 3, 15, 6);
      ctx.fillRect(-wx - 8, wy - 3, 15, 6);
    }

    // Casco con gradiente solar metálico
    const hullGrad = ctx.createLinearGradient(-p.radius, -p.radius, p.radius, p.radius);
    hullGrad.addColorStop(0, p.hitFlash > 0 ? FRACTURE_PALETTE.amberHot : '#475569');
    hullGrad.addColorStop(0.5, hullColor);
    hullGrad.addColorStop(1, '#1A1F24');

    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 2.6;
    traceChassisPath(ctx, p.chassis.id, p.radius);
    ctx.fill();
    ctx.stroke();

    // Detalles estructurales únicos por chasis
    if (p.chassis.id === 'siege') {
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(p.radius * 0.86, -p.radius * 0.54, 4.5, p.radius * 1.08);
    } else if (p.chassis.id === 'harpoon') {
      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.radius * 0.9, -p.radius * 0.35);
      ctx.lineTo(p.radius * 1.32, -p.radius * 0.24);
      ctx.moveTo(p.radius * 0.9, p.radius * 0.35);
      ctx.lineTo(p.radius * 1.32, p.radius * 0.24);
      ctx.stroke();
    }

    // Fresnel rim light dinámico (cian si turbo/bono derrape, ámbar si explosión cercana)
    const rimColor = p.isTurbo || sim.driftBonusActive
      ? 'rgba(103, 232, 249, 0.92)'
      : bounce > 0.15
        ? `rgba(253, 230, 138, ${(0.55 + bounce * 0.4).toFixed(2)})`
        : 'rgba(226, 232, 240, 0.56)';
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = p.isTurbo ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-p.radius * 0.92, -p.radius * 0.58);
    ctx.lineTo(p.radius * 0.62, -p.radius * 0.6);
    ctx.lineTo(p.radius * 1.12, -p.radius * 0.24);
    ctx.stroke();

    // Franja de energía cian aliada con SSS
    ctx.fillStyle = p.isTurbo || sim.driftBonusActive ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
    ctx.fillRect(-p.radius * 0.78, -3.5, p.radius * 1.5, 7);

    // Chorro dinámico de turbo escalado por energía restante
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
    }
    ctx.restore();

    // Torreta twin-stick independiente con siluetas marcadas para las 5 armas
    ctx.save();
    ctx.rotate(p.turretAngle);
    const turretGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
    turretGrad.addColorStop(0, '#E2E8F0');
    turretGrad.addColorStop(0.55, FRACTURE_PALETTE.trimSteel);
    turretGrad.addColorStop(1, '#334155');
    ctx.fillStyle = turretGrad;
    ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (p.weapon.id === 'rail') {
      // Lanza de arco: rieles divididos largos con capacitor cian
      ctx.fillStyle = '#334155';
      ctx.fillRect(5, -5.5, 24, 3.6);
      ctx.strokeRect(5, -5.5, 24, 3.6);
      ctx.fillRect(5, 1.9, 24, 3.6);
      ctx.strokeRect(5, 1.9, 24, 3.6);
      ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
      ctx.fillRect(9, -1.6, 17, 3.2);
    } else if (p.weapon.id === 'mortar') {
      // Mortero: tambor corto grueso con collar ámbar
      ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
      ctx.fillRect(3, -7, 17, 14);
      ctx.strokeRect(3, -7, 17, 14);
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(14, -6.5, 6.5, 13);
      ctx.strokeRect(14, -6.5, 6.5, 13);
    } else if (p.weapon.id === 'scatter') {
      // Escopeta de escoria: boca ancha doble ventilada
      ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
      ctx.fillRect(4, -8, 17, 16);
      ctx.strokeRect(4, -8, 17, 16);
      ctx.fillStyle = FRACTURE_PALETTE.rust;
      ctx.fillRect(16, -6.5, 6.5, 5);
      ctx.fillRect(16, 1.5, 6.5, 5);
    } else if (p.weapon.id === 'tesla') {
      // Bobina Tesla: emisor de doble púa cian
      ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
      ctx.fillRect(5, -5, 11, 10);
      ctx.strokeRect(5, -5, 11, 10);
      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.lineTo(25, -6.5);
      ctx.moveTo(15, 4);
      ctx.lineTo(25, 6.5);
      ctx.stroke();
      ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
      ctx.beginPath();
      ctx.arc(22, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cañón rotativo: doble cañón largo con casquillo frontal alternado
      ctx.fillStyle = FRACTURE_PALETTE.panelSurface;
      ctx.fillRect(5, -5, 22, 3.6);
      ctx.strokeRect(5, -5, 22, 3.6);
      ctx.fillRect(5, 1.4, 22, 3.6);
      ctx.strokeRect(5, 1.4, 22, 3.6);
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      ctx.fillRect(19, -5.2, 4, 10.4);
    }

    if (p.muzzleFlash > 0) {
      const mGrad = ctx.createRadialGradient(28, 0, 1, 28, 0, 18);
      mGrad.addColorStop(0, '#FFFFFF');
      mGrad.addColorStop(0.4, p.weapon.id === 'rail' || p.weapon.id === 'tesla' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot);
      mGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(28, 0, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (p.invulnTimer > 0 && sim.tickCount % 6 < 3) {
      ctx.strokeStyle = FRACTURE_PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    ctx.lineCap = 'round';
    for (const proj of sim.projectiles) {
      if (!proj.active) continue;
      if (proj.owner === 'player') {
        const isWarm = proj.weapon === 'mortar' || proj.weapon === 'scatter';
        const color = isWarm ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.cyan;
        // Per-object motion blur direccional escalado por velocidad (sin emborronar la arena)
        if (!sim.reducedMotion) {
          const streak = proj.weapon === 'rail' ? 0.055 : proj.weapon === 'cannon' ? 0.036 : 0.025;
          const tailX = proj.x - proj.vx * streak;
          const tailY = proj.y - proj.vy * streak;
          ctx.save();
          ctx.globalAlpha = proj.weapon === 'rail' ? 0.32 : 0.24;
          ctx.strokeStyle = isWarm ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.cyanCore;
          ctx.lineWidth = proj.weapon === 'rail' ? 9 : proj.radius * 1.6;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(proj.x, proj.y);
          ctx.stroke();
          ctx.restore();
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = proj.weapon === 'rail' ? 5 : 3;
        ctx.beginPath();
        ctx.moveTo(proj.prevX, proj.prevY);
        ctx.lineTo(proj.x, proj.y);
        ctx.stroke();

        ctx.fillStyle = isWarm ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.cyanCore;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (!sim.reducedMotion) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.strokeStyle = FRACTURE_PALETTE.amber;
          ctx.lineWidth = proj.radius * 1.4;
          ctx.beginPath();
          ctx.moveTo(proj.x - proj.vx * 0.03, proj.y - proj.vy * 0.03);
          ctx.lineTo(proj.x, proj.y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = FRACTURE_PALETTE.rust;
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private drawParticlesWithSSS(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const p = sim.player;
    const playerGlowReach = p.isTurbo ? 165 : p.muzzleFlash > 0 && p.weapon.id === 'rail' ? 140 : 0;

    for (const pt of sim.particles) {
      if (!pt.active) continue;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.shape === 'circle') {
        const r = pt.size * (0.65 + (1 - alpha) * 0.8);
        if (!sim.reducedMotion) {
          // Subsurface scattering cálido (explosiones en cadena + proximidad al núcleo del jefe)
          let warmGlow = this.getBlastLightBounce(sim, pt.x, pt.y);
          if (sim.boss) {
            const bd = Math.hypot(pt.x - sim.boss.x, pt.y - sim.boss.y);
            const bossReach = sim.boss.phase === 3 ? 210 : 140;
            if (bd < bossReach) {
              warmGlow = Math.max(warmGlow, (1 - bd / bossReach) * (sim.boss.phase === 3 ? 0.95 : 0.6));
            }
          }
          if (warmGlow > 0.1) {
            const sssGrad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, r * 1.55);
            sssGrad.addColorStop(0, `rgba(254, 243, 199, ${(alpha * warmGlow * 0.9).toFixed(2)})`);
            sssGrad.addColorStop(0.45, `rgba(245, 158, 11, ${(alpha * warmGlow * 0.58).toFixed(2)})`);
            sssGrad.addColorStop(1, 'rgba(182, 162, 130, 0)');
            ctx.fillStyle = sssGrad;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r * 1.55, 0, Math.PI * 2);
            ctx.fill();
          }

          // Subsurface scattering cian (polvo atravesado por escape turbo o Lanza de arco)
          if (playerGlowReach > 0) {
            const pd = Math.hypot(pt.x - p.x, pt.y - p.y);
            if (pd < playerGlowReach) {
              const cyanGlow = (1 - pd / playerGlowReach) * 0.78;
              const cGrad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, r * 1.48);
              cGrad.addColorStop(0, `rgba(207, 250, 254, ${(alpha * cyanGlow).toFixed(2)})`);
              cGrad.addColorStop(0.5, `rgba(34, 211, 238, ${(alpha * cyanGlow * 0.55).toFixed(2)})`);
              cGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
              ctx.fillStyle = cGrad;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, r * 1.48, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 1.6);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawBlastRings(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const r of sim.blastRings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      // Núcleo térmico con dispersión suave
      if (!sim.reducedMotion && alpha > 0.25) {
        const core = ctx.createRadialGradient(r.x, r.y, 4, r.x, r.y, r.radius);
        core.addColorStop(0, `rgba(254, 243, 199, ${(alpha * 0.42).toFixed(2)})`);
        core.addColorStop(0.5, `rgba(245, 158, 11, ${(alpha * 0.22).toFixed(2)})`);
        core.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of sim.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = FRACTURE_PALETTE.inkDark;
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawElectricZones(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const z of sim.electricZones) {
      const lifeRatio = Math.max(0, z.life / Math.max(0.01, z.maxLife));
      ctx.save();
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.3);
      const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
      grad.addColorStop(0.7, 'rgba(14, 165, 233, 0.14)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = FRACTURE_PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pequeñas chispas cruzando la zona electrificada
      if (!sim.reducedMotion) {
        const phase = sim.tickCount * 0.35 + z.id;
        ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(z.x + Math.cos(phase) * z.radius * 0.65, z.y + Math.sin(phase) * z.radius * 0.65);
        ctx.lineTo(z.x + Math.cos(phase + 2.4) * z.radius * 0.5, z.y + Math.sin(phase + 2.4) * z.radius * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawMines(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const m of sim.mines) {
      const armed = m.armTimer <= 0;
      const pulse = m.triggered ? 0.5 + 0.5 * Math.sin(sim.tickCount * 0.8) : 0.3;

      ctx.save();
      ctx.translate(m.x, m.y);

      // Anillo de detonación telegrafiado
      ctx.strokeStyle = m.triggered
        ? FRACTURE_PALETTE.amberHot
        : armed
          ? 'rgba(245, 158, 11, 0.34)'
          : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = m.triggered ? 2.2 : 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, m.blastRadius * (m.triggered ? 0.96 : 0.48), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cuerpo de mina
      ctx.fillStyle = '#2B2521';
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Luz de espoleta
      ctx.fillStyle = m.triggered
        ? FRACTURE_PALETTE.amberHot
        : armed
          ? FRACTURE_PALETTE.amber
          : '#94A3B8';
      ctx.globalAlpha = 0.65 + pulse * 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  private drawLightningArcs(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const arc of sim.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = Math.max(0, arc.life / Math.max(0.01, arc.maxLife));
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = alpha;

      const traceJagged = () => {
        ctx.beginPath();
        ctx.moveTo(arc.points[0].x, arc.points[0].y);
        for (let i = 1; i < arc.points.length; i++) {
          const p0 = arc.points[i - 1];
          const p1 = arc.points[i];
          const mx = (p0.x + p1.x) * 0.5;
          const my = (p0.y + p1.y) * 0.5;
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const jitter = Math.sin(sim.tickCount * 3.1 + i * 7.7) * Math.min(18, len * 0.14);
          ctx.lineTo(mx - (dy / len) * jitter, my + (dx / len) * jitter);
          ctx.lineTo(p1.x, p1.y);
        }
      };

      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 8;
      traceJagged();
      ctx.stroke();

      ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
      ctx.lineWidth = 2.6;
      traceJagged();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, sim: FractureSimulation, w: number, h: number): void {
    const isNarrow = w < 900;
    const mapW = isNarrow ? 116 : 148;
    const mapH = Math.round((ARENA_HEIGHT / ARENA_WIDTH) * mapW);
    const mx = w - mapW - 14;
    const my = isNarrow ? 58 : h - mapH - 46;
    const sx = mapW / ARENA_WIDTH;
    const sy = mapH / ARENA_HEIGHT;

    ctx.save();
    ctx.fillStyle = 'rgba(20, 22, 25, 0.82)';
    ctx.strokeStyle = '#2E333C';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeRect(mx, my, mapW, mapH);

    // Obstáculos estáticos
    ctx.fillStyle = 'rgba(127, 136, 150, 0.45)';
    for (const obs of sim.obstacles) {
      ctx.fillRect(mx + obs.x * sx, my + obs.y * sy, Math.max(2, obs.w * sx), Math.max(2, obs.h * sy));
    }

    // Barriles activos
    ctx.fillStyle = 'rgba(234, 88, 12, 0.72)';
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      ctx.fillRect(mx + b.x * sx - 1.2, my + b.y * sy - 1.2, 2.4, 2.4);
    }

    // Minas activas
    ctx.fillStyle = 'rgba(253, 230, 138, 0.7)';
    for (const m of sim.mines) {
      ctx.fillRect(mx + m.x * sx - 1, my + m.y * sy - 1, 2, 2);
    }

    // Enemigos
    ctx.fillStyle = FRACTURE_PALETTE.amber;
    for (const e of sim.enemies) {
      ctx.beginPath();
      ctx.arc(mx + e.x * sx, my + e.y * sy, e.role === 'shield' ? 2.6 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jefe
    if (sim.boss) {
      ctx.fillStyle = sim.boss.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.strokeStyle = '#141619';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx + sim.boss.x * sx, my + sim.boss.y * sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Jugador
    ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
    ctx.beginPath();
    ctx.arc(mx + sim.player.x * sx, my + sim.player.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D, wx: number, wy: number, weaponId: string): void {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.strokeStyle = weaponId === 'mortar' || weaponId === 'scatter' ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.cyan;
    ctx.lineWidth = 1.8;
    const r = weaponId === 'mortar' ? 14 : weaponId === 'scatter' ? 13 : weaponId === 'tesla' ? 11 : 10;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.moveTo(-r - 5, 0); ctx.lineTo(-r + 3, 0);
    ctx.moveTo(r - 3, 0); ctx.lineTo(r + 5, 0);
    ctx.moveTo(0, -r - 5); ctx.lineTo(0, -r + 3);
    ctx.moveTo(0, r - 3); ctx.lineTo(0, r + 5);
    ctx.stroke();
    ctx.restore();
  }

  private drawOffscreenIndicators(
    ctx: CanvasRenderingContext2D,
    sim: FractureSimulation,
    w: number,
    h: number,
    scale: number,
  ): void {
    const pad = 28;
    for (const e of sim.enemies) {
      const sx = (e.x - sim.camera.x) * scale + w / 2;
      const sy = (e.y - sim.camera.y) * scale + h / 2;
      if (sx >= 10 && sx <= w - 10 && sy >= 10 && sy <= h - 10) continue;
      const ang = Math.atan2(sy - h / 2, sx - w / 2);
      const ix = Math.max(pad, Math.min(w - pad, sx));
      const iy = Math.max(pad + 54, Math.min(h - pad - 54, sy));
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = e.role === 'shield' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 1.4;
      if (e.role === 'turret') {
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeRect(-5, -5, 10, 10);
      } else if (e.role === 'rammer') {
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-1, -6);
        ctx.lineTo(-1, 6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(-7, -5);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
      } else if (e.role === 'artillery') {
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.role === 'miner') {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ka = (Math.PI * 2 * k) / 6;
          if (k === 0) ctx.moveTo(Math.cos(ka) * 6, Math.sin(ka) * 6);
          else ctx.lineTo(Math.cos(ka) * 6, Math.sin(ka) * 6);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.role === 'shield') {
        ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, -0.95, 0.95);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-5, -4.5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 4.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (sim.boss) {
      const bx = (sim.boss.x - sim.camera.x) * scale + w / 2;
      const by = (sim.boss.y - sim.camera.y) * scale + h / 2;
      if (bx < 10 || bx > w - 10 || by < 10 || by > h - 10) {
        const ang = Math.atan2(by - h / 2, bx - w / 2);
        const ix = Math.max(pad + 6, Math.min(w - pad - 6, bx));
        const iy = Math.max(pad + 84, Math.min(h - pad - 54, by));
        ctx.save();
        ctx.translate(ix, iy);
        ctx.rotate(ang);
        ctx.fillStyle = FRACTURE_PALETTE.rust;
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-8, -9);
        ctx.lineTo(-8, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
