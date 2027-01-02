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
  'fragment',
  'ratchet',
  'discharge',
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

export interface FractureEngineTelemetry {
  throttleLoad?: number;
  isHeavyBraking?: boolean;
  slipRatio?: number;
  surface?: 'asphalt' | 'sand' | 'oil' | 'slag' | 'brine' | 'scrap' | 'coolant';
}

/** Contrato mínimo de salida de audio para intercambiar Web Audio por Expo Audio. */
export interface FractureAudioSink {
  readonly recipeSummaries: RecipeSummary[];
  setMuted(muted: boolean): void;
  unlock(): Promise<void>;
  updateEngine(
    speedRatio: number,
    isDrifting: boolean,
    isTurbo: boolean,
    playing: boolean,
    telemetry?: FractureEngineTelemetry,
  ): void;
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
    case 'driftExit':
      return {
        recipeId: event.quality === 'excellent' ? 'turbo' : 'pickup',
        gain: event.quality === 'excellent' ? 0.34 : 0.24,
        rate: event.quality === 'excellent' ? 1.24 : 1.08,
      };
    case 'nearMiss':
      return {
        recipeId: 'deflect',
        gain: 0.24 + (event.intensity ?? 0.5) * 0.12,
        rate: 1.32 + (event.intensity ?? 0.5) * 0.18,
      };
    case 'maneuver':
      return { recipeId: 'pickup', gain: 0.26, rate: 1.28 };
    case 'collisionImpact': {
      const sev = Math.max(0.15, Math.min(1, event.severity ?? 0.5));
      const isMetal = event.material === 'metal';
      const isScrap = event.material === 'scrap';
      return {
        recipeId: isMetal ? 'deflect' : 'hit',
        gain: (event.tangential ? 0.16 : 0.28) + sev * 0.24,
        rate: isMetal ? 0.92 + sev * 0.35 : isScrap ? 1.12 - sev * 0.15 : 0.72 + sev * 0.18,
      };
    }
    case 'barricadeDamaged':
      return { recipeId: 'hit', gain: 0.26, rate: 1.18 + randomFn() * 0.1 };
    case 'barricadeDestroyed':
      return { recipeId: 'explosion', gain: 0.42, rate: 1.16 };
    case 'tractionRecovered':
      return { recipeId: 'pickup', gain: 0.14, rate: 1.38 };
    case 'impactSeverity': {
      const tier = event.impactTier;
      if (tier === 'boss_phase') return { recipeId: 'telegraph', gain: 0.48, rate: 0.72 };
      if (tier === 'chain') return { recipeId: 'explosion', gain: 0.45, rate: 1.18 };
      if (tier === 'weak_point') return { recipeId: 'deflect', gain: 0.42, rate: 1.34 };
      if (tier === 'critical') return { recipeId: 'hit', gain: 0.34, rate: 1.26 };
      return null;
    }
    case 'chainReaction':
      return { recipeId: 'explosion', gain: 0.38, rate: 1.05 + Math.min(0.45, (event.chainDepth ?? 1) * 0.1) };
    case 'sectorEventStarted':
      return { recipeId: 'telegraph', gain: 0.42, rate: 0.88 };
    case 'sectorEventResolved':
      return {
        recipeId: event.sectorEventOutcome === 'intercepted' || event.sectorEventOutcome === 'cleared' ? 'victory' : 'pickup',
        gain: 0.36,
        rate: event.sectorEventOutcome === 'escaped' ? 0.78 : 1.08,
      };
    case 'challengeGatePassed':
      return { recipeId: 'pickup', gain: 0.36, rate: 1.15 + Math.min(0.4, (event.gateIndex ?? 0) * 0.05) };
    case 'challengeCompleted':
    case 'campaignVictory':
    case 'tutorialCompleted':
      return { recipeId: 'victory', gain: 0.5, rate: 1.0 };
    case 'weatherChanged':
      return {
        recipeId: 'telegraph',
        gain: event.weatherPhase === 'warning' ? 0.34 : 0.22,
        rate: event.weatherKind === 'crosswind' ? 0.92 : event.weatherKind === 'rain' ? 1.18 : 0.78,
      };
    case 'weatherEnded':
      return { recipeId: 'pickup', gain: 0.18, rate: 0.94 };
    case 'synergyUnlocked':
      return { recipeId: 'victory', gain: 0.42, rate: 1.16 };
    case 'synergyTriggered':
      return {
        recipeId: event.synergyId === 'overcharged_ram' ? 'explosion' : 'deflect',
        gain: 0.3,
        rate: event.synergyId === 'scrap_storm' ? 1.32 : 1.12,
      };
    case 'storyPropScanned':
      return { recipeId: 'pickup', gain: 0.3, rate: 1.24 };
    case 'storyPropDestroyed':
      return { recipeId: 'explosion', gain: 0.38, rate: 0.96 };
    case 'relicRecovered':
      return { recipeId: 'victory', gain: 0.44, rate: 1.18 };
    case 'biomeChanged':
      return { recipeId: 'pickup', gain: 0.36, rate: 0.72 };
    case 'fragmentRecovered':
      return {
        recipeId: 'fragment',
        gain: 0.42,
        rate: 0.96 + Math.min(0.28, (event.count ?? 1) * 0.06),
      };
    case 'valveHoldProgress':
      return {
        recipeId: 'ratchet',
        gain: 0.14,
        rate: 0.9 + Math.min(0.4, (event.intensity ?? 0) * 0.35),
      };
    case 'valveDismantled':
      return { recipeId: 'ratchet', gain: 0.54, rate: 0.68 };
    case 'valveHoldCancelled':
      return { recipeId: 'ratchet', gain: 0.22, rate: 1.32 };
    case 'evacuationConvoyResolved':
      return { recipeId: 'pickup', gain: 0.36, rate: 1.12 };
    case 'dischargeCyclePhase':
      if (event.dischargePhase === 'warning') {
        return { recipeId: 'discharge', gain: 0.32, rate: 0.76 };
      }
      if (event.dischargePhase === 'surge') {
        return { recipeId: 'discharge', gain: 0.46, rate: 1.16 };
      }
      if (event.dischargePhase === 'interrupted') {
        return { recipeId: 'deflect', gain: 0.44, rate: 0.68 };
      }
      return null;
    default:
      return null;
  }
}
