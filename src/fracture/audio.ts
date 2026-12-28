import {
  computeRecipeHash,
  renderFinal,
  validateRecipe,
  type SoundRecipe,
} from '@arcadekernel/arcade-sound-kit/core';
import type { FractureEventPayload } from './types';

const FRACTURE_RECIPES: Record<string, SoundRecipe> = {
  cannon: {
    name: 'fracture_cannon_shot',
    category: 'combat',
    duration: 0.11,
    layers: [
      { kind: 'tone', wave: 'sawtooth', pitch: { startHz: 290, endHz: 75, curve: 'exponential' }, level: 0.55, duration: 0.09, envelope: { attack: 0.002, decay: 0.068, sustain: 0.05, release: 0.015 } },
      { kind: 'noise', level: 0.35, duration: 0.06, filter: { type: 'lowpass', minHz: 1800, q: 1.2 }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.01 } },
    ],
  },
  rail: {
    name: 'fracture_rail_arc',
    category: 'combat',
    duration: 0.28,
    layers: [
      { kind: 'zap', pitch: { startHz: 1280, endHz: 110, curve: 'exponential' }, level: 0.65, duration: 0.22 },
      { kind: 'subBoom', pitch: { startHz: 140, endHz: 38, curve: 'exponential' }, level: 0.55, duration: 0.25 },
    ],
  },
  mortar: {
    name: 'fracture_mortar_launch',
    category: 'combat',
    duration: 0.22,
    layers: [
      { kind: 'subBoom', pitch: { startHz: 190, endHz: 46, curve: 'exponential' }, level: 0.68, duration: 0.2 },
      { kind: 'whoosh', level: 0.3, duration: 0.16, filter: { type: 'bandpass', minHz: 420, maxHz: 1200 } },
    ],
  },
  explosion: {
    name: 'fracture_explosion',
    category: 'combat',
    duration: 0.48,
    layers: [
      { kind: 'subBoom', pitch: { startHz: 120, endHz: 28, curve: 'exponential' }, level: 0.85, duration: 0.42 },
      { kind: 'noise', level: 0.65, duration: 0.38, filter: { type: 'lowpass', minHz: 220, maxHz: 1400, curve: 'exponential' }, envelope: { attack: 0.005, decay: 0.31, sustain: 0.05, release: 0.045 } },
    ],
  },
  telegraph: {
    name: 'fracture_telegraph_alert',
    category: 'ui',
    duration: 0.18,
    layers: [
      { kind: 'tone', wave: 'triangle', pitch: { startHz: 620, endHz: 880, curve: 'linear' }, level: 0.32, duration: 0.14, envelope: { attack: 0.006, decay: 0.09, sustain: 0.2, release: 0.04 } },
    ],
  },
  hit: {
    name: 'fracture_player_hit',
    category: 'combat',
    duration: 0.22,
    layers: [
      { kind: 'tone', wave: 'square', pitch: { startHz: 150, endHz: 44, curve: 'exponential' }, level: 0.55, duration: 0.18 },
      { kind: 'noise', level: 0.45, duration: 0.14, filter: { type: 'bandpass', minHz: 750, q: 1.5 } },
    ],
  },
  pickup: {
    name: 'fracture_pickup_chime',
    category: 'progression',
    duration: 0.16,
    layers: [
      { kind: 'tone', wave: 'sine', pitch: { startHz: 560, endHz: 1020, curve: 'exponential' }, level: 0.36, duration: 0.13, envelope: { attack: 0.004, decay: 0.1, sustain: 0.1, release: 0.03 } },
    ],
  },
  turbo: {
    name: 'fracture_turbo_ignite',
    category: 'movement',
    duration: 0.26,
    layers: [
      { kind: 'whoosh', level: 0.45, duration: 0.24, filter: { type: 'bandpass', minHz: 260, maxHz: 1900, curve: 'exponential' } },
      { kind: 'tone', wave: 'sawtooth', pitch: { startHz: 95, endHz: 240, curve: 'exponential' }, level: 0.22, duration: 0.2 },
    ],
  },
  scatter: {
    name: 'fracture_scatter_blast',
    category: 'combat',
    duration: 0.2,
    layers: [
      { kind: 'subBoom', pitch: { startHz: 210, endHz: 52, curve: 'exponential' }, level: 0.72, duration: 0.16 },
      { kind: 'noise', level: 0.58, duration: 0.12, filter: { type: 'lowpass', minHz: 520, maxHz: 2600, curve: 'exponential' }, envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.02 } },
    ],
  },
  tesla: {
    name: 'fracture_tesla_arc',
    category: 'combat',
    duration: 0.22,
    layers: [
      { kind: 'zap', pitch: { startHz: 1680, endHz: 320, curve: 'exponential' }, level: 0.58, duration: 0.17 },
      { kind: 'noise', level: 0.28, duration: 0.14, filter: { type: 'bandpass', minHz: 1400, q: 2.2 }, envelope: { attack: 0.003, decay: 0.11, sustain: 0, release: 0.02 } },
    ],
  },
  mine: {
    name: 'fracture_mine_deploy',
    category: 'combat',
    duration: 0.16,
    layers: [
      { kind: 'tone', wave: 'triangle', pitch: { startHz: 420, endHz: 210, curve: 'exponential' }, level: 0.34, duration: 0.12, envelope: { attack: 0.004, decay: 0.09, sustain: 0, release: 0.02 } },
    ],
  },
  deflect: {
    name: 'fracture_shield_deflect',
    category: 'combat',
    duration: 0.14,
    layers: [
      { kind: 'tone', wave: 'sine', pitch: { startHz: 940, endHz: 1420, curve: 'exponential' }, level: 0.38, duration: 0.11, envelope: { attack: 0.002, decay: 0.08, sustain: 0.05, release: 0.02 } },
    ],
  },
  victory: {
    name: 'fracture_campaign_victory',
    category: 'progression',
    duration: 0.65,
    layers: [
      { kind: 'tone', wave: 'triangle', pitch: { startHz: 330, endHz: 660, curve: 'linear' }, level: 0.42, duration: 0.48, envelope: { attack: 0.02, decay: 0.18, sustain: 0.18, release: 0.1 } },
      { kind: 'tone', wave: 'sine', pitch: { startHz: 495, endHz: 990, curve: 'linear' }, level: 0.32, duration: 0.58, envelope: { attack: 0.04, decay: 0.2, sustain: 0.2, release: 0.14 } },
    ],
  },
};

export interface RecipeSummary {
  id: string;
  name: string;
  category: string;
  hash: string;
  valid: boolean;
}

/**
 * Reproductor de audio procedural alimentado por recetas reales de @arcadekernel/arcade-sound-kit/core.
 */
export class FractureAudioEngine {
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
    this.recipeSummaries = Object.entries(FRACTURE_RECIPES).map(([id, recipe]) => {
      const issues = validateRecipe(recipe);
      let hash = '00000000';
      try {
        hash = computeRecipeHash(recipe, {}).slice(0, 8);
      } catch {
        hash = 'n/a';
      }
      return {
        id,
        name: recipe.name,
        category: recipe.category,
        hash,
        valid: issues.length === 0,
      };
    });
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
    switch (event.type) {
      case 'playerFired':
        this.play(event.weapon ?? 'cannon', event.weapon === 'cannon' ? 0.34 : 0.48, 0.96 + Math.random() * 0.08);
        break;
      case 'enemyKilled':
        this.play('explosion', event.role === 'drone' ? 0.32 : 0.46, event.role === 'drone' ? 1.25 : 0.92);
        break;
      case 'chainBlast':
      case 'barrelExploded':
        this.play('explosion', 0.62, 0.72);
        break;
      case 'enemyTelegraph':
        this.play('telegraph', 0.25, 1.0);
        break;
      case 'playerHit':
        this.play('hit', 0.52, 0.95);
        break;
      case 'pickupCollected':
        this.play('pickup', 0.28, event.kind === 'repair' ? 1.2 : 1.0);
        break;
      case 'turboStart':
        this.play('turbo', 0.36, 1.0);
        break;
      case 'routeSelected':
        this.play('pickup', 0.42, 0.85);
        break;
      case 'bossPhase':
        this.play('telegraph', 0.44, event.count === 3 ? 0.72 : 0.84);
        break;
      case 'bossDefeated':
        this.play('explosion', 0.8, 0.58);
        break;
      case 'mineDeployed':
        this.play('mine', 0.28, 1.0);
        break;
      case 'shieldDeflect':
        this.play('deflect', 0.32, 0.94 + Math.random() * 0.14);
        break;
      case 'driftGraze':
        this.play('deflect', 0.28, 1.18 + Math.random() * 0.1);
        break;
      case 'campaignVictory':
      case 'tutorialCompleted':
        this.play('victory', 0.5, 1.0);
        break;
      case 'biomeChanged':
        this.play('pickup', 0.36, 0.72);
        break;
      default:
        break;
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
