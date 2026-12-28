import { renderFinal } from '@arcadekernel/arcade-sound-kit/core';
import {
  FRACTURE_RECIPES,
  buildRecipeSummaries,
  mapEventToSoundCue,
  type FractureAudioSink,
  type RecipeSummary,
} from './audioRecipes';
import type { FractureEventPayload } from './types';

export type { FractureAudioSink, RecipeSummary };

/**
 * Reproductor Web Audio alimentado por las recetas puras de audioRecipes.ts.
 * En Android con Expo / React Native, implementa FractureAudioSink usando
 * expo-audio o expo-av consumiendo mapEventToSoundCue y FRACTURE_RECIPES.
 */
export class FractureAudioEngine implements FractureAudioSink {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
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
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(muted ? 0 : 0.025, this.ctx.currentTime, 0.05);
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
    gain.gain.value = 0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = gain;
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

  public updateEngine(speedRatio: number, isDrifting: boolean, isTurbo: boolean, playing: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!playing || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const baseFreq = 46 + speedRatio * 54 + (isTurbo ? 28 : 0) + (isDrifting ? 14 : 0);
    const targetGain = 0.022 + speedRatio * 0.025 + (isTurbo ? 0.015 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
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

  public dispose(): void {
    this.disposed = true;
    try {
      this.engineOsc?.stop();
    } catch {
      // Ya detenido
    }
    this.engineOsc = null;
    this.engineGain = null;
    this.buffers.clear();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
