import type { ExpeditionMode, FractureEventPayload, FractureStoredProgress } from './types';

export interface ProgressRunMetrics {
  score: number;
  elapsedSec: number;
  wave: number;
  scrap: number;
  chainDetonations: number;
  expeditionMode: ExpeditionMode;
}

/**
 * Reductor puro de progreso persistente a partir de eventos de la simulación.
 * Mantiene una única fuente de verdad compartida entre Web y Expo Android.
 */
export function reduceProgressForEvent(
  prev: FractureStoredProgress,
  payload: FractureEventPayload,
  run: ProgressRunMetrics,
): FractureStoredProgress {
  if (payload.type === 'bossDefeated') {
    const nextKinds =
      payload.bossKind && !prev.bossKindsDefeated.includes(payload.bossKind)
        ? [...prev.bossKindsDefeated, payload.bossKind]
        : prev.bossKindsDefeated;
    return {
      ...prev,
      bossesDefeated: prev.bossesDefeated + 1,
      bossKindsDefeated: nextKinds,
    };
  }

  if (payload.type === 'biomeChanged' && payload.biomeId) {
    const biomeId = payload.biomeId;
    if (prev.biomesVisited.includes(biomeId)) return prev;
    return {
      ...prev,
      biomesVisited: [...prev.biomesVisited, biomeId],
    };
  }

  if (payload.type === 'tutorialCompleted') {
    if (prev.tutorialCompleted) return prev;
    return {
      ...prev,
      tutorialCompleted: true,
    };
  }

  if (payload.type === 'chainBlast' && typeof payload.count === 'number') {
    const count = payload.count;
    if (count <= prev.maxChainSeen) return prev;
    return {
      ...prev,
      maxChainSeen: count,
    };
  }

  if (payload.type === 'campaignVictory') {
    return {
      ...prev,
      campaignWins: prev.campaignWins + 1,
      bestScore: Math.max(prev.bestScore, run.score),
      bestTimeSec: Math.max(prev.bestTimeSec, run.elapsedSec),
      bestWave: Math.max(prev.bestWave, run.wave),
      totalScrap: prev.totalScrap + run.scrap,
      runsCompleted: prev.runsCompleted + 1,
      maxChainSeen: Math.max(prev.maxChainSeen, run.chainDetonations),
    };
  }

  if (payload.type === 'gameOver' && run.expeditionMode !== 'tutorial') {
    return {
      ...prev,
      bestScore: Math.max(prev.bestScore, run.score),
      bestTimeSec: Math.max(prev.bestTimeSec, run.elapsedSec),
      bestWave: Math.max(prev.bestWave, run.wave),
      totalScrap: prev.totalScrap + run.scrap,
      runsCompleted: prev.runsCompleted + 1,
      maxChainSeen: Math.max(prev.maxChainSeen, run.chainDetonations),
    };
  }

  return prev;
}
