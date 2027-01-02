import { FrameTimeMeter, drawTrailRibbon } from '@arcadekernel/renderer-canvas';
import { computeAdaptiveViewScale, computeEffectiveViewScale, screenToWorldPoint } from './cameraMath';
import { DEFAULT_EQUIPPED_COSMETICS, getReticleStyle, getTrailStyle } from './cosmetics';
import {
  drawBossArmorDetails,
  drawDetailedEnemyBody,
  drawDetailedEnemyHealthBar,
  drawDetailedEnemyTelegraphs,
  type ShieldDeflectWaveFX,
} from './enemyRenderer';
import {
  createPlayerVisualState,
  drawDetailedPlayer,
  drawPlayerShellCasings,
  notifyPlayerFiredFX,
  resetPlayerVisualState,
  stepPlayerVisualState,
  type PlayerVisualState,
} from './playerRenderer';
import { getMessages } from './i18n';
import { FRACTURE_PALETTE, FRACTURE_UI_TOKENS } from './palette';
import {
  SUN_DIR_X,
  SUN_DIR_Y,
  bakeArenaAssets,
  type BakedArenaAssets,
  type FracturePuddle,
} from './proceduralTextures';
import { ARENA_HEIGHT, ARENA_WIDTH, type FractureSimulation } from './simulation';
import {
  getBallisticHeight,
  getChassisSilhouettePoints,
  getSlagSecondLaserOffset,
  raycastObstacles,
} from './geometry';
import { hashSeedToUint32 } from './seed';
import {
  createVoronoiCrater,
  createVoronoiShards,
  type VoronoiCrater,
  type VoronoiShard,
} from './voronoi';
import { getBiomeById, type BiomeConfig } from './biomes';
import type {
  ChassisId,
  EnemyRole,
  EquippedCosmetics,
  FractureEnemy,
  FractureEventPayload,
  FractureInput,
  WeaponId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Traza la silueta distintiva de cada chasis (compartida entre jugador, Fresnel rim, motion blur, ghost replay y Skia móvil). */
export function traceChassisPath(ctx: CanvasRenderingContext2D, chassisId: ChassisId, r: number): void {
  const pts = getChassisSilhouettePoints(chassisId, r);
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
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

export { computeAdaptiveViewScale };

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
  private equippedCosmetics: EquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };

  public setEquippedCosmetics(next: EquippedCosmetics): void {
    this.equippedCosmetics = { ...next };
  }

  // Estado puramente visual de fractura Voronoi y FX de fidelidad (no altera la simulación ni hashes de replay)
  private craters: VoronoiCrater[] = [];
  private shards: VoronoiShard[] = [];
  private prevDestroyedBarrels = new Set<number>();
  private prevEnemies = new Map<number, { x: number; y: number; radius: number; role: EnemyRole; angle: number }>();
  private rammerTrails = new Map<number, Array<{ x: number; y: number }>>();
  private playerExhaustFX: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    kind: 'smoke' | 'spark' | 'turbo';
  }> = [];
  private minerDustFX: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    color: string;
  }> = [];
  private shieldDeflectFX: Array<{
    enemyId: number;
    angle: number;
    life: number;
    maxLife: number;
  }> = [];
  private pendingDeflectEvents: Array<{ x: number; y: number }> = [];
  private pendingMineEvents: Array<{ x: number; y: number }> = [];
  private pendingPlayerFired: WeaponId[] = [];
  private prevBrokenBossNodes = new Set<number>();
  private playerVisual: PlayerVisualState = createPlayerVisualState();
  private visualRng = 0x51a7beef;
  private lastBossPhase = 0;
  private lastBossPos = { x: 0, y: 0, radius: 44 };
  private lastSeenTick = -1;
  private lastSeenSector = -1;
  private lastSeenSeed = '';
  private lastRenderMs = 0;
  private readonly nowFn: () => number;

  constructor(nowFn?: () => number) {
    this.nowFn =
      nowFn ??
      (() =>
        typeof globalThis !== 'undefined' && typeof globalThis.performance?.now === 'function'
          ? globalThis.performance.now()
          : Date.now());
  }

  private nextVisRand(): number {
    this.visualRng = (Math.imul(this.visualRng, 1664525) + 1013904223) >>> 0;
    return this.visualRng / 0x100000000;
  }

  /**
   * Recibe eventos puramente visuales de la simulación (sin afectar estado ni replay).
   * Sincroniza la onda de deflexión de escudo y chispas de despliegue de minas con el audio.
   */
  public notifyEvent(ev: FractureEventPayload): void {
    if (ev.type === 'shieldDeflect' && ev.x !== undefined && ev.y !== undefined) {
      this.pendingDeflectEvents.push({ x: ev.x, y: ev.y });
      if (this.pendingDeflectEvents.length > 8) this.pendingDeflectEvents.shift();
    } else if (ev.type === 'mineDeployed' && ev.x !== undefined && ev.y !== undefined) {
      this.pendingMineEvents.push({ x: ev.x, y: ev.y });
      if (this.pendingMineEvents.length > 8) this.pendingMineEvents.shift();
    } else if (ev.type === 'playerFired' && ev.weapon !== undefined) {
      this.pendingPlayerFired.push(ev.weapon);
      if (this.pendingPlayerFired.length > 12) this.pendingPlayerFired.shift();
    }
  }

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
    this.playerExhaustFX = [];
    this.minerDustFX = [];
    this.shieldDeflectFX = [];
    this.pendingDeflectEvents = [];
    this.pendingMineEvents = [];
    this.pendingPlayerFired = [];
    this.prevBrokenBossNodes.clear();
    resetPlayerVisualState(this.playerVisual, sim);
    this.prevDestroyedBarrels = new Set(sim.barrels.filter((b) => b.destroyed).map((b) => b.id));
    this.prevEnemies = new Map(
      sim.enemies.map((e) => [e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role, angle: e.angle }]),
    );
    this.rammerTrails.clear();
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
      this.prevEnemies.set(e.id, { x: e.x, y: e.y, radius: e.radius, role: e.role, angle: e.angle });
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

      // Polvo/chispas de extracción para mineros durante telegraph
      if (!sim.reducedMotion && canEmit && e.role === 'miner' && e.state === 'telegraph' && this.nextVisRand() < 0.45) {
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

    // Procesar eventos pendientes de escudo y minas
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
        const worldAng = Math.atan2(ev.y - bestShield.y, ev.x - bestShield.x);
        const localAng = worldAng - bestShield.angle;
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
      for (const [id, prev] of this.prevEnemies) {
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
      for (const [id] of [...this.prevEnemies]) {
        if (!liveIds.has(id)) this.prevEnemies.delete(id);
      }
    }

    // 3. Transición de fase, nodos débiles destruidos o derrota del jefe
    if (sim.boss) {
      if (canEmit && this.lastBossPhase > 0 && sim.boss.phase > this.lastBossPhase) {
        const s = (baseSeed ^ Math.imul(sim.boss.phase * 31 + sim.tickCount, 3266489917)) >>> 0;
        this.pushCrater(createVoronoiCrater(s, sim.boss.x, sim.boss.y, 88, sim.tickCount));
        this.pushShards(
          createVoronoiShards(s ^ 0x7f4a, sim.boss.x, sim.boss.y, sim.boss.radius, 10, FRACTURE_PALETTE.bossPlateDredger, FRACTURE_PALETTE.amberHot, 1.35),
        );
      }
      sim.boss.weakNodes.forEach((node, idx) => {
        if (node.destroyed && !this.prevBrokenBossNodes.has(idx)) {
          this.prevBrokenBossNodes.add(idx);
          if (canEmit) {
            const nx = sim.boss!.x + Math.cos(node.angle) * (sim.boss!.radius + 10);
            const ny = sim.boss!.y + Math.sin(node.angle) * (sim.boss!.radius + 10);
            const s = (baseSeed ^ Math.imul(idx + 53 + sim.tickCount, 2654435761)) >>> 0;
            this.pushShards(createVoronoiShards(s, nx, ny, 16, 6, FRACTURE_PALETTE.bossPlateSlag, FRACTURE_PALETTE.amberHot, 1.15));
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
          createVoronoiShards(s ^ 0xb055, this.lastBossPos.x, this.lastBossPos.y, this.lastBossPos.radius, 12, FRACTURE_PALETTE.bossPlateDredger, FRACTURE_PALETTE.amberHot, 1.45),
        );
      }
      this.prevBrokenBossNodes.clear();
      this.lastBossPhase = 0;
    }

    // 4. Física visual balística ligera + rodadura y escape/daño del jugador
    if (sim.phase !== 'PAUSED' && sim.phase !== 'CHOICE') {
      const p = sim.player;
      const pSpeed = Math.hypot(p.vx, p.vy);
      const accel = (pSpeed - this.playerVisual.prevSpeed) / Math.max(0.008, dt);

      while (this.pendingPlayerFired.length > 0) {
        const wId = this.pendingPlayerFired.shift();
        if (wId) notifyPlayerFiredFX(this.playerVisual, sim, wId, () => this.nextVisRand());
      }
      stepPlayerVisualState(this.playerVisual, sim, dt);

      // Emisión visual de escape (humo/chispas/turbo) y humo de daño bajo
      if (!sim.reducedMotion && canEmit) {
        const rearX = p.x - Math.cos(p.angle) * (p.radius * 1.08);
        const rearY = p.y - Math.sin(p.angle) * (p.radius * 1.08);
        const rearBaseAng = p.angle + Math.PI;
        if (p.isTurbo) {
          for (let k = 0; k < 2; k++) {
            const ang = rearBaseAng + (this.nextVisRand() - 0.5) * 0.65;
            const spd = 95 + this.nextVisRand() * 115;
            this.playerExhaustFX.push({
              x: rearX + (this.nextVisRand() - 0.5) * 4,
              y: rearY + (this.nextVisRand() - 0.5) * 4,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0.24 + this.nextVisRand() * 0.14,
              maxLife: 0.38,
              size: 2.8 + this.nextVisRand() * 2.5,
              kind: 'turbo',
            });
          }
        } else if (pSpeed > 55 || accel > 120) {
          if (this.nextVisRand() < (accel > 160 ? 0.72 : 0.38)) {
            const ang = rearBaseAng + (this.nextVisRand() - 0.5) * 0.9;
            const spd = 25 + this.nextVisRand() * 55;
            const isSpark = accel > 240 && this.nextVisRand() < 0.38;
            this.playerExhaustFX.push({
              x: rearX,
              y: rearY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: isSpark ? 0.2 : 0.44,
              maxLife: isSpark ? 0.2 : 0.44,
              size: isSpark ? 2.2 : 3.2 + this.nextVisRand() * 2.8,
              kind: isSpark ? 'spark' : 'smoke',
            });
          }
        }

        // Daño progresivo: humo y chispas cuando la integridad baja del 55%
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
        if (this.playerExhaustFX.length > 96) {
          this.playerExhaustFX.splice(0, this.playerExhaustFX.length - 96);
        }
      }

      // Integrar FX locales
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
      if (this.minerDustFX.length > 64) {
        this.minerDustFX.splice(0, this.minerDustFX.length - 64);
      }
      for (let i = this.shieldDeflectFX.length - 1; i >= 0; i--) {
        const w = this.shieldDeflectFX[i];
        w.life -= dt;
        if (w.life <= 0) {
          this.shieldDeflectFX.splice(i, 1);
        }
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

  public screenToWorld(
    sim: FractureSimulation,
    screenX: number,
    screenY: number,
    viewW: number,
    viewH: number,
  ): { x: number; y: number } {
    return screenToWorldPoint(sim.camera, screenX, screenY, viewW, viewH);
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
    const startMs = this.nowFn();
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

    const viewScale = computeEffectiveViewScale(width, height, sim.camera.zoom ?? 1);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(viewScale, viewScale);
    ctx.translate(-sim.camera.x + shakeX, -sim.camera.y + shakeY);

    // 1. Terreno pre-cocinado (procedural noise + losas + grietas + fracturas Voronoi + greebling + AO + sombras)
    ctx.drawImage(assets.arenaCanvas, 0, 0);

    // 1b. Cráteres Voronoi dinámicos persistentes en suelo
    this.drawVoronoiCraters(ctx);

    const biome = getBiomeById(sim.biomeId);
    // 1c. Parches secos autoritativos (arena / chatarra suelta) alineados 1:1 con la física
    this.drawDrySurfaceZones(ctx, sim);
    // 2. Charcos de aceite/refrigerante/escoria/salmuera con planar reflection focalizada
    this.drawPuddlesWithPlanarReflections(ctx, sim, assets.puddles, biome);

    // 3. Huellas de derrape en suelo
    this.drawSkidHistory(ctx, sim);

    // 4. Estelas reales de @arcadekernel/renderer-canvas drawTrailRibbon
    const trailStyle = getTrailStyle(this.equippedCosmetics.trail);
    const customTrail = this.equippedCosmetics.trail !== 'tactical_rubber';
    if (sim.driftTrailLeft.count > 1) {
      drawTrailRibbon(ctx, sim.driftTrailLeft, {
        color: customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.amber,
        innerColor: customTrail ? trailStyle.sparkColor : FRACTURE_PALETTE.amberHot,
        width: 4.5,
      });
    }
    if (sim.driftTrailRight.count > 1) {
      drawTrailRibbon(ctx, sim.driftTrailRight, {
        color: customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.amber,
        innerColor: customTrail ? trailStyle.sparkColor : FRACTURE_PALETTE.amberHot,
        width: 4.5,
      });
    }
    if (sim.turboTrail.count > 1) {
      drawTrailRibbon(ctx, sim.turboTrail, {
        color: customTrail ? trailStyle.turboGlow : FRACTURE_PALETTE.cyan,
        innerColor: customTrail ? trailStyle.turboCore : FRACTURE_PALETTE.cyanCore,
        width: 10,
      });
    }

    this.drawBiomeNarrativeDetails(ctx, sim);
    this.drawElectricZones(ctx, sim);
    this.drawChallengeGates(ctx, sim);
    this.drawSectorEventOverlay(ctx, sim);
    this.drawPickups(ctx, sim);
    this.drawMines(ctx, sim);
    this.drawStoryProps(ctx, sim);
    this.drawBarrels(ctx, sim);
    // Re-dibujar techos de obstáculos con rim solar encima de huellas para mantener profundidad
    this.drawObstacleTops(ctx, sim);
    this.drawEnemyTelegraphs(ctx, sim);
    this.drawBlastRings(ctx, sim);
    this.drawVoronoiShards(ctx, sim);
    this.drawEnemies(ctx, sim);
    this.drawBoss(ctx, sim);
    this.drawMinerDustFX(ctx);
    this.drawPlayerExhaustFX(ctx);
    this.drawGhost(ctx, sim);
    drawPlayerShellCasings(ctx, this.playerVisual.shellCasings);
    this.drawPlayer(ctx, sim);
    this.drawProjectiles(ctx, sim);
    this.drawLightningArcs(ctx, sim);
    this.drawParticlesWithSSS(ctx, sim);
    this.drawFloatingTexts(ctx, sim);

    if (sim.phase === 'PLAYING') {
      this.drawCrosshair(ctx, sim, input.aimWorldX, input.aimWorldY);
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

    this.drawWeatherOverlay(ctx, sim, width, height);
    this.drawDischargeAtmosphere(ctx, sim, width, height);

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

    const frameMs = Math.max(0.5, this.nowFn() - startMs);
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

  private drawDrySurfaceZones(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    if (sim.surfaceZones.length === 0) return;
    ctx.save();
    for (const z of sim.surfaceZones) {
      if (z.isPuddle || z.points.length < 3) continue;
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.rotation);
      ctx.beginPath();
      ctx.moveTo(z.points[0].x, z.points[0].y);
      for (let i = 1; i < z.points.length; i++) {
        ctx.lineTo(z.points[i].x, z.points[i].y);
      }
      ctx.closePath();

      if (z.kind === 'sand') {
        ctx.fillStyle = 'rgba(182, 162, 130, 0.34)';
        ctx.strokeStyle = 'rgba(214, 192, 152, 0.28)';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        // Estrías sutiles de viento/arena (deterministas)
        ctx.strokeStyle = 'rgba(120, 98, 70, 0.2)';
        ctx.lineWidth = 1.4;
        for (let s = -2; s <= 2; s++) {
          const sy = s * (z.ry * 0.28);
          ctx.beginPath();
          ctx.moveTo(-z.rx * 0.52, sy - 4);
          ctx.quadraticCurveTo(0, sy + 5, z.rx * 0.5, sy - 3);
          ctx.stroke();
        }
      } else if (z.kind === 'scrap') {
        ctx.fillStyle = 'rgba(58, 52, 46, 0.38)';
        ctx.strokeStyle = 'rgba(148, 136, 122, 0.3)';
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
        // Fragmentos metálicos planos deterministas
        ctx.fillStyle = 'rgba(116, 108, 98, 0.45)';
        for (let k = 0; k < 6; k++) {
          const a = k * 1.07;
          const ox = Math.cos(a) * z.rx * 0.42;
          const oy = Math.sin(a * 1.3) * z.ry * 0.38;
          ctx.fillRect(ox - 5, oy - 3, 10, 6);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawSkidHistory(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    ctx.save();
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const seg of sim.skidHistory) {
      ctx.globalAlpha = clamp(seg.alpha * 1.15, 0, 1);
      if (seg.quality === 'excellent') {
        ctx.strokeStyle = FRACTURE_PALETTE.cyan;
      } else if (seg.surface === 'slag') {
        ctx.strokeStyle = 'rgba(120, 44, 18, 0.85)';
      } else if (seg.surface === 'brine') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      } else if (seg.surface === 'sand') {
        ctx.strokeStyle = 'rgba(92, 74, 52, 0.72)';
      } else {
        ctx.strokeStyle =
          this.equippedCosmetics.trail !== 'tactical_rubber'
            ? getTrailStyle(this.equippedCosmetics.trail).skidColor
            : FRACTURE_PALETTE.skidMark;
      }
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlayerExhaustFX(ctx: CanvasRenderingContext2D): void {
    if (this.playerExhaustFX.length === 0) return;
    ctx.save();
    for (const fx of this.playerExhaustFX) {
      const ratio = clamp(fx.life / Math.max(0.01, fx.maxLife), 0, 1);
      if (fx.kind === 'turbo') {
        ctx.globalAlpha = ratio * 0.85;
        ctx.fillStyle = ratio > 0.55 ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.cyan;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (0.6 + (1 - ratio) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'spark') {
        ctx.globalAlpha = ratio;
        ctx.fillStyle = FRACTURE_PALETTE.amberHot;
        ctx.fillRect(fx.x - fx.size * 0.5, fx.y - fx.size * 0.5, fx.size, fx.size);
      } else {
        ctx.globalAlpha = ratio * 0.55;
        ctx.fillStyle = FRACTURE_PALETTE.smokeLight;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (0.75 + (1 - ratio) * 0.85), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawMinerDustFX(ctx: CanvasRenderingContext2D): void {
    if (this.minerDustFX.length === 0) return;
    ctx.save();
    for (const fx of this.minerDustFX) {
      const ratio = clamp(fx.life / Math.max(0.01, fx.maxLife), 0, 1);
      ctx.globalAlpha = ratio * 0.72;
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * (0.7 + (1 - ratio) * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawObstacleTops(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    // Barricadas destructibles selectivas (intacta → dañada/agrietada → restos planos)
    for (const obs of sim.obstacles) {
      if (obs.kind !== 'barricade') continue;
      if (obs.destroyed) {
        ctx.save();
        ctx.fillStyle = 'rgba(38, 32, 26, 0.42)';
        ctx.fillRect(obs.x + 2, obs.y + 2, obs.w - 4, obs.h - 4);
        ctx.strokeStyle = 'rgba(180, 128, 72, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(obs.x + 3, obs.y + 3, obs.w - 6, obs.h - 6);
        ctx.setLineDash([]);
        ctx.restore();
        continue;
      }
      const hpRatio = clamp((obs.hp ?? 45) / Math.max(1, obs.maxHp ?? 45), 0, 1);
      const damaged = hpRatio <= 0.55;
      ctx.save();
      // Sombra corta de contacto
      ctx.fillStyle = 'rgba(14, 12, 10, 0.36)';
      ctx.fillRect(obs.x + 6, obs.y + 7, obs.w, obs.h);
      // Cuerpo metálico de chatarra con franja de peligro ámbar
      ctx.fillStyle = damaged ? '#3A312A' : '#4C433A';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = damaged ? '#5A4A3D' : '#6A5B4C';
      ctx.fillRect(obs.x + 3, obs.y + 3, Math.max(0, obs.w - 6), Math.max(0, obs.h - 6));
      // Franjas diagonales de advertencia
      ctx.fillStyle = FRACTURE_PALETTE.amber;
      const horizontal = obs.w >= obs.h;
      const stripeCount = Math.max(2, Math.floor((horizontal ? obs.w : obs.h) / 22));
      for (let i = 0; i < stripeCount; i++) {
        if (horizontal) {
          ctx.fillRect(obs.x + 6 + i * 22, obs.y + obs.h - 7, 10, 4);
        } else {
          ctx.fillRect(obs.x + obs.w - 7, obs.y + 6 + i * 22, 4, 10);
        }
      }
      // Grietas si está dañada
      if (damaged) {
        ctx.strokeStyle = 'rgba(255, 190, 92, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.w * 0.2, obs.y + obs.h * 0.18);
        ctx.lineTo(obs.x + obs.w * 0.52, obs.y + obs.h * 0.54);
        ctx.lineTo(obs.x + obs.w * 0.78, obs.y + obs.h * 0.8);
        ctx.stroke();
      }
      ctx.strokeStyle = damaged ? FRACTURE_PALETTE.amberHot : '#26201A';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.restore();
    }

    // Re-afirmar Fresnel solar y rebote dinámico ámbar en búnkeres cercanos a explosiones
    for (const obs of sim.obstacles) {
      if (obs.destroyed) continue;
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
    vx = 0,
    vy = 0,
    isDrifting = false,
  ): void {
    const speed = Math.hypot(vx, vy);
    const stretch = speed > 20 ? Math.min(0.45, speed / 780) + (isDrifting ? 0.16 : 0) : 0;
    const shiftX = speed > 20 ? -(vx / speed) * Math.min(12, speed * 0.022) : 0;
    const shiftY = speed > 20 ? -(vy / speed) * Math.min(12, speed * 0.022) : 0;
    const moveAngle = speed > 20 ? Math.atan2(vy, vx) : 0.35;

    // Ambient occlusion de contacto directamente bajo el objeto
    const aoGrad = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 1.28);
    aoGrad.addColorStop(0, 'rgba(14, 12, 10, 0.42)');
    aoGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
    ctx.fillStyle = aoGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Soft directional shadow proyectada según altura, vector solar y estiramiento por velocidad/derrape
    const sx = x + SUN_DIR_X * elevation + shiftX;
    const sy = y + SUN_DIR_Y * elevation + shiftY;
    const shGrad = ctx.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius * (1.2 + stretch));
    shGrad.addColorStop(0, 'rgba(14, 12, 10, 0.34)');
    shGrad.addColorStop(1, 'rgba(14, 12, 10, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, radius * (1.15 + stretch), radius * (0.92 - stretch * 0.14), moveAngle, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawStoryProps(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const props = sim.storyProps;
    if (!props || props.length === 0) return;
    const pulse = sim.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(sim.presentationTick * 0.08);
    for (const sp of props) {
      ctx.save();
      ctx.translate(sp.x, sp.y);

      if (sp.destroyed) {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#2A2520';
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, sp.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#57534E';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-sp.radius * 0.5, -sp.radius * 0.35);
        ctx.lineTo(sp.radius * 0.45, sp.radius * 0.4);
        ctx.moveTo(sp.radius * 0.4, -sp.radius * 0.4);
        ctx.lineTo(-sp.radius * 0.45, sp.radius * 0.35);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Shadow
      ctx.fillStyle = 'rgba(14, 12, 10, 0.30)';
      ctx.beginPath();
      ctx.ellipse(4, 5, sp.radius * 1.08, sp.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Non-hue-only interaction ring (dashed when active, solid faded when scanned)
      const ringColor = sp.scanned
        ? 'rgba(148, 163, 184, 0.42)'
        : sp.relicId
          ? FRACTURE_PALETTE.cyan
          : FRACTURE_PALETTE.amber;
      const scanRadius = sp.radius + 32;
      ctx.strokeStyle = ringColor;
      ctx.globalAlpha = sp.scanned ? 0.35 : 0.36 + pulse * 0.24;
      ctx.lineWidth = sp.scanned ? 1.2 : 1.8;
      if (!sp.scanned) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, scanRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Scan progress arc
      if (!sp.scanned && sp.scanProgress > 0.01) {
        ctx.strokeStyle = FRACTURE_PALETTE.cyan;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          scanRadius + 4,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * Math.min(1, sp.scanProgress),
        );
        ctx.stroke();
      }

      // Flat silhouette per prop kind
      ctx.save();
      ctx.rotate(sp.angle);
      const hitTint = sp.hitFlash > 0;

      if (sp.kind === 'abandoned_wreck') {
        ctx.fillStyle = hitTint ? FRACTURE_PALETTE.amberHot : '#4B443E';
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 2.2;
        ctx.fillRect(-sp.radius * 0.95, -sp.radius * 0.62, sp.radius * 1.9, sp.radius * 1.24);
        ctx.strokeRect(-sp.radius * 0.95, -sp.radius * 0.62, sp.radius * 1.9, sp.radius * 1.24);
        // Broken windshield stripe
        ctx.fillStyle = sp.scanned ? '#475569' : '#78350F';
        ctx.fillRect(sp.radius * 0.15, -sp.radius * 0.42, sp.radius * 0.45, sp.radius * 0.84);
        // Exposed chassis bars
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-sp.radius * 0.72, -sp.radius * 0.25);
        ctx.lineTo(-sp.radius * 0.1, 0);
        ctx.lineTo(-sp.radius * 0.68, sp.radius * 0.28);
        ctx.stroke();
      } else if (sp.kind === 'signal_relay') {
        // Hexagonal base
        ctx.fillStyle = hitTint ? FRACTURE_PALETTE.amberHot : '#334155';
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const vx = Math.cos(a) * sp.radius;
          const vy = Math.sin(a) * sp.radius;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Antenna dish bar
        ctx.strokeStyle = sp.scanned ? '#64748B' : FRACTURE_PALETTE.cyan;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-sp.radius * 0.52, 0);
        ctx.lineTo(sp.radius * 0.52, 0);
        ctx.moveTo(0, -sp.radius * 0.52);
        ctx.lineTo(0, sp.radius * 0.52);
        ctx.stroke();
      } else if (sp.kind === 'warning_beacon') {
        // Triangle frame
        ctx.fillStyle = hitTint ? FRACTURE_PALETTE.amberHot : '#1E293B';
        ctx.strokeStyle = sp.scanned ? '#64748B' : FRACTURE_PALETTE.amber;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sp.radius, 0);
        ctx.lineTo(-sp.radius * 0.82, sp.radius * 0.88);
        ctx.lineTo(-sp.radius * 0.82, -sp.radius * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Core indicator
        ctx.fillStyle = sp.scanned ? '#64748B' : FRACTURE_PALETTE.amberHot;
        ctx.beginPath();
        ctx.arc(-sp.radius * 0.12, 0, sp.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.kind === 'valve_pump') {
        const dismantled = (sp.valveStatus ?? sim.valveStatus) === 'dismantled';
        // Carcasa de bomba industrial reconocible
        ctx.fillStyle = hitTint ? FRACTURE_PALETTE.amberHot : '#1E293B';
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 2.4;
        ctx.fillRect(-sp.radius * 0.92, -sp.radius * 0.72, sp.radius * 1.84, sp.radius * 1.44);
        ctx.strokeRect(-sp.radius * 0.92, -sp.radius * 0.72, sp.radius * 1.84, sp.radius * 1.44);
        // Tubería horizontal de la Cuenca
        ctx.fillStyle = '#334155';
        ctx.fillRect(-sp.radius * 1.18, -7, sp.radius * 2.36, 14);
        ctx.strokeRect(-sp.radius * 1.18, -7, sp.radius * 2.36, 14);
        // Válvula secundaria: instalada (acople ámbar) vs desmontada (brida abierta)
        if (dismantled) {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-10, -10, 20, 20);
          ctx.strokeStyle = '#FF4D6D';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-10, -10, 20, 20);
          ctx.beginPath();
          ctx.moveTo(-6, -6);
          ctx.lineTo(6, 6);
          ctx.moveTo(6, -6);
          ctx.lineTo(-6, 6);
          ctx.stroke();
        } else {
          ctx.fillStyle = FRACTURE_PALETTE.amber;
          ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Volante de la válvula
          ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(7, 0);
          ctx.moveTo(0, -7);
          ctx.lineTo(0, 7);
          ctx.stroke();
        }
      } else {
        // black_box_cache: armored square crate with diagonal latch
        const s = sp.radius * 0.82;
        ctx.fillStyle = hitTint ? FRACTURE_PALETTE.amberHot : '#1C1917';
        ctx.strokeStyle = sp.scanned ? '#64748B' : FRACTURE_PALETTE.cyan;
        ctx.lineWidth = 2.2;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.fillStyle = sp.scanned ? '#475569' : FRACTURE_PALETTE.amber;
        ctx.fillRect(-s * 0.65, -s * 0.2, s * 1.3, s * 0.4);
      }
      ctx.restore();

      // Anillo de progreso mantenido para la válvula secundaria
      if (sp.kind === 'valve_pump' && (sp.valveStatus ?? sim.valveStatus) !== 'dismantled') {
        const hold = Math.max(0, Math.min(1, sp.holdProgress ?? 0));
        if (hold > 0.01) {
          ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hold);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(14, 15, 20, 0.85)';
        ctx.fillRect(-20, sp.radius + 9, 40, 15);
        ctx.fillStyle = FRACTURE_PALETTE.amberHot;
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('[E]', 0, sp.radius + 16.5);
      }

      // Non-hue-only relic diamond badge above unscanned/intact relic props
      if (!sp.scanned && sp.relicId) {
        const badgeY = -sp.radius - 11 - (sim.reducedMotion ? 0 : pulse * 2.5);
        ctx.fillStyle = FRACTURE_PALETTE.cyan;
        ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, badgeY - 6);
        ctx.lineTo(5, badgeY);
        ctx.lineTo(0, badgeY + 6);
        ctx.lineTo(-5, badgeY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Check glyph when scanned
      if (sp.scanned) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(-1, 4);
        ctx.lineTo(6, -5);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawBiomeNarrativeDetails(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const cx = ARENA_WIDTH / 2;
    const cy = ARENA_HEIGHT / 2;
    ctx.save();

    if (sim.biomeId === 'patio_ocre') {
      // Marcas de neumáticos cruzadas, señalética militar borrada y cajas de suministro de la escuadra 04
      ctx.strokeStyle = 'rgba(54, 44, 34, 0.26)';
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.moveTo(120, cy + 280);
      ctx.quadraticCurveTo(cx - 260, cy + 40, cx + 180, cy - 260);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(180, cy + 310);
      ctx.quadraticCurveTo(cx - 200, cy + 75, cx + 240, cy - 225);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cajas abandonadas y marca militar 04
      ctx.fillStyle = 'rgba(66, 56, 46, 0.48)';
      ctx.strokeStyle = 'rgba(20, 18, 16, 0.45)';
      ctx.lineWidth = 1.5;
      for (const [bx, by] of [
        [cx - 560, cy - 120],
        [cx - 532, cy - 110],
        [cx + 490, cy + 160],
      ]) {
        ctx.fillRect(bx, by, 24, 18);
        ctx.strokeRect(bx, by, 24, 18);
      }
      ctx.fillStyle = 'rgba(244, 243, 239, 0.22)';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('SQD-04 // ↗', cx - 560, cy - 134);
    } else if (sim.biomeId === 'fundicion_ceniza') {
      // Líneas de producción de filtros, cartuchos y raciones con destino al Salar
      const beltX = cx;
      const offset = sim.reducedMotion ? 0 : (sim.presentationTick * 0.65) % 42;
      ctx.fillStyle = 'rgba(34, 30, 28, 0.56)';
      ctx.fillRect(beltX - 36, 90, 72, ARENA_HEIGHT - 180);
      ctx.strokeStyle = 'rgba(120, 113, 108, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(beltX - 36, 90, 72, ARENA_HEIGHT - 180);
      for (let y = 110; y < ARENA_HEIGHT - 110; y += 42) {
        const cyItem = y - offset;
        if (cyItem < 96 || cyItem > ARENA_HEIGHT - 108) continue;
        // Filtro / cartucho sellado
        ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.fillRect(beltX - 18, cyItem, 16, 12);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
        ctx.fillRect(beltX + 4, cyItem + 1, 14, 10);
      }
      ctx.fillStyle = 'rgba(244, 243, 239, 0.26)';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DESTINO → SALAR', beltX, 116);
      ctx.textAlign = 'left';
    } else if (sim.biomeId === 'salar_industrial') {
      // Gran línea industrial atravesando el escenario desde el núcleo hasta la compuerta norte
      const d = sim.discharge;
      const activeGlow =
        d.phase === 'warning' || d.phase === 'surge' || d.phase === 'interrupted'
          ? d.intensity
          : 0;
      const pulseY = sim.reducedMotion
        ? cy
        : ARENA_HEIGHT - 80 - ((sim.presentationTick * 7.5) % (ARENA_HEIGHT - 140));

      // Tubería principal aislada + cables de control
      ctx.fillStyle = 'rgba(30, 41, 59, 0.76)';
      ctx.fillRect(cx - 28, 36, 56, ARENA_HEIGHT - 72);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 28, 36, 56, ARENA_HEIGHT - 72);
      // Cables laterales
      ctx.strokeStyle = activeGlow > 0 ? `rgba(34, 211, 238, ${(0.25 + activeGlow * 0.65).toFixed(2)})` : 'rgba(56, 189, 248, 0.20)';
      ctx.lineWidth = 2.5;
      for (const ox of [-40, 40]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, 36);
        ctx.lineTo(cx + ox, ARENA_HEIGHT - 36);
        ctx.stroke();
      }
      // Silueta de la compuerta monumental al norte
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(cx - 120, 12, 240, 34);
      ctx.strokeStyle = d.phase === 'surge' ? FRACTURE_PALETTE.cyanCore : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - 120, 12, 240, 34);
      ctx.fillStyle = 'rgba(244, 243, 239, 0.36)';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COMPUERTA // CUENCA BAJA ↓', cx, 32);
      ctx.textAlign = 'left';

      // Onda luminosa recorriendo la tubería en descargas
      if (activeGlow > 0.05) {
        const g = ctx.createRadialGradient(cx, pulseY, 6, cx, pulseY, 96);
        const col = d.phase === 'interrupted' ? '245, 158, 11' : '34, 211, 238';
        g.addColorStop(0, `rgba(${col}, ${(0.48 * activeGlow).toFixed(2)})`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx - 110, pulseY - 96, 220, 192);
      }
    }

    ctx.restore();
  }

  private drawDischargeAtmosphere(
    ctx: CanvasRenderingContext2D,
    sim: FractureSimulation,
    width: number,
    height: number,
  ): void {
    const d = sim.discharge;
    if (!d || d.intensity <= 0.04) return;
    if (sim.biomeId !== 'fundicion_ceniza' && sim.biomeId !== 'salar_industrial') return;
    ctx.save();
    const isSalt = sim.biomeId === 'salar_industrial';
    const alpha = Math.min(0.18, d.intensity * (sim.reducedMotion ? 0.08 : 0.16));
    ctx.fillStyle =
      d.phase === 'interrupted'
        ? `rgba(245, 158, 11, ${alpha.toFixed(3)})`
        : isSalt
          ? `rgba(34, 211, 238, ${alpha.toFixed(3)})`
          : `rgba(245, 158, 11, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    if (!sim.reducedMotion && (d.phase === 'warning' || d.phase === 'surge')) {
      ctx.fillStyle = isSalt ? 'rgba(226, 232, 240, 0.35)' : 'rgba(253, 230, 138, 0.28)';
      for (let i = 0; i < 14; i++) {
        const px = ((i * 197 + sim.presentationTick * (i % 3 + 1)) % Math.max(1, width));
        const py = ((i * 113 + sim.presentationTick * 2.2) % Math.max(1, height));
        ctx.fillRect(px, py, 2.5, 2.5);
      }
    }
    ctx.restore();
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
    const pulse = sim.reducedMotion ? 1 : 1 + Math.sin(sim.tickCount * 0.16) * 0.1;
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

      // Halo SSS diferenciado por tipo de botín
      const glow = ctx.createRadialGradient(0, 0, 1.5, 0, 0, item.kind === 'turbo' ? 21 : 18);
      glow.addColorStop(
        0,
        item.kind === 'repair'
          ? 'rgba(61, 220, 151, 0.44)'
          : item.kind === 'turbo'
            ? 'rgba(34, 211, 238, 0.5)'
            : 'rgba(234, 179, 8, 0.4)',
      );
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, item.kind === 'turbo' ? 21 : 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
      ctx.lineWidth = 2;

      if (item.kind === 'repair') {
        ctx.fillRect(-7, -3, 14, 6);
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillStyle = FRACTURE_PALETTE.pureWhite;
        ctx.fillRect(-1.5, -1.5, 3, 3);
      } else if (item.kind === 'turbo') {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = FRACTURE_PALETTE.cyanCore;
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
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
        ctx.fillStyle = FRACTURE_PALETTE.amberHot;
        ctx.beginPath();
        ctx.arc(-1.8, -1.8, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    drawDetailedEnemyTelegraphs(ctx, sim.enemies, sim.tickCount, sim.wave, sim.reducedMotion, sim.obstacles);
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    for (const e of sim.enemies) {
      this.drawSingleEnemy(ctx, sim, e);
    }
  }

  private drawSingleEnemy(ctx: CanvasRenderingContext2D, sim: FractureSimulation, e: FractureEnemy): void {
    const elevation = e.role === 'drone' ? 20 : e.role === 'turret' ? 14 : 11;
    const waveTier = Math.min(3, Math.floor((sim.wave - 1) / 2));
    this.drawDynamicShadowAndAO(ctx, e.x, e.y, e.radius, elevation, e.vx, e.vy, false);

    // Cinta cálida con gradiente y ondas de distorsión de calor para embestidores en carga
    if (e.role === 'rammer' && e.state === 'attack') {
      const trail = this.rammerTrails.get(e.id);
      if (trail && trail.length > 1) {
        const tail = trail[0];
        const head = trail[trail.length - 1];
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        grad.addColorStop(0, 'rgba(234, 88, 12, 0)');
        grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.34)');
        grad.addColorStop(1, 'rgba(254, 243, 199, 0.52)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = e.radius * 1.1;
        ctx.beginPath();
        trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        // Ondas sutiles de distorsión térmica lateral (se desactivan en reducedMotion)
        if (!sim.reducedMotion) {
          ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
          ctx.globalAlpha = 0.24;
          ctx.lineWidth = 1.6;
          for (let t = 1; t < trail.length; t += 2) {
            const p0 = trail[t - 1];
            const p1 = trail[t];
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const wob = Math.sin(sim.tickCount * 0.55 + t) * 4.5;
            const nx = (-dy / len) * (e.radius * 0.42 + wob);
            const ny = (dx / len) * (e.radius * 0.42 + wob);
            ctx.beginPath();
            ctx.moveTo(p0.x + nx, p0.y + ny);
            ctx.lineTo(p1.x - nx * 0.5, p1.y - ny * 0.5);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    const bounce = this.getBlastLightBounce(sim, e.x, e.y);
    let deflectWave: ShieldDeflectWaveFX | undefined;
    if (e.role === 'shield') {
      const fx = this.shieldDeflectFX.find((w) => w.enemyId === e.id);
      if (fx) {
        deflectWave = { progress: 1 - fx.life / Math.max(0.01, fx.maxLife), angle: fx.angle };
      }
    }

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    drawDetailedEnemyBody(ctx, e, sim.tickCount, waveTier, bounce, sim.reducedMotion, deflectWave);
    ctx.restore();

    drawDetailedEnemyHealthBar(ctx, e, waveTier);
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

    // Telegrafiado o anillo expansivo térmico/voltáico (duración 0.78s sincronizada con simulation.ts)
    if (b.state === 'shock_ring') {
      const prog = clamp(1 - b.stateTimer / 0.78, 0, 1);
      const r = 70 + prog * 210;
      ctx.save();
      ctx.fillStyle = `rgba(234, 88, 12, ${(0.06 + prog * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 280, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.rust;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, 280, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = isVoltaic ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Telegrafiado o haz láser activo (doble barrido sincronizado con getSlagSecondLaserOffset y recortado por búnkeres)
    const rage = clamp(1 - b.hp / Math.max(1, b.maxHp), 0, 1);
    const beamOffsets = isSlag ? [0, getSlagSecondLaserOffset(rage)] : [0];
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
        const ray = raycastObstacles(b.x, b.y, ang, maxLen, sim.obstacles, 0);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ray.x, ray.y);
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
        const ray = raycastObstacles(b.x, b.y, ang, maxLen, sim.obstacles, 0);
        const ex = ray.x;
        const ey = ray.y;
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

        // Chispas de impacto cuando un búnker bloquea el láser
        if (ray.hit) {
          const hitGlow = ctx.createRadialGradient(ex, ey, 2, ex, ey, 24);
          hitGlow.addColorStop(0, FRACTURE_PALETTE.pureWhite);
          hitGlow.addColorStop(0.45, isVoltaic ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot);
          hitGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = hitGlow;
          ctx.beginPath();
          ctx.arc(ex, ey, 24, 0, Math.PI * 2);
          ctx.fill();
        }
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

    // Detalles mecánicos de blindaje interior, costillas, remaches y ventilaciones
    drawBossArmorDetails(ctx, b, sides, isVoltaic, isSlag);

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
    ctx.fillText(getMessages().sim.ghostLabel, 0, -r - 12);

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
    // Señal diegética discreta de calidad de derrape (sin añadir ruido al HUD)
    if (sim.driftQuality === 'stable' || sim.driftQuality === 'excellent') {
      const p = sim.player;
      const isExc = sim.driftQuality === 'excellent';
      const pulse = sim.reducedMotion ? 1 : 0.85 + Math.sin(sim.tickCount * 0.25) * 0.15;
      ctx.save();
      ctx.strokeStyle = isExc ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = isExc ? 2.6 : 1.9;
      ctx.globalAlpha = (isExc ? 0.65 : 0.42) * pulse;
      ctx.beginPath();
      const spread = isExc ? 1.15 : 0.82;
      ctx.arc(p.x, p.y, p.radius + 9, p.angle + Math.PI - spread, p.angle + Math.PI + spread);
      ctx.stroke();
      ctx.restore();
    }

    // Arcos breves direccionales de Near Miss (rama estática si reducedMotion === true)
    if (sim.nearMissArcs.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const arc of sim.nearMissArcs) {
        const lifeRatio = clamp(arc.life / Math.max(0.01, arc.maxLife), 0, 1);
        const expand = sim.reducedMotion ? 0 : (1 - lifeRatio) * 14;
        ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
        ctx.lineWidth = 2.6 * (sim.reducedMotion ? 1 : 0.6 + lifeRatio * 0.6);
        ctx.globalAlpha = sim.reducedMotion ? 0.72 * lifeRatio : 0.9 * lifeRatio;
        ctx.beginPath();
        ctx.arc(
          sim.player.x,
          sim.player.y,
          sim.player.radius + 14 + expand,
          arc.angle - 0.55,
          arc.angle + 0.55,
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    const bounce = this.getBlastLightBounce(sim, sim.player.x, sim.player.y);
    drawDetailedPlayer(
      ctx,
      sim,
      this.playerVisual,
      bounce,
      (x, y, r, elev, vx, vy, drifting) => this.drawDynamicShadowAndAO(ctx, x, y, r, elev, vx, vy, drifting),
      this.equippedCosmetics.livery,
    );
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    ctx.lineCap = 'round';
    for (const proj of sim.projectiles) {
      if (!proj.active) continue;
      const ang = Math.atan2(proj.vy, proj.vx);

      if (proj.owner === 'player') {
        if (proj.weapon === 'mortar') {
          // Proyectil 2.5D parabólico con sombra en suelo
          const prog = clamp(1 - proj.ttl / Math.max(0.01, proj.maxTtl), 0, 1);
          const h = getBallisticHeight(prog);
          const lift = h * (proj.submunition ? 20 : 44);
          const scale = 1 + h * (proj.submunition ? 0.25 : 0.48);

          ctx.save();
          ctx.fillStyle = 'rgba(11, 12, 15, 0.36)';
          ctx.beginPath();
          ctx.ellipse(proj.x, proj.y + 3, proj.radius * (1.05 - h * 0.3), proj.radius * (0.72 - h * 0.2), 0, 0, Math.PI * 2);
          ctx.fill();

          const py = proj.y - lift;
          ctx.translate(proj.x, py);
          ctx.scale(scale, scale);
          ctx.fillStyle = proj.submunition ? FRACTURE_PALETTE.rust : FRACTURE_PALETTE.amber;
          ctx.strokeStyle = FRACTURE_PALETTE.inkDark;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = FRACTURE_PALETTE.amberHot;
          ctx.beginPath();
          ctx.arc(-proj.radius * 0.25, -proj.radius * 0.25, proj.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        if (proj.weapon === 'rail') {
          // Lanza de arco: estela ionizada larga + anillo de choque perpendicular
          if (!sim.reducedMotion) {
            const tailX = proj.x - proj.vx * 0.055;
            const tailY = proj.y - proj.vy * 0.055;
            ctx.save();
            ctx.globalAlpha = 0.35;
            ctx.strokeStyle = FRACTURE_PALETTE.cyan;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(proj.x, proj.y);
            ctx.stroke();
            ctx.restore();
          }
          ctx.strokeStyle = FRACTURE_PALETTE.cyan;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(proj.prevX, proj.prevY);
          ctx.lineTo(proj.x, proj.y);
          ctx.stroke();

          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(ang);
          ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(-6, 0, 2.5, proj.radius * 1.4, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = FRACTURE_PALETTE.pureWhite;
          ctx.beginPath();
          ctx.ellipse(0, 0, proj.radius * 1.6, proj.radius * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        if (proj.weapon === 'scatter') {
          // Escopeta: posta incandescente alargada en cuña
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(ang);
          ctx.fillStyle = FRACTURE_PALETTE.rust;
          ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(proj.radius * 1.7, 0);
          ctx.lineTo(-proj.radius * 1.1, -proj.radius * 0.72);
          ctx.lineTo(-proj.radius * 0.6, 0);
          ctx.lineTo(-proj.radius * 1.1, proj.radius * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          continue;
        }

        // Cañón rotativo (con énfasis visual en cada 3er tiro finisher)
        const isFinisher = proj.radius > 4.8;
        if (!sim.reducedMotion) {
          ctx.save();
          ctx.globalAlpha = isFinisher ? 0.36 : 0.24;
          ctx.strokeStyle = isFinisher ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.cyanCore;
          ctx.lineWidth = proj.radius * 1.7;
          ctx.beginPath();
          ctx.moveTo(proj.x - proj.vx * 0.036, proj.y - proj.vy * 0.036);
          ctx.lineTo(proj.x, proj.y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = isFinisher ? FRACTURE_PALETTE.amber : FRACTURE_PALETTE.cyan;
        ctx.lineWidth = isFinisher ? 3.8 : 3;
        ctx.beginPath();
        ctx.moveTo(proj.prevX, proj.prevY);
        ctx.lineTo(proj.x, proj.y);
        ctx.stroke();

        ctx.fillStyle = isFinisher ? FRACTURE_PALETTE.amberHot : FRACTURE_PALETTE.cyanCore;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.weapon === 'enemy_mortar') {
        // Bomba enemiga parabólica 2.5D con sombra conectada al suelo
        const prog = clamp(1 - proj.ttl / Math.max(0.01, proj.maxTtl), 0, 1);
        const h = getBallisticHeight(prog);
        const lift = h * 58;
        const scale = 1 + h * 0.52;

        ctx.save();
        ctx.fillStyle = 'rgba(11, 12, 15, 0.42)';
        ctx.beginPath();
        ctx.ellipse(proj.x, proj.y + 4, proj.radius * (1.2 - h * 0.35), proj.radius * (0.8 - h * 0.25), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(proj.x, proj.y - lift);
        ctx.scale(scale, scale);
        ctx.fillStyle = FRACTURE_PALETTE.enemyHeavy;
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = FRACTURE_PALETTE.threatPulse;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Dardo hostil afilado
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
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.rotate(ang);
        ctx.fillStyle = FRACTURE_PALETTE.rust;
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(proj.radius * 1.5, 0);
        ctx.lineTo(-proj.radius, -proj.radius * 0.85);
        ctx.lineTo(-proj.radius * 0.55, 0);
        ctx.lineTo(-proj.radius, proj.radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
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

  private drawChallengeGates(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const ch = sim.challenge;
    if (!ch || ch.gates.length === 0) return;
    for (const gate of ch.gates) {
      const isCurrent = gate.index === ch.currentGateIndex && !gate.passed;
      const isNext = gate.index === ch.currentGateIndex + 1 && !gate.passed;
      const half = gate.width * 0.5;
      ctx.save();
      ctx.translate(gate.x, gate.y);
      ctx.rotate(gate.angle);
      if (gate.passed) {
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = FRACTURE_PALETTE.repair;
        ctx.lineWidth = 3;
      } else if (isCurrent) {
        const pulse = sim.reducedMotion ? 1 : 0.78 + Math.sin(sim.tickCount * 0.24) * 0.22;
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
        ctx.lineWidth = 6;
      } else if (isNext) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 3.5;
      } else {
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = FRACTURE_PALETTE.amber;
        ctx.lineWidth = 2;
      }
      ctx.beginPath();
      ctx.moveTo(0, -half);
      ctx.lineTo(0, half);
      ctx.stroke();

      // Postes terminales del arco
      ctx.fillStyle = isCurrent ? FRACTURE_PALETTE.cyanCore : FRACTURE_PALETTE.amberHot;
      ctx.beginPath();
      ctx.arc(0, -half, isCurrent ? 7 : 5, 0, Math.PI * 2);
      ctx.arc(0, half, isCurrent ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();

      // Número de puerta en orientación derecha
      ctx.rotate(-gate.angle);
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = gate.passed ? FRACTURE_PALETTE.repair : FRACTURE_PALETTE.pureWhite;
      ctx.fillText(String(gate.index + 1), 0, -half - 10);
      ctx.restore();
    }
  }

  private drawSectorEventOverlay(ctx: CanvasRenderingContext2D, sim: FractureSimulation): void {
    const ev = sim.sectorEvent;
    if (!ev || ev.phase === 'resolved') return;
    if (ev.kind === 'convoy' && ev.waypoints.length >= 2) {
      ctx.save();
      ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -sim.tickCount * 1.4;
      ctx.beginPath();
      ev.waypoints.forEach((wp, i) => {
        if (i === 0) ctx.moveTo(wp.x, wp.y);
        else ctx.lineTo(wp.x, wp.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      if (ev.targetId) {
        const target = sim.enemies.find((en) => en.id === ev.targetId);
        if (target) {
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = FRACTURE_PALETTE.amberHot;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(target.x, target.y, target.radius + 11, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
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
    ctx.fillStyle = FRACTURE_UI_TOKENS.scrimHud;
    ctx.strokeStyle = FRACTURE_UI_TOKENS.borderStrong;
    ctx.lineWidth = 1.25;
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeRect(mx, my, mapW, mapH);

    // Obstáculos estáticos
    ctx.fillStyle = 'rgba(146, 150, 161, 0.36)';
    for (const obs of sim.obstacles) {
      ctx.fillRect(mx + obs.x * sx, my + obs.y * sy, Math.max(2, obs.w * sx), Math.max(2, obs.h * sy));
    }

    // Barriles activos
    ctx.fillStyle = 'rgba(255, 99, 61, 0.78)';
    for (const b of sim.barrels) {
      if (b.destroyed) continue;
      ctx.fillRect(mx + b.x * sx - 1.2, my + b.y * sy - 1.2, 2.4, 2.4);
    }

    // Minas activas
    ctx.fillStyle = 'rgba(232, 193, 93, 0.78)';
    for (const m of sim.mines) {
      ctx.fillRect(mx + m.x * sx - 1, my + m.y * sy - 1, 2, 2);
    }

    // Enemigos diferenciados por rol
    for (const e of sim.enemies) {
      const ex = mx + e.x * sx;
      const ey = my + e.y * sy;
      ctx.fillStyle = e.role === 'shield' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amber;
      if (e.role === 'turret') {
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      } else if (e.role === 'artillery') {
        ctx.beginPath();
        ctx.moveTo(ex, ey - 2.6);
        ctx.lineTo(ex + 2.6, ey);
        ctx.lineTo(ex, ey + 2.6);
        ctx.lineTo(ex - 2.6, ey);
        ctx.closePath();
        ctx.fill();
      } else if (e.role === 'shield') {
        ctx.strokeStyle = FRACTURE_PALETTE.cyanCore;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.8, e.angle - 0.9, e.angle + 0.9);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ex, ey, e.role === 'rammer' ? 2.4 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Jefe con anillo pulsante
    if (sim.boss) {
      const bx = mx + sim.boss.x * sx;
      const by = my + sim.boss.y * sy;
      if (!sim.reducedMotion) {
        const ringR = 5.5 + Math.sin(sim.tickCount * 0.25) * 1.4;
        ctx.strokeStyle = sim.boss.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = sim.boss.kind === 'voltaic_guardian' ? FRACTURE_PALETTE.cyanCore : FRACTURE_UI_TOKENS.error;
      ctx.strokeStyle = FRACTURE_UI_TOKENS.bg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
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

  private drawCrosshair(ctx: CanvasRenderingContext2D, sim: FractureSimulation, wx: number, wy: number): void {
    const p = sim.player;
    const weaponId = p.weapon.id;
    const cooldownRatio = p.weapon.cooldown > 0 ? clamp(p.fireCooldown / p.weapon.cooldown, 0, 1) : 0;
    const recoilBloom = Math.max(this.playerVisual.centerRecoil, this.playerVisual.leftRecoil, this.playerVisual.rightRecoil) * 4.5;
    const isScatterWide = weaponId === 'scatter' && sim.getScatterCycle() % 2 === 1;
    const baseR =
      (weaponId === 'mortar' ? 14 : weaponId === 'scatter' ? (isScatterWide ? 16 : 11) : weaponId === 'tesla' ? 11 : 10) +
      recoilBloom;

    const retStyle = getReticleStyle(this.equippedCosmetics.reticle);
    const useCustomReticle = this.equippedCosmetics.reticle !== 'standard';
    ctx.save();
    ctx.translate(wx, wy);
    ctx.strokeStyle = sim.driftBonusActive
      ? FRACTURE_PALETTE.cyanCore
      : useCustomReticle
        ? retStyle.color
        : weaponId === 'mortar' || weaponId === 'scatter'
          ? FRACTURE_UI_TOKENS.warning
          : FRACTURE_UI_TOKENS.text;
    ctx.fillStyle = retStyle.ringFill;
    ctx.lineWidth = 1.6;
    if (retStyle.shape === 'cyan_diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -baseR - 2);
      ctx.lineTo(baseR + 2, 0);
      ctx.lineTo(0, baseR + 2);
      ctx.lineTo(-baseR - 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    } else if (retStyle.shape === 'industrial_cross') {
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-baseR - 6, 0); ctx.lineTo(-4, 0);
      ctx.moveTo(4, 0); ctx.lineTo(baseR + 6, 0);
      ctx.moveTo(0, -baseR - 6); ctx.lineTo(0, -4);
      ctx.moveTo(0, 4); ctx.lineTo(0, baseR + 6);
      ctx.stroke();
    } else if (retStyle.shape === 'mortar_ring') {
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.moveTo(-baseR - 5, 0); ctx.lineTo(-baseR + 3, 0);
      ctx.moveTo(baseR - 3, 0); ctx.lineTo(baseR + 5, 0);
      ctx.moveTo(0, -baseR - 5); ctx.lineTo(0, -baseR + 3);
      ctx.moveTo(0, baseR - 3); ctx.lineTo(0, baseR + 5);
      ctx.stroke();
    }

    // Arco de recarga en el retículo para armas lentas
    if (cooldownRatio > 0.02 && weaponId !== 'cannon') {
      ctx.strokeStyle = weaponId === 'rail' || weaponId === 'tesla' ? FRACTURE_PALETTE.cyan : FRACTURE_PALETTE.amberHot;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, baseR + 4, -Math.PI * 0.5, -Math.PI * 0.5 + (1 - cooldownRatio) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    sim: FractureSimulation,
    w: number,
    h: number,
  ): void {
    const weather = sim.weather;
    if (!weather || weather.intensity <= 0.01) return;
    const intensity = clamp(weather.intensity, 0, 1);
    const t = sim.reducedMotion ? 0 : sim.tickCount * 0.016;

    ctx.save();
    if (weather.kind === 'sandstorm') {
      const grad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.25,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72,
      );
      grad.addColorStop(0, `rgba(218, 165, 92, ${(intensity * 0.08).toFixed(3)})`);
      grad.addColorStop(1, `rgba(196, 128, 52, ${(intensity * 0.34).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (!sim.reducedMotion) {
        ctx.strokeStyle = `rgba(242, 206, 146, ${(intensity * 0.26).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 18; i++) {
          const seed = i * 97.3;
          const x = ((seed * 13 + t * 420) % (w + 160)) - 80;
          const y = (seed * 29) % h;
          ctx.moveTo(x, y);
          ctx.lineTo(x + 48, y + 6);
        }
        ctx.stroke();
      }
    } else if (weather.kind === 'crosswind') {
      const dir = Math.cos(weather.windAngle) >= 0 ? 1 : -1;
      ctx.strokeStyle = `rgba(206, 232, 245, ${(intensity * 0.32).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const base = i * 113.7;
        const rawX = (base * 17 + t * 540 * dir) % (w + 140);
        const x = rawX < -70 ? rawX + w + 140 : rawX;
        const y = ((base * 41) % (h - 40)) + 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x + dir * 56, y);
        ctx.moveTo(x + dir * 56, y);
        ctx.lineTo(x + dir * 46, y - 4);
        ctx.moveTo(x + dir * 56, y);
        ctx.lineTo(x + dir * 46, y + 4);
      }
      ctx.stroke();
    } else if (weather.kind === 'rain') {
      ctx.fillStyle = `rgba(20, 42, 62, ${(intensity * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = `rgba(176, 224, 248, ${(intensity * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const count = sim.reducedMotion ? 22 : 42;
      for (let i = 0; i < count; i++) {
        const base = i * 73.1;
        const x = ((base * 19 + t * 240) % (w + 80)) - 40;
        const y = ((base * 37 + t * 680) % (h + 80)) - 40;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 10, y + 24);
      }
      ctx.stroke();
    }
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
