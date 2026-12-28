import type { FractureEventPayload } from './types';

/**
 * Contratos y mapeo de eventos a cues sonoros 100% libres de dependencias
 * de Web Audio y de @arcadekernel/arcade-sound-kit (evita arrastrar `wavefile`
 * al bundle de Metro / Hermes en Expo y React Native).
 */

export const FRACTURE_SOUND_IDS = [
  'cannon',
  'rail',
  'mortar',
  'explosion',
  'telegraph',
  'hit',
  'pickup',
  'turbo',
  'scatter',
  'tesla',
  'mine',
  'deflect',
  'victory',
] as const;

export type FractureSoundId = (typeof FRACTURE_SOUND_IDS)[number];

export interface RecipeSummary {
  id: string;
  name: string;
  category: string;
  hash: string;
  valid: boolean;
}

export interface SoundCue {
  recipeId: FractureSoundId;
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

const WEAPON_SOUND_IDS: ReadonlySet<string> = new Set([
  'cannon',
  'rail',
  'mortar',
  'scatter',
  'tesla',
]);

function resolveWeaponSoundId(weapon?: string): FractureSoundId {
  return weapon && WEAPON_SOUND_IDS.has(weapon) ? (weapon as FractureSoundId) : 'cannon';
}

/** Traduce eventos de la simulación a cues sonoros reutilizables en cualquier plataforma. */
export function mapEventToSoundCue(
  event: FractureEventPayload,
  randomFn: () => number = Math.random,
): SoundCue | null {
  switch (event.type) {
    case 'playerFired': {
      const recipeId = resolveWeaponSoundId(event.weapon);
      return {
        recipeId,
        gain: recipeId === 'cannon' ? 0.34 : 0.48,
        rate: 0.96 + randomFn() * 0.08,
      };
    }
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
