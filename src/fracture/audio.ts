import { renderFinal } from '@arcadekernel/arcade-sound-kit/core';
import {
  FRACTURE_RECIPES,
  buildRecipeSummaries,
  mapEventToSoundCue,
  type FractureAudioSink,
  type RecipeSummary,
} from './audioRecipes';
import type { FractureEngineTelemetry } from './audioCues';
import type { FractureEventPayload } from './types';

export type { FractureAudioSink, FractureEngineTelemetry, RecipeSummary };

const SURFACE_DRIFT_FILTER_HZ: Record<string, number> = {
  asphalt: 1350,
  sand: 760,
  oil: 1850,
  slag: 980,
  brine: 1680,
  scrap: 860,
  coolant: 1750,
};

/**
 * Reproductor Web Audio alimentado por las recetas puras de audioRecipes.ts.
 * Incluye capa de motor modulada por carga y capa continua de neumático/derrape
 * modulada por ángulo de deslizamiento y superficie (4.9).
 */
export class FractureAudioEngine implements FractureAudioSink {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private disposed = false;

  public readonly recipeSummaries: RecipeSummary[];

  constructor(muted = false) {
    this.muted = muted;
    this.recipeSummaries = buildRecipeSummaries();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(muted ? 0 : 0.025, now, 0.05);
    }
    if (this.driftGain && muted) {
      this.driftGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  public async unlock(): Promise<void> {
    if (this.disposed) return;
    if (!this.ctx) {
      if (typeof window === 'undefined') return;
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => undefined);
    }
    if (!this.initialized && this.ctx) {
      this.initialized = true;
      this.setupEngineHum();
      this.setupDriftLayer();
      await this.preRenderRecipes();
    }
  }

  private setupEngineHum(): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 1.4;
    gain.gain.value = 0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.engineOsc = osc;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  private setupDriftLayer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Ruido filtrado determinista simple para evitar artefactos bruscos en el bucle
    let seed = 1337;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();

    this.driftNoise = noise;
    this.driftFilter = filter;
    this.driftGain = gain;
  }

  private async preRenderRecipes(): Promise<void> {
    if (!this.ctx) return;
    await Promise.all(
      Object.entries(FRACTURE_RECIPES).map(async ([id, recipe]) => {
        try {
          const rendered = await renderFinal(recipe);
          if (!this.ctx || this.disposed) return;
          const buf = this.ctx.createBuffer(1, rendered.samples.length, rendered.sampleRate);
          buf.getChannelData(0).set(rendered.samples);
          this.buffers.set(id, buf);
        } catch {
          // Si alguna receta falla al renderizar, continuar con el resto
        }
      }),
    );
  }

  public updateEngine(
    speedRatio: number,
    isDrifting: boolean,
    isTurbo: boolean,
    playing: boolean,
    telemetry?: FractureEngineTelemetry,
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!playing || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const load = Math.max(0, Math.min(1, telemetry?.throttleLoad ?? speedRatio));
    const heavyBrake = Boolean(telemetry?.isHeavyBraking);
    const slipRatio = Math.max(0, Math.min(1, telemetry?.slipRatio ?? (isDrifting ? 0.65 : 0)));
    const surfHz = SURFACE_DRIFT_FILTER_HZ[telemetry?.surface ?? 'asphalt'] ?? 1350;

    const baseFreq =
      46 +
      speedRatio * 52 +
      load * 16 +
      (isTurbo ? 28 : 0) +
      (isDrifting ? 12 : 0) -
      (heavyBrake ? 8 : 0);
    const filterHz = 165 + speedRatio * 240 + load * 190 + (isTurbo ? 280 : 0);
    const targetGain = 0.02 + speedRatio * 0.022 + load * 0.008 + (isTurbo ? 0.015 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineFilter?.frequency.setTargetAtTime(filterHz, now, 0.07);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);

    if (this.driftGain && this.driftFilter) {
      const scrub = Math.max(
        isDrifting ? Math.max(0.28, slipRatio) : slipRatio * 0.85,
        heavyBrake && speedRatio > 0.3 ? 0.32 : 0,
      );
      const driftTargetGain = scrub > 0.12 ? Math.min(0.055, scrub * (0.022 + speedRatio * 0.03)) : 0;
      const driftTargetHz = surfHz * (0.85 + speedRatio * 0.3 + slipRatio * 0.15);
      this.driftFilter.frequency.setTargetAtTime(driftTargetHz, now, 0.05);
      this.driftGain.gain.setTargetAtTime(driftTargetGain, now, 0.05);
    }
  }

  public handleEvent(event: FractureEventPayload): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const cue = mapEventToSoundCue(event);
    if (cue) {
      this.play(cue.recipeId, cue.gain, cue.rate);
    }
  }

  private play(id: string, gainVal: number, rate = 1): void {
    if (!this.ctx) return;
    const buf = this.buffers.get(id);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(this.ctx.destination);
    src.start();
  }

  /**
   * Secuencias sonoras sintetizadas para los finales (Abrir / Sellar) y el
   * epílogo común de reparación de radio. Respeta el estado `muted`.
   */
  public playEndingSequence(kind: 'open' | 'seal' | 'epilogue'): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (kind === 'open') {
      // Pipe rumble + slow harmonic resonance
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(58, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 1.8);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(540, now + 1.5);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.45);
      return;
    }

    if (kind === 'seal') {
      // Discharge blast followed by deliberate silence and falling Ilan carrier tone
      this.play('discharge', 0.55, 0.72);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now + 0.95);
      osc.frequency.exponentialRampToValueAtTime(175, now + 2.55);
      gain.gain.setValueAtTime(0.0001, now + 0.9);
      gain.gain.linearRampToValueAtTime(0.085, now + 1.0);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.9);
      osc.stop(now + 2.65);
      return;
    }

    // Epilogue: three soft radio tuner clicks + warm steady carrier
    const clickTimes = [0, 0.28, 0.62];
    for (const dt of clickTimes) {
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(980 + dt * 360, now + dt);
      clickGain.gain.setValueAtTime(0.001, now + dt);
      clickGain.gain.linearRampToValueAtTime(0.06, now + dt + 0.01);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.07);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now + dt);
      clickOsc.stop(now + dt + 0.08);
    }
    const carrier = ctx.createOscillator();
    const carrierGain = ctx.createGain();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(440, now + 0.72);
    carrierGain.gain.setValueAtTime(0.0001, now + 0.72);
    carrierGain.gain.linearRampToValueAtTime(0.045, now + 0.95);
    carrierGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    carrier.connect(carrierGain);
    carrierGain.connect(ctx.destination);
    carrier.start(now + 0.72);
    carrier.stop(now + 2.25);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.engineOsc?.stop();
    } catch {
      // Ya detenido
    }
    try {
      this.driftNoise?.stop();
    } catch {
      // Ya detenido
    }
    this.engineOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.driftNoise = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.buffers.clear();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
