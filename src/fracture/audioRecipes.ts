import {
  computeRecipeHash,
  validateRecipe,
  type SoundRecipe,
} from '@arcadekernel/arcade-sound-kit/core';
import type { FractureEventPayload } from './types';

/**
 * Catálogo puro de recetas de audio y mapeo de eventos a pistas sonoras.
 * Sin dependencias de AudioContext ni DOM: reutilizable tanto por Web Audio
 * como por reproductores nativos de Expo / React Native (expo-audio / expo-av).
 */

export const FRACTURE_RECIPES: Record<string, SoundRecipe> = {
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

export interface SoundCue {
  recipeId: string;
  gain: number;
  rate: number;
}

/** Contrato mínimo de salida de audio para intercambiar Web Audio por Expo Audio. */
export interface FractureAudioSink {
  readonly recipeSummaries: RecipeSummary[];
  setMuted(muted: boolean): void;
  unlock(): Promise<void>;
  updateEngine(speedRatio: number, isDrifting: boolean, isTurbo: boolean, playing: boolean): void;
  handleEvent(event: FractureEventPayload): void;
  dispose(): void;
}

export function buildRecipeSummaries(): RecipeSummary[] {
  return Object.entries(FRACTURE_RECIPES).map(([id, recipe]) => {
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

/** Traduce eventos de la simulación a cues sonoros reutilizables en cualquier plataforma. */
export function mapEventToSoundCue(
  event: FractureEventPayload,
  randomFn: () => number = Math.random,
): SoundCue | null {
  switch (event.type) {
    case 'playerFired':
      return {
        recipeId: event.weapon ?? 'cannon',
        gain: event.weapon === 'cannon' ? 0.34 : 0.48,
        rate: 0.96 + randomFn() * 0.08,
      };
    case 'enemyKilled':
      return {
        recipeId: 'explosion',
        gain: event.role === 'drone' ? 0.32 : 0.46,
        rate: event.role === 'drone' ? 1.25 : 0.92,
      };
    case 'chainBlast':
    case 'barrelExploded':
      return { recipeId: 'explosion', gain: 0.62, rate: 0.72 };
    case 'enemyTelegraph':
      return { recipeId: 'telegraph', gain: 0.25, rate: 1.0 };
    case 'playerHit':
      return { recipeId: 'hit', gain: 0.52, rate: 0.95 };
    case 'pickupCollected':
      return { recipeId: 'pickup', gain: 0.28, rate: event.kind === 'repair' ? 1.2 : 1.0 };
    case 'turboStart':
      return { recipeId: 'turbo', gain: 0.36, rate: 1.0 };
    case 'routeSelected':
      return { recipeId: 'pickup', gain: 0.42, rate: 0.85 };
    case 'bossPhase':
      return { recipeId: 'telegraph', gain: 0.44, rate: event.count === 3 ? 0.72 : 0.84 };
    case 'bossDefeated':
      return { recipeId: 'explosion', gain: 0.8, rate: 0.58 };
    case 'mineDeployed':
      return { recipeId: 'mine', gain: 0.28, rate: 1.0 };
    case 'shieldDeflect':
      return { recipeId: 'deflect', gain: 0.32, rate: 0.94 + randomFn() * 0.14 };
    case 'driftGraze':
      return { recipeId: 'deflect', gain: 0.28, rate: 1.18 + randomFn() * 0.1 };
    case 'campaignVictory':
    case 'tutorialCompleted':
      return { recipeId: 'victory', gain: 0.5, rate: 1.0 };
    case 'biomeChanged':
      return { recipeId: 'pickup', gain: 0.36, rate: 0.72 };
    default:
      return null;
  }
}
