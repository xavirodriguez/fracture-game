import { FIXED_SIM_DT, FractureGameLoop } from './gameLoop';
import type { ClockAdapter, FrameScheduler } from './platform';
import { sampleGhostAtTick, type FractureReplayAdapter } from './replay';
import type { FractureSimulation } from './simulation';
import type { FractureInput, GhostSample } from './types';
import type { DeterministicReplayPlayer } from '@arcadekernel/core';

export interface ReplayPlaybackBinding {
  player: DeterministicReplayPlayer;
  adapter: FractureReplayAdapter;
}

export interface LoopRenderSink {
  render: (rawDt: number, input: FractureInput) => void;
  onEngineUpdate?: (speedRatio: number, isDrifting: boolean, isTurbo: boolean, active: boolean) => void;
  onStop?: () => void;
}

export interface LoopCoordinatorCallbacks {
  getInput: () => FractureInput;
  getReplayBinding?: () => ReplayPlaybackBinding | null;
  onRecordStep?: (sim: FractureSimulation, input: FractureInput) => void;
  getActiveGhost?: () => GhostSample[] | null;
  onHudTick?: (sim: FractureSimulation) => void;
  onError?: (stage: 'simulation' | 'render' | 'hud', error: unknown) => void;
}

export interface LoopCoordinatorOptions {
  sim: FractureSimulation;
  clock: ClockAdapter;
  scheduler: FrameScheduler;
  fixedDt?: number;
  maxFrameDt?: number;
  hudIntervalSec?: number;
  renderer?: LoopRenderSink | null;
}

/**
 * F-11: Coordinador de bucle independiente del renderer (Canvas / WebGL2 / Skia).
 *
 * - Decide cuándo ejecutar ticks fijos (60 Hz) a través de FractureGameLoop.
 * - Avanza replay o simulación autoritativa aunque no exista renderer montado.
 * - Los renderers se conectan/desconectan dinámicamente con attachRenderer/detachRenderer.
 * - Aísla errores de render/HUD para que no bloqueen el reloj autoritativo y los reporta
 *   al canal de diagnóstico no fatal (`onError` o `console.warn`).
 */
export class FractureLoopCoordinator {
  private readonly sim: FractureSimulation;
  private readonly loop: FractureGameLoop;
  private readonly callbacks: LoopCoordinatorCallbacks;
  private renderer: LoopRenderSink | null;
  private lastInput: FractureInput = {
    throttle: 0,
    steer: 0,
    drift: false,
    turbo: false,
    fire: false,
    aimWorldX: 960,
    aimWorldY: 540,
  };

  constructor(options: LoopCoordinatorOptions, callbacks: LoopCoordinatorCallbacks) {
    this.sim = options.sim;
    this.callbacks = callbacks;
    this.renderer = options.renderer ?? null;

    this.loop = new FractureGameLoop(
      {
        clock: options.clock,
        scheduler: options.scheduler,
        fixedDt: options.fixedDt ?? FIXED_SIM_DT,
        maxFrameDt: options.maxFrameDt,
        hudIntervalSec: options.hudIntervalSec,
      },
      {
        onFixedStep: (dt) => this.runFixedStep(dt),
        onRender: (rawDt) => this.runRender(rawDt),
        onHudTick: () => this.runHudTick(),
        onStop: () => {
          this.renderer?.onStop?.();
        },
      },
    );
  }

  public get isRunning(): boolean {
    return this.loop.isRunning;
  }

  public get hasRenderer(): boolean {
    return this.renderer !== null;
  }

  public attachRenderer(renderer: LoopRenderSink): void {
    this.renderer = renderer;
  }

  public detachRenderer(): void {
    this.renderer?.onStop?.();
    this.renderer = null;
  }

  public start(): void {
    this.loop.start();
  }

  public stop(): void {
    this.loop.stop();
  }

  /** Permite ejecutar un frame determinista en modo headless o pruebas automatizadas. */
  public stepFrame(nowMs: number): void {
    this.loop.stepFrame(nowMs);
  }

  private reportError(stage: 'simulation' | 'render' | 'hud', error: unknown): void {
    if (this.callbacks.onError) {
      try {
        this.callbacks.onError(stage, error);
        return;
      } catch {
        // Evitar que un handler defectuoso oculte el error original
      }
    }
    console.warn(`[fracture:loop] Error in ${stage} stage.`, error);
  }

  private runFixedStep(dt: number): void {
    const sim = this.sim;
    try {
      const input = this.callbacks.getInput();
      this.lastInput = input;

      const replay = this.callbacks.getReplayBinding?.() ?? null;
      if (sim.phase === 'REPLAY' && replay) {
        const steps = sim.replaySpeed;
        for (let s = 0; s < steps; s++) {
          const advanced = replay.player.playNextTick(replay.adapter);
          if (!advanced) break;
        }
        sim.replayProgress = replay.player.getProgress();
        sim.ghostState = null;
        return;
      }

      const wasPlaying = sim.phase === 'PLAYING';
      sim.step(dt, input);
      if (wasPlaying && sim.expeditionMode !== 'tutorial') {
        this.callbacks.onRecordStep?.(sim, input);
        const ghost = this.callbacks.getActiveGhost?.() ?? null;
        sim.ghostState = ghost ? sampleGhostAtTick(ghost, sim.simulationTick) : null;
      }
    } catch (err) {
      this.reportError('simulation', err);
    }
  }

  private runRender(rawDt: number): void {
    const sink = this.renderer;
    if (!sink) return;
    try {
      const input = this.callbacks.getInput();
      this.lastInput = input;

      if (sink.onEngineUpdate) {
        const speedRatio = Math.min(
          1,
          Math.hypot(this.sim.player.vx, this.sim.player.vy) /
            Math.max(1, this.sim.player.chassis.maxSpeed),
        );
        sink.onEngineUpdate(
          speedRatio,
          this.sim.player.isDrifting,
          this.sim.player.isTurbo,
          this.sim.phase === 'PLAYING' || this.sim.phase === 'REPLAY',
        );
      }

      sink.render(rawDt, this.lastInput);
    } catch (err) {
      this.reportError('render', err);
    }
  }

  private runHudTick(): void {
    if (!this.callbacks.onHudTick) return;
    try {
      this.callbacks.onHudTick(this.sim);
    } catch (err) {
      this.reportError('hud', err);
    }
  }
}
