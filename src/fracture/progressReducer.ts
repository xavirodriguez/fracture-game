import { getOperationById, reduceNarrativeForEvent } from './narrative';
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
  let next = prev;

  if (payload.type === 'bossDefeated') {
    const nextKinds =
      payload.bossKind && !prev.bossKindsDefeated.includes(payload.bossKind)
        ? [...prev.bossKindsDefeated, payload.bossKind]
        : prev.bossKindsDefeated;
    next = {
      ...prev,
      bossesDefeated: prev.bossesDefeated + 1,
      bossKindsDefeated: nextKinds,
    };
  } else if (payload.type === 'biomeChanged' && payload.biomeId) {
    const biomeId = payload.biomeId;
    if (!prev.biomesVisited.includes(biomeId)) {
      next = {
        ...prev,
        biomesVisited: [...prev.biomesVisited, biomeId],
      };
    }
  } else if (payload.type === 'tutorialCompleted') {
    if (!prev.tutorialCompleted) {
      next = {
        ...prev,
        tutorialCompleted: true,
      };
    }
  } else if (payload.type === 'chainBlast' && typeof payload.count === 'number') {
    const count = payload.count;
    if (count > prev.maxChainSeen) {
      next = {
        ...prev,
        maxChainSeen: count,
      };
    }
  } else if (payload.type === 'campaignVictory') {
    next = {
      ...prev,
      campaignWins: prev.campaignWins + 1,
      bestScore: Math.max(prev.bestScore, run.score),
      bestTimeSec: Math.max(prev.bestTimeSec, run.elapsedSec),
      bestWave: Math.max(prev.bestWave, run.wave),
      totalScrap: prev.totalScrap + run.scrap,
      runsCompleted: prev.runsCompleted + 1,
      maxChainSeen: Math.max(prev.maxChainSeen, run.chainDetonations),
    };
  } else if (payload.type === 'gameOver' && run.expeditionMode !== 'tutorial') {
    next = {
      ...prev,
      bestScore: Math.max(prev.bestScore, run.score),
      bestTimeSec: Math.max(prev.bestTimeSec, run.elapsedSec),
      bestWave: Math.max(prev.bestWave, run.wave),
      totalScrap: prev.totalScrap + run.scrap,
      runsCompleted: prev.runsCompleted + 1,
      maxChainSeen: Math.max(prev.maxChainSeen, run.chainDetonations),
    };
  }

  const prevCompletedOps = new Set(next.narrative?.completedOperationIds ?? []);
  const nextNarrative = reduceNarrativeForEvent(next.narrative, payload, {
    expeditionMode: run.expeditionMode,
    wave: run.wave,
    bossKindsDefeated: next.bossKindsDefeated,
    biomesVisited: next.biomesVisited,
    campaignWins: next.campaignWins,
    runsCompleted: next.runsCompleted,
  });

  if (nextNarrative !== next.narrative) {
    let opScrapBonus = 0;
    for (const opId of nextNarrative.completedOperationIds) {
      if (!prevCompletedOps.has(opId)) {
        opScrapBonus += getOperationById(opId)?.rewardScrap ?? 0;
      }
    }
    return {
      ...next,
      totalScrap: next.totalScrap + opScrapBonus,
      narrative: nextNarrative,
    };
  }

  return next;
}
