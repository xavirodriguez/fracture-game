import type { ClockAdapter, FrameScheduler } from './platform';

export const FIXED_SIM_DT = 1 / 60;
const DEFAULT_MAX_FRAME_DT = 0.05;
const DEFAULT_HUD_INTERVAL_SEC = 0.08;

export interface GameLoopCallbacks {
  onFixedStep: (dt: number) => void;
  onRender: (rawDt: number) => void;
  onHudTick?: () => void;
  onStop?: () => void;
}

export interface GameLoopOptions {
  clock: ClockAdapter;
  scheduler: FrameScheduler;
  fixedDt?: number;
  maxFrameDt?: number;
  hudIntervalSec?: number;
}

/**
 * Bucle de juego desacoplado del navegador con acumulador de paso fijo (60 Hz).
 * Funciona igual con requestAnimationFrame en Web, en React Native / Expo y
 * en pruebas headless (llamando manualmente a stepFrame(timeMs)).
 */
export class FractureGameLoop {
  private readonly clock: ClockAdapter;
  private readonly scheduler: FrameScheduler;
  private readonly fixedDt: number;
  private readonly maxFrameDt: number;
  private readonly hudIntervalSec: number;
  private readonly callbacks: GameLoopCallbacks;

  private rafId: number | null = null;
  private running = false;
  private lastTimeMs = 0;
  private accumulator = 0;
  private hudTimer = 0;

  constructor(options: GameLoopOptions, callbacks: GameLoopCallbacks) {
    this.clock = options.clock;
    this.scheduler = options.scheduler;
    this.fixedDt = options.fixedDt ?? FIXED_SIM_DT;
    this.maxFrameDt = options.maxFrameDt ?? DEFAULT_MAX_FRAME_DT;
    this.hudIntervalSec = options.hudIntervalSec ?? DEFAULT_HUD_INTERVAL_SEC;
    this.callbacks = callbacks;
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = this.clock.now();
    this.accumulator = 0;
    this.hudTimer = 0;

    const tick = (nowMs: number) => {
      if (!this.running) return;
      this.stepFrame(nowMs);
      if (this.running) {
        this.rafId = this.scheduler.requestFrame(tick);
      }
    };

    this.rafId = this.scheduler.requestFrame(tick);
  }

  public stepFrame(nowMs: number): void {
    const rawDt = Math.max(0, Math.min((nowMs - this.lastTimeMs) / 1000, this.maxFrameDt));
    this.lastTimeMs = nowMs;
    this.accumulator += rawDt;

    while (this.accumulator >= this.fixedDt) {
      this.callbacks.onFixedStep(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.callbacks.onRender(rawDt);

    if (this.callbacks.onHudTick) {
      this.hudTimer += rawDt;
      if (this.hudTimer >= this.hudIntervalSec) {
        this.hudTimer = 0;
        this.callbacks.onHudTick();
      }
    }
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.rafId !== null) {
      this.scheduler.cancelFrame(this.rafId);
      this.rafId = null;
    }
    this.callbacks.onStop?.();
  }
}
