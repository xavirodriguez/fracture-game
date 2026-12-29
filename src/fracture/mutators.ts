import {
  MutatorRegistry,
  type BeneficialMutator,
} from '@arcadekernel/gameplay-kit';
import {
  getCurrentLocale,
  getLocalizedAchievement,
  getLocalizedMutator,
  type FractureLocale,
} from './i18n';
import type { FractureMutatorInfo, FractureStoredProgress, PilotAchievement } from './types';

export const FRACTURE_GAME_ID = 'fracture';

interface MutatorMeta {
  polarity: 'beneficial' | 'risk';
  scoreDelta: number;
}

const MUTATOR_META: Record<string, MutatorMeta> = {
  fracture_hyper_drift: { polarity: 'beneficial', scoreDelta: 0 },
  fracture_plasma_pierce: { polarity: 'beneficial', scoreDelta: 0 },
  fracture_overclock_enemies: { polarity: 'risk', scoreDelta: 0.3 },
  fracture_fragile_hull: { polarity: 'risk', scoreDelta: 0.25 },
};

const FRACTURE_MUTATOR_DEFS: BeneficialMutator[] = [
  {
    id: 'fracture_hyper_drift',
    name: 'Derrape magnético',
    description: '+25% recarga de turbo al mantener el chasis en derrape controlado.',
    rarity: 'COMMON',
    tags: ['drift', 'turbo', 'mobility'],
    supportedGames: [FRACTURE_GAME_ID],
    canDraft: () => true,
    apply: () => undefined,
  },
  {
    id: 'fracture_plasma_pierce',
    name: 'Núcleos de arco',
    description: '+1 perforación inicial en todas las armas de torreta.',
    rarity: 'RARE',
    tags: ['combat', 'pierce'],
    supportedGames: [FRACTURE_GAME_ID],
    canDraft: () => true,
    apply: () => undefined,
  },
  {
    id: 'fracture_overclock_enemies',
    name: 'Hostiles en sobrecarga',
    description: 'Enemigos +18% velocidad y salud. Bonificación: +30% puntuación.',
    rarity: 'RARE',
    tags: ['risk', 'enemies', 'score'],
    supportedGames: [FRACTURE_GAME_ID],
    canDraft: () => true,
    apply: () => undefined,
  },
  {
    id: 'fracture_fragile_hull',
    name: 'Chasis aligerado',
    description: '-20% integridad máxima, +15% velocidad punta. Bonificación: +25% puntuación.',
    rarity: 'COMMON',
    tags: ['risk', 'speed', 'score'],
    supportedGames: [FRACTURE_GAME_ID],
    canDraft: () => true,
    apply: () => undefined,
  },
];

let registryInitialized = false;

export function ensureFractureMutatorsRegistered(): void {
  if (registryInitialized) return;
  registryInitialized = true;
  MutatorRegistry.init();
  for (const def of FRACTURE_MUTATOR_DEFS) {
    try {
      MutatorRegistry.register(def);
    } catch {
      // Ya registrado en recarga de módulo
    }
  }
}

export function getFractureMutators(locale: FractureLocale = getCurrentLocale()): FractureMutatorInfo[] {
  ensureFractureMutatorsRegistered();
  const fromRegistry = MutatorRegistry.getAvailableForGame(FRACTURE_GAME_ID).filter((m) =>
    Object.prototype.hasOwnProperty.call(MUTATOR_META, m.id),
  );

  const source = fromRegistry.length > 0 ? fromRegistry : FRACTURE_MUTATOR_DEFS;
  return source.map((m) => {
    const meta = MUTATOR_META[m.id] ?? { polarity: 'beneficial', scoreDelta: 0 };
    const loc = getLocalizedMutator(m.id, locale);
    return {
      id: m.id,
      name: loc?.name ?? m.name,
      description: loc?.description ?? m.description,
      polarity: meta.polarity,
      scoreDelta: meta.scoreDelta,
      rarity: m.rarity,
    };
  });
}

export function computeScoreMultiplier(activeMutators: string[]): number {
  let bonus = 0;
  for (const id of activeMutators) {
    const meta = MUTATOR_META[id];
    if (meta && meta.scoreDelta > 0) bonus += meta.scoreDelta;
  }
  return Number((1 + bonus).toFixed(2));
}

export function sanitizeMutatorIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(Object.keys(MUTATOR_META));
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && valid.has(item) && !out.includes(item)) {
      out.push(item);
    }
  }
  return out;
}

export function computePilotAchievements(
  progress: FractureStoredProgress,
  locale: FractureLocale = getCurrentLocale(),
): PilotAchievement[] {
  const usedNewWeapons =
    progress.newWeaponsUsed.includes('scatter') && progress.newWeaponsUsed.includes('tesla');
  const defeatedAllBosses =
    progress.bossKindsDefeated.includes('dredger_mk3') &&
    progress.bossKindsDefeated.includes('slag_sovereign') &&
    progress.bossKindsDefeated.includes('voltaic_guardian');

  const raw: PilotAchievement[] = [
    {
      id: 'first_run',
      title: 'Primeira expedición',
      description: 'Completa unha expedición en calquera semente.',
      unlocked: progress.runsCompleted >= 1 || progress.campaignWins >= 1,
    },
    {
      id: 'chain_master',
      title: 'Detonador en cadea',
      description: 'Encadea 3 ou máis barrís reactivos nunha soa expedición.',
      unlocked: progress.maxChainSeen >= 3,
    },
    {
      id: 'boss_slayer',
      title: 'Verdugo do Dragador',
      description: 'Desmantela ao xefe Núcleo Dragador Mk-III (sector 3).',
      unlocked: progress.bossesDefeated >= 1 || progress.bossKindsDefeated.includes('dredger_mk3'),
    },
    {
      id: 'campaign_clear',
      title: 'Campaña pechada',
      description: 'Derrota ao Soberano de Escoria Mk-V no sector 6.',
      unlocked: progress.campaignWins >= 1 || progress.bossKindsDefeated.includes('slag_sovereign'),
    },
    {
      id: 'all_biomes',
      title: 'Cartógrafo industrial',
      description: 'Percorre Patio Ocre, Fundición Cinza e Salar Industrial.',
      unlocked: progress.biomesVisited.length >= 3,
    },
    {
      id: 'arsenal_master',
      title: 'Arsenais avanzados',
      description: 'Combate con Escopeta de escoria e Bobina Tesla.',
      unlocked: usedNewWeapons,
    },
    {
      id: 'apex_hunter',
      title: 'Cazador dos tres núcleos',
      description: 'Derrota a Mk-III, Soberano Mk-V e Gardiá Voltaica K-9.',
      unlocked: defeatedAllBosses,
    },
    {
      id: 'verified_pilot',
      title: 'Piloto determinista',
      description: 'Verifica un replay con 0 diverxencias ou importa un compartido.',
      unlocked: progress.verifiedReplaysCount >= 1 || progress.importedReplaysCount >= 1,
    },
  ];
  return raw.map((item) => {
    const loc = getLocalizedAchievement(item.id, locale);
    return loc ? { ...item, title: loc.title, description: loc.description } : item;
  });
}
