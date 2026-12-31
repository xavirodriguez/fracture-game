import type { BiomeId } from './biomes';
import type {
  BossKind,
  ExpeditionMode,
  FactionId,
  FactionStanding,
  FractureEventPayload,
  FractureStoredProgress,
  NarrativeChapterId,
  NarrativeDilemmaId,
  NarrativeLogId,
  NarrativeSpeakerId,
  NarrativeState,
  NarrativeTransmission,
  OperationId,
  RelicId,
  WorldFlagId,
} from './types';

export const FACTION_IDS: readonly FactionId[] = [
  'directorate',
  'iron_nomads',
  'salvagers_union',
  'remnants',
];

export const RADIO_CAST_IDS: readonly NarrativeSpeakerId[] = [
  'sora',
  'brask',
  'maren',
  'kael',
  'custodian',
];

export const WORLD_FLAG_IDS: readonly WorldFlagId[] = [
  'convoy_disrupted',
  'foundry_sabotaged',
  'salt_beacon_decoded',
  'dredger_cleared',
  'sovereign_fallen',
  'warden_opened',
  'trusted_contact',
];

export interface RelicCatalogItem {
  id: RelicId;
  rewardScrap: number;
  biomeId: BiomeId;
  relatedFaction: FactionId;
}

export const RELIC_CATALOG: readonly RelicCatalogItem[] = [
  { id: 'black_box', rewardScrap: 45, biomeId: 'patio_ocre', relatedFaction: 'iron_nomads' },
  { id: 'military_log', rewardScrap: 50, biomeId: 'patio_ocre', relatedFaction: 'directorate' },
  { id: 'industrial_blueprint', rewardScrap: 65, biomeId: 'fundicion_ceniza', relatedFaction: 'salvagers_union' },
  { id: 'experimental_core', rewardScrap: 80, biomeId: 'salar_industrial', relatedFaction: 'remnants' },
  { id: 'unknown_tech', rewardScrap: 90, biomeId: 'salar_industrial', relatedFaction: 'salvagers_union' },
];

export interface OperationStepDef {
  id: string;
  target: number;
}

export interface OperationCatalogItem {
  id: OperationId;
  biomeId: BiomeId;
  contact: NarrativeSpeakerId;
  faction: FactionId;
  rewardScrap: number;
  rewardRelic: RelicId;
  rewardFlags: readonly WorldFlagId[];
  steps: readonly OperationStepDef[];
}

export const OPERATION_CATALOG: readonly OperationCatalogItem[] = [
  {
    id: 'op_last_convoy',
    biomeId: 'patio_ocre',
    contact: 'maren',
    faction: 'iron_nomads',
    rewardScrap: 90,
    rewardRelic: 'black_box',
    rewardFlags: ['convoy_disrupted', 'trusted_contact'],
    steps: [
      { id: 'resolve_event', target: 1 },
      { id: 'interact_prop', target: 1 },
      { id: 'clear_wave', target: 1 },
    ],
  },
  {
    id: 'op_unsigned_fire',
    biomeId: 'fundicion_ceniza',
    contact: 'brask',
    faction: 'salvagers_union',
    rewardScrap: 130,
    rewardRelic: 'industrial_blueprint',
    rewardFlags: ['foundry_sabotaged'],
    steps: [
      { id: 'enter_foundry', target: 1 },
      { id: 'interact_relays', target: 2 },
      { id: 'face_sovereign', target: 1 },
    ],
  },
  {
    id: 'op_salt_echo',
    biomeId: 'salar_industrial',
    contact: 'kael',
    faction: 'remnants',
    rewardScrap: 160,
    rewardRelic: 'experimental_core',
    rewardFlags: ['salt_beacon_decoded'],
    steps: [
      { id: 'enter_salt', target: 1 },
      { id: 'scan_beacon', target: 1 },
      { id: 'resolve_or_boss', target: 1 },
    ],
  },
];

export const CHAPTER_IDS: readonly NarrativeChapterId[] = [
  'chapter_1',
  'chapter_2',
  'chapter_3',
  'chapter_4',
  'chapter_5',
  'chapter_6',
];

export interface NarrativeLogMeta {
  id: NarrativeLogId;
  region: BiomeId | 'faction';
  faction?: FactionId;
  sourceBoss?: BossKind;
}

export const NARRATIVE_LOG_CATALOG: readonly NarrativeLogMeta[] = [
  { id: 'patio_manifest', region: 'patio_ocre' },
  { id: 'patio_convoy_ping', region: 'patio_ocre' },
  { id: 'patio_dredger_box', region: 'patio_ocre', sourceBoss: 'dredger_mk3' },
  { id: 'foundry_ignition', region: 'fundicion_ceniza' },
  { id: 'foundry_armor_order', region: 'fundicion_ceniza' },
  { id: 'foundry_sovereign_tape', region: 'fundicion_ceniza', sourceBoss: 'slag_sovereign' },
  { id: 'salt_carrier_wave', region: 'salar_industrial' },
  { id: 'salt_quarantine_seal', region: 'salar_industrial' },
  { id: 'salt_master_archive', region: 'salar_industrial', sourceBoss: 'voltaic_guardian' },
  { id: 'fac_directorate_memo', region: 'faction', faction: 'directorate' },
  { id: 'fac_nomads_chart', region: 'faction', faction: 'iron_nomads' },
  { id: 'fac_salvagers_spec', region: 'faction', faction: 'salvagers_union' },
  { id: 'fac_remnants_oath', region: 'faction', faction: 'remnants' },
];

export interface DilemmaOptionDef {
  faction: FactionId;
  repDelta: Partial<Record<FactionId, number>>;
  unlocksLog: NarrativeLogId;
}

export interface NarrativeDilemmaDef {
  id: NarrativeDilemmaId;
  factions: readonly [FactionId, FactionId];
  options: readonly [DilemmaOptionDef, DilemmaOptionDef];
}

export const NARRATIVE_DILEMMA_CATALOG: readonly NarrativeDilemmaDef[] = [
  {
    id: 'dilemma_first_event',
    factions: ['directorate', 'iron_nomads'],
    options: [
      {
        faction: 'directorate',
        repDelta: { directorate: 25, iron_nomads: -10 },
        unlocksLog: 'fac_directorate_memo',
      },
      {
        faction: 'iron_nomads',
        repDelta: { iron_nomads: 25, directorate: -10 },
        unlocksLog: 'fac_nomads_chart',
      },
    ],
  },
  {
    id: 'dilemma_dredger_box',
    factions: ['salvagers_union', 'remnants'],
    options: [
      {
        faction: 'salvagers_union',
        repDelta: { salvagers_union: 25, remnants: -10 },
        unlocksLog: 'fac_salvagers_spec',
      },
      {
        faction: 'remnants',
        repDelta: { remnants: 25, salvagers_union: -10 },
        unlocksLog: 'fac_remnants_oath',
      },
    ],
  },
  {
    id: 'dilemma_sovereign_ledger',
    factions: ['iron_nomads', 'salvagers_union'],
    options: [
      {
        faction: 'iron_nomads',
        repDelta: { iron_nomads: 22, directorate: -8 },
        unlocksLog: 'fac_nomads_chart',
      },
      {
        faction: 'salvagers_union',
        repDelta: { salvagers_union: 22, remnants: -8 },
        unlocksLog: 'fac_salvagers_spec',
      },
    ],
  },
  {
    id: 'dilemma_salt_truth',
    factions: ['directorate', 'remnants'],
    options: [
      {
        faction: 'directorate',
        repDelta: { directorate: 28, iron_nomads: -10 },
        unlocksLog: 'fac_directorate_memo',
      },
      {
        faction: 'remnants',
        repDelta: { remnants: 28, salvagers_union: -10 },
        unlocksLog: 'fac_remnants_oath',
      },
    ],
  },
];

const VALID_CHAPTERS: ReadonlySet<string> = new Set(CHAPTER_IDS);
const VALID_LOGS: ReadonlySet<string> = new Set(NARRATIVE_LOG_CATALOG.map((l) => l.id));
const VALID_DILEMMAS: ReadonlySet<string> = new Set(NARRATIVE_DILEMMA_CATALOG.map((d) => d.id));
const VALID_FACTIONS: ReadonlySet<string> = new Set(FACTION_IDS);
const VALID_OPERATIONS: ReadonlySet<string> = new Set(OPERATION_CATALOG.map((o) => o.id));
const VALID_RELICS: ReadonlySet<string> = new Set(RELIC_CATALOG.map((r) => r.id));
const VALID_WORLD_FLAGS: ReadonlySet<string> = new Set(WORLD_FLAG_IDS);

export function getOperationById(id: string | null | undefined): OperationCatalogItem | undefined {
  if (!id) return undefined;
  return OPERATION_CATALOG.find((o) => o.id === id);
}

export function getRelicById(id: string | null | undefined): RelicCatalogItem | undefined {
  if (!id) return undefined;
  return RELIC_CATALOG.find((r) => r.id === id);
}

export function createDefaultNarrativeState(): NarrativeState {
  return {
    unlockedChapters: ['chapter_1'],
    unlockedLogs: [],
    factionReputation: {
      directorate: 0,
      iron_nomads: 0,
      salvagers_union: 0,
      remnants: 0,
    },
    resolvedDilemmas: {},
    pendingDilemmaId: null,
    lastDecisionByFaction: {},
    transmissionsSeen: [],
    sectorEventsResolved: 0,
    epilogueFaction: null,
    activeOperationId: null,
    operationStepProgress: {},
    completedOperationIds: [],
    recoveredRelics: [],
    claimedRelicRewards: [],
    worldFlags: [],
    storyPropsInteracted: 0,
  };
}

function clampRep(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(-100, Math.min(100, Math.round(value)));
}

export function sanitizeNarrativeState(raw: unknown): NarrativeState {
  const base = createDefaultNarrativeState();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<NarrativeState>;

  const chapters: NarrativeChapterId[] = ['chapter_1'];
  if (Array.isArray(src.unlockedChapters)) {
    for (const ch of src.unlockedChapters) {
      if (typeof ch === 'string' && VALID_CHAPTERS.has(ch) && !chapters.includes(ch as NarrativeChapterId)) {
        chapters.push(ch as NarrativeChapterId);
      }
    }
  }

  const logs: NarrativeLogId[] = [];
  if (Array.isArray(src.unlockedLogs)) {
    for (const lg of src.unlockedLogs) {
      if (typeof lg === 'string' && VALID_LOGS.has(lg) && !logs.includes(lg as NarrativeLogId)) {
        logs.push(lg as NarrativeLogId);
      }
    }
  }

  const repRaw = src.factionReputation && typeof src.factionReputation === 'object'
    ? src.factionReputation
    : base.factionReputation;
  const factionReputation: Record<FactionId, number> = {
    directorate: clampRep(repRaw.directorate),
    iron_nomads: clampRep(repRaw.iron_nomads),
    salvagers_union: clampRep(repRaw.salvagers_union),
    remnants: clampRep(repRaw.remnants),
  };

  const resolvedDilemmas: Record<string, 0 | 1> = {};
  if (src.resolvedDilemmas && typeof src.resolvedDilemmas === 'object') {
    for (const [k, v] of Object.entries(src.resolvedDilemmas)) {
      if (VALID_DILEMMAS.has(k) && (v === 0 || v === 1)) {
        resolvedDilemmas[k] = v;
      }
    }
  }

  const pendingDilemmaId =
    typeof src.pendingDilemmaId === 'string' &&
    VALID_DILEMMAS.has(src.pendingDilemmaId) &&
    !(src.pendingDilemmaId in resolvedDilemmas)
      ? (src.pendingDilemmaId as NarrativeDilemmaId)
      : null;

  const lastDecisionByFaction: Partial<Record<FactionId, NarrativeDilemmaId>> = {};
  if (src.lastDecisionByFaction && typeof src.lastDecisionByFaction === 'object') {
    for (const fId of FACTION_IDS) {
      const val = (src.lastDecisionByFaction as Record<string, unknown>)[fId];
      if (typeof val === 'string' && VALID_DILEMMAS.has(val)) {
        lastDecisionByFaction[fId] = val as NarrativeDilemmaId;
      }
    }
  }

  const transmissionsSeen: string[] = [];
  if (Array.isArray(src.transmissionsSeen)) {
    for (const id of src.transmissionsSeen.slice(-64)) {
      if (typeof id === 'string' && id.length > 0 && !transmissionsSeen.includes(id)) {
        transmissionsSeen.push(id);
      }
    }
  }

  const sectorEventsResolved =
    typeof src.sectorEventsResolved === 'number' && Number.isFinite(src.sectorEventsResolved)
      ? Math.max(0, Math.floor(src.sectorEventsResolved))
      : 0;

  const epilogueFaction =
    typeof src.epilogueFaction === 'string' && VALID_FACTIONS.has(src.epilogueFaction)
      ? (src.epilogueFaction as FactionId)
      : null;

  const completedOperationIds: OperationId[] = [];
  if (Array.isArray(src.completedOperationIds)) {
    for (const opId of src.completedOperationIds) {
      if (
        typeof opId === 'string' &&
        VALID_OPERATIONS.has(opId) &&
        !completedOperationIds.includes(opId as OperationId)
      ) {
        completedOperationIds.push(opId as OperationId);
      }
    }
  }

  const activeOperationId =
    typeof src.activeOperationId === 'string' &&
    VALID_OPERATIONS.has(src.activeOperationId) &&
    !completedOperationIds.includes(src.activeOperationId as OperationId)
      ? (src.activeOperationId as OperationId)
      : null;

  const operationStepProgress: Partial<Record<OperationId, number[]>> = {};
  if (src.operationStepProgress && typeof src.operationStepProgress === 'object') {
    for (const op of OPERATION_CATALOG) {
      const rawSteps = (src.operationStepProgress as Record<string, unknown>)[op.id];
      if (Array.isArray(rawSteps)) {
        operationStepProgress[op.id] = op.steps.map((step, idx) => {
          const val = rawSteps[idx];
          if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
          return Math.max(0, Math.min(step.target, Math.floor(val)));
        });
      }
    }
  }

  const recoveredRelics: RelicId[] = [];
  if (Array.isArray(src.recoveredRelics)) {
    for (const rId of src.recoveredRelics) {
      if (typeof rId === 'string' && VALID_RELICS.has(rId) && !recoveredRelics.includes(rId as RelicId)) {
        recoveredRelics.push(rId as RelicId);
      }
    }
  }

  const claimedRelicRewards: RelicId[] = [];
  if (Array.isArray(src.claimedRelicRewards)) {
    for (const rId of src.claimedRelicRewards) {
      if (
        typeof rId === 'string' &&
        VALID_RELICS.has(rId) &&
        recoveredRelics.includes(rId as RelicId) &&
        !claimedRelicRewards.includes(rId as RelicId)
      ) {
        claimedRelicRewards.push(rId as RelicId);
      }
    }
  }

  const worldFlags: WorldFlagId[] = [];
  if (Array.isArray(src.worldFlags)) {
    for (const wf of src.worldFlags) {
      if (typeof wf === 'string' && VALID_WORLD_FLAGS.has(wf) && !worldFlags.includes(wf as WorldFlagId)) {
        worldFlags.push(wf as WorldFlagId);
      }
    }
  }

  const storyPropsInteracted =
    typeof src.storyPropsInteracted === 'number' && Number.isFinite(src.storyPropsInteracted)
      ? Math.max(0, Math.floor(src.storyPropsInteracted))
      : 0;

  return {
    unlockedChapters: chapters,
    unlockedLogs: logs,
    factionReputation,
    resolvedDilemmas,
    pendingDilemmaId,
    lastDecisionByFaction,
    transmissionsSeen,
    sectorEventsResolved,
    epilogueFaction,
    activeOperationId,
    operationStepProgress,
    completedOperationIds,
    recoveredRelics,
    claimedRelicRewards,
    worldFlags,
    storyPropsInteracted,
  };
}

export function getNarrativeState(progress: FractureStoredProgress): NarrativeState {
  return sanitizeNarrativeState(progress.narrative);
}

export function getFactionStanding(reputation: number): FactionStanding {
  if (reputation <= -15) return 'hostile';
  if (reputation < 0) return 'cautious';
  if (reputation >= 20) return 'allied';
  return 'neutral';
}

export function getDominantFaction(state: NarrativeState): FactionId {
  let best: FactionId = 'salvagers_union';
  let bestRep = -999;
  for (const id of FACTION_IDS) {
    const rep = state.factionReputation[id];
    if (rep > bestRep) {
      bestRep = rep;
      best = id;
    }
  }
  return best;
}

export function getHighestChapterIndex(state: NarrativeState): number {
  let max = 1;
  for (const id of state.unlockedChapters) {
    const num = Number(id.split('_')[1]);
    if (Number.isFinite(num) && num > max) max = num;
  }
  return max;
}

export function getDilemmaById(id: string | null | undefined): NarrativeDilemmaDef | undefined {
  if (!id) return undefined;
  return NARRATIVE_DILEMMA_CATALOG.find((d) => d.id === id);
}

function addUnique<T extends string>(arr: readonly T[], value: T): T[] {
  return arr.includes(value) ? [...arr] : [...arr, value];
}

function queueDilemmaIfReady(state: NarrativeState, dilemmaId: NarrativeDilemmaId): NarrativeState {
  if (state.pendingDilemmaId) return state;
  if (dilemmaId in state.resolvedDilemmas) return state;
  return { ...state, pendingDilemmaId: dilemmaId };
}

function pickNextUnresolvedDilemma(state: NarrativeState): NarrativeDilemmaId | null {
  for (const d of NARRATIVE_DILEMMA_CATALOG) {
    if (!(d.id in state.resolvedDilemmas)) return d.id;
  }
  return null;
}

export interface NarrativeEventContext {
  expeditionMode: ExpeditionMode;
  wave: number;
  bossKindsDefeated: readonly BossKind[];
  biomesVisited: readonly BiomeId[];
  campaignWins: number;
  runsCompleted: number;
}

/**
 * Pure narrative reducer chained from progressReducer.
 * Strictly isolated from simulation RNG & hashes; caller guards `phase !== 'REPLAY'`.
 */
export function reduceNarrativeForEvent(
  prevState: NarrativeState | undefined,
  payload: FractureEventPayload,
  ctx: NarrativeEventContext,
): NarrativeState {
  const prev = sanitizeNarrativeState(prevState);
  if (ctx.expeditionMode === 'tutorial') return prev;

  let chapters = prev.unlockedChapters;
  let logs = prev.unlockedLogs;
  let sectorEventsResolved = prev.sectorEventsResolved;
  let pendingDilemmaId = prev.pendingDilemmaId;
  let epilogueFaction = prev.epilogueFaction;
  let activeOperationId = prev.activeOperationId;
  let operationStepProgress: Partial<Record<OperationId, number[]>> = prev.operationStepProgress;
  let completedOperationIds = prev.completedOperationIds;
  let recoveredRelics = prev.recoveredRelics;
  let worldFlags = prev.worldFlags;
  let storyPropsInteracted = prev.storyPropsInteracted;
  let changed = false;

  const unlockChapter = (id: NarrativeChapterId) => {
    if (!chapters.includes(id)) {
      chapters = addUnique(chapters, id);
      changed = true;
    }
  };
  const unlockLog = (id: NarrativeLogId) => {
    if (!logs.includes(id)) {
      logs = addUnique(logs, id);
      changed = true;
    }
  };
  const addFlag = (id: WorldFlagId) => {
    if (!worldFlags.includes(id)) {
      worldFlags = addUnique(worldFlags, id);
      changed = true;
    }
  };
  const addRelic = (id: RelicId) => {
    if (!recoveredRelics.includes(id)) {
      recoveredRelics = addUnique(recoveredRelics, id);
      changed = true;
    }
  };
  const maybeQueueDilemma = (id: NarrativeDilemmaId) => {
    if (!pendingDilemmaId && !(id in prev.resolvedDilemmas)) {
      pendingDilemmaId = id;
      changed = true;
    }
  };
  const advanceOpStep = (opId: OperationId, stepIdx: number, delta = 1) => {
    if (activeOperationId !== opId) return;
    if (completedOperationIds.includes(opId)) return;
    const def = getOperationById(opId);
    if (!def || !def.steps[stepIdx]) return;
    const currentArr = operationStepProgress[opId]
      ? [...operationStepProgress[opId]!]
      : def.steps.map(() => 0);
    const target = def.steps[stepIdx].target;
    const nextVal = Math.min(target, (currentArr[stepIdx] ?? 0) + delta);
    if (nextVal === currentArr[stepIdx]) return;
    currentArr[stepIdx] = nextVal;
    operationStepProgress = {
      ...operationStepProgress,
      [opId]: currentArr,
    };
    changed = true;
    const allDone = def.steps.every((s, idx) => (currentArr[idx] ?? 0) >= s.target);
    if (allDone) {
      completedOperationIds = addUnique(completedOperationIds, opId);
      addRelic(def.rewardRelic);
      for (const wf of def.rewardFlags) {
        addFlag(wf);
      }
      activeOperationId = null;
      unlockChapter(opId === 'op_last_convoy' ? 'chapter_2' : opId === 'op_unsigned_fire' ? 'chapter_4' : 'chapter_5');
    }
  };

  if (payload.type === 'gameOver') {
    unlockChapter('chapter_1');
    unlockLog('patio_manifest');
  }

  if (payload.type === 'waveStarted' && (payload.wave ?? ctx.wave) >= 2) {
    unlockChapter('chapter_2');
    unlockLog('patio_convoy_ping');
    advanceOpStep('op_last_convoy', 2, 1);
  }

  if (payload.type === 'storyPropScanned' || payload.type === 'storyPropDestroyed') {
    storyPropsInteracted += 1;
    changed = true;
    unlockChapter('chapter_2');
    if (payload.propKind === 'signal_relay') {
      unlockLog('foundry_ignition');
      advanceOpStep('op_unsigned_fire', 1, 1);
    } else if (payload.propKind === 'warning_beacon') {
      unlockLog('salt_carrier_wave');
      advanceOpStep('op_salt_echo', 1, 1);
    } else {
      unlockLog('patio_convoy_ping');
    }
    advanceOpStep('op_last_convoy', 1, 1);
    if (payload.propKind === 'abandoned_wreck') {
      advanceOpStep('op_unsigned_fire', 1, 1);
    }
  }

  if (payload.type === 'relicRecovered' && payload.relicId) {
    addRelic(payload.relicId);
    if (payload.relicId === 'black_box') unlockLog('patio_dredger_box');
    else if (payload.relicId === 'military_log') unlockLog('patio_manifest');
    else if (payload.relicId === 'industrial_blueprint') unlockLog('foundry_armor_order');
    else if (payload.relicId === 'experimental_core') unlockLog('salt_quarantine_seal');
    else if (payload.relicId === 'unknown_tech') unlockLog('salt_carrier_wave');
  }

  if (payload.type === 'sectorEventResolved') {
    sectorEventsResolved += 1;
    changed = true;
    unlockChapter('chapter_2');
    unlockLog('patio_convoy_ping');
    maybeQueueDilemma('dilemma_first_event');
    advanceOpStep('op_last_convoy', 0, 1);
    advanceOpStep('op_salt_echo', 2, 1);
    if (payload.sectorEventKind === 'convoy' && payload.sectorEventOutcome === 'intercepted') {
      addFlag('convoy_disrupted');
    }
  }

  if (payload.type === 'biomeChanged' && payload.biomeId) {
    if (payload.biomeId === 'patio_ocre') {
      unlockLog('patio_manifest');
    } else if (payload.biomeId === 'fundicion_ceniza') {
      unlockChapter('chapter_3');
      unlockLog('foundry_ignition');
      advanceOpStep('op_unsigned_fire', 0, 1);
    } else if (payload.biomeId === 'salar_industrial') {
      unlockChapter('chapter_4');
      unlockLog('salt_carrier_wave');
      advanceOpStep('op_salt_echo', 0, 1);
    }
  }

  if (payload.type === 'bossPhase' && payload.bossKind && payload.count === 1) {
    if (payload.bossKind === 'slag_sovereign') {
      unlockChapter('chapter_3');
      unlockLog('foundry_armor_order');
      advanceOpStep('op_unsigned_fire', 2, 1);
    } else if (payload.bossKind === 'voltaic_guardian') {
      unlockChapter('chapter_4');
      unlockLog('salt_quarantine_seal');
      advanceOpStep('op_salt_echo', 2, 1);
    }
  }

  if (payload.type === 'bossDefeated' && payload.bossKind) {
    const distinctBosses = new Set<BossKind>([...ctx.bossKindsDefeated, payload.bossKind]);
    if (payload.bossKind === 'dredger_mk3') {
      unlockChapter('chapter_3');
      unlockLog('patio_dredger_box');
      addFlag('dredger_cleared');
      maybeQueueDilemma('dilemma_dredger_box');
    } else if (payload.bossKind === 'slag_sovereign') {
      unlockChapter('chapter_5');
      unlockLog('foundry_sovereign_tape');
      addFlag('sovereign_fallen');
      advanceOpStep('op_unsigned_fire', 2, 1);
      maybeQueueDilemma('dilemma_sovereign_ledger');
    } else if (payload.bossKind === 'voltaic_guardian') {
      unlockChapter('chapter_6');
      unlockLog('salt_master_archive');
      addFlag('warden_opened');
      advanceOpStep('op_salt_echo', 2, 1);
      maybeQueueDilemma('dilemma_salt_truth');
    }
    if (distinctBosses.size >= 2) {
      unlockChapter('chapter_5');
    }
    if (distinctBosses.size >= 3) {
      unlockChapter('chapter_6');
      if (!epilogueFaction) {
        epilogueFaction = getDominantFaction(prev);
        changed = true;
      }
    }
  }

  if (payload.type === 'campaignVictory') {
    unlockChapter('chapter_6');
    unlockLog('salt_master_archive');
    addFlag('warden_opened');
    if (!epilogueFaction) {
      epilogueFaction = getDominantFaction(prev);
      changed = true;
    }
  }

  const resolvedCount = Object.keys(prev.resolvedDilemmas).length;
  if (logs.length >= 4) unlockChapter('chapter_4');
  if (resolvedCount >= 3) unlockChapter('chapter_5');

  if (!changed) return prev;

  return {
    ...prev,
    unlockedChapters: chapters,
    unlockedLogs: logs,
    pendingDilemmaId,
    sectorEventsResolved,
    epilogueFaction,
    activeOperationId,
    operationStepProgress,
    completedOperationIds,
    recoveredRelics,
    worldFlags,
    storyPropsInteracted,
  };
}

export interface DilemmaResolutionResult {
  ok: boolean;
  progress: FractureStoredProgress;
  reason?: 'not-found' | 'already-resolved' | 'invalid-option';
}

/** Pure atomic resolver for a faction narrative dilemma. */
export function resolveNarrativeDilemma(
  progress: FractureStoredProgress,
  dilemmaId: string,
  optionIndex: 0 | 1,
): DilemmaResolutionResult {
  const def = getDilemmaById(dilemmaId);
  if (!def) return { ok: false, progress, reason: 'not-found' };
  const state = getNarrativeState(progress);
  if (def.id in state.resolvedDilemmas) {
    return { ok: false, progress, reason: 'already-resolved' };
  }
  const opt = def.options[optionIndex];
  if (!opt) return { ok: false, progress, reason: 'invalid-option' };

  const nextRep: Record<FactionId, number> = { ...state.factionReputation };
  for (const fId of FACTION_IDS) {
    const delta = opt.repDelta[fId];
    if (typeof delta === 'number') {
      nextRep[fId] = clampRep(nextRep[fId] + delta);
    }
  }

  const nextResolved: Record<string, 0 | 1> = {
    ...state.resolvedDilemmas,
    [def.id]: optionIndex,
  };

  const nextLogs = addUnique(state.unlockedLogs, opt.unlocksLog);
  let nextChapters = state.unlockedChapters;
  if (nextLogs.length >= 4) nextChapters = addUnique(nextChapters, 'chapter_4');
  if (Object.keys(nextResolved).length >= 3) nextChapters = addUnique(nextChapters, 'chapter_5');

  const nextLastDecision: Partial<Record<FactionId, NarrativeDilemmaId>> = {
    ...state.lastDecisionByFaction,
    [def.factions[0]]: def.id,
    [def.factions[1]]: def.id,
  };

  const nextStateBase: NarrativeState = {
    ...state,
    unlockedChapters: nextChapters,
    unlockedLogs: nextLogs,
    factionReputation: nextRep,
    resolvedDilemmas: nextResolved,
    pendingDilemmaId: state.pendingDilemmaId === def.id ? null : state.pendingDilemmaId,
    lastDecisionByFaction: nextLastDecision,
  };

  // Surface a queued follow-up dilemma if another boss/event already unlocked it previously
  const shouldKeepClear = nextStateBase.pendingDilemmaId !== null;
  const finalState: NarrativeState = shouldKeepClear
    ? nextStateBase
    : { ...nextStateBase, pendingDilemmaId: null };

  // Keep helper referenced for future expansion without dead logic
  void queueDilemmaIfReady;
  void pickNextUnresolvedDilemma;

  return {
    ok: true,
    progress: {
      ...progress,
      narrative: finalState,
    },
  };
}

export interface OperationSelectionResult {
  ok: boolean;
  progress: FractureStoredProgress;
  reason?: 'not-found' | 'already-completed';
}

/** Pure atomic selector for the active narrative operation before launching a run. */
export function selectNarrativeOperation(
  progress: FractureStoredProgress,
  operationId: OperationId | null,
): OperationSelectionResult {
  const state = getNarrativeState(progress);
  if (operationId === null) {
    return {
      ok: true,
      progress: {
        ...progress,
        narrative: { ...state, activeOperationId: null },
      },
    };
  }
  const def = getOperationById(operationId);
  if (!def) return { ok: false, progress, reason: 'not-found' };
  if (state.completedOperationIds.includes(def.id)) {
    return { ok: false, progress, reason: 'already-completed' };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: { ...state, activeOperationId: def.id },
    },
  };
}

export interface RelicClaimResult {
  ok: boolean;
  progress: FractureStoredProgress;
  scrapAwarded: number;
  reason?: 'not-found' | 'not-recovered' | 'already-claimed';
}

/** Pure atomic one-time scrap reward claim for a recovered narrative relic. */
export function claimRelicReward(
  progress: FractureStoredProgress,
  relicId: RelicId,
): RelicClaimResult {
  const def = getRelicById(relicId);
  if (!def) return { ok: false, progress, scrapAwarded: 0, reason: 'not-found' };
  const state = getNarrativeState(progress);
  if (!state.recoveredRelics.includes(def.id)) {
    return { ok: false, progress, scrapAwarded: 0, reason: 'not-recovered' };
  }
  if (state.claimedRelicRewards.includes(def.id)) {
    return { ok: false, progress, scrapAwarded: 0, reason: 'already-claimed' };
  }
  return {
    ok: true,
    scrapAwarded: def.rewardScrap,
    progress: {
      ...progress,
      totalScrap: progress.totalScrap + def.rewardScrap,
      narrative: {
        ...state,
        claimedRelicRewards: addUnique(state.claimedRelicRewards, def.id),
      },
    },
  };
}

/**
 * Pure mapping from gameplay events to ephemeral radio transmissions (never affects RNG/hash).
 */
export function resolveTransmissionForEvent(
  payload: FractureEventPayload,
  narrative: NarrativeState,
): NarrativeTransmission | null {
  if (payload.type === 'bossPhase' && payload.bossKind && payload.count === 1) {
    return {
      id: `boss_pre_${payload.bossKind}`,
      speaker: payload.bossKind,
      channel: 'boss_pre',
      titleKey: `bosses.${payload.bossKind}.preTitle`,
      bodyKey: `bosses.${payload.bossKind}.preLine`,
      durationMs: 6500,
      priority: 3,
    };
  }
  if (payload.type === 'bossDefeated' && payload.bossKind) {
    return {
      id: `boss_post_${payload.bossKind}`,
      speaker: payload.bossKind,
      channel: 'boss_post',
      titleKey: `bosses.${payload.bossKind}.postTitle`,
      bodyKey: `bosses.${payload.bossKind}.postLine`,
      durationMs: 7000,
      priority: 3,
    };
  }
  if (payload.type === 'campaignVictory') {
    const dom = narrative.epilogueFaction ?? getDominantFaction(narrative);
    return {
      id: `ending_${dom}`,
      speaker: 'vela',
      faction: dom,
      channel: 'ending',
      titleKey: 'ending.title',
      bodyKey: `ending.${dom}`,
      durationMs: 8500,
      epilogueFaction: dom,
      priority: 3,
    };
  }
  if (payload.type === 'relicRecovered' && payload.relicId) {
    const speaker: NarrativeSpeakerId =
      payload.relicId === 'unknown_tech' || payload.relicId === 'experimental_core'
        ? 'custodian'
        : 'sora';
    return {
      id: `relic_${payload.relicId}`,
      speaker,
      channel: 'relic',
      titleKey: 'relics.radioTitle',
      bodyKey: `relics.${payload.relicId}.radioLine`,
      durationMs: 5600,
      relicId: payload.relicId,
      priority: 3,
    };
  }
  if ((payload.type === 'storyPropScanned' || payload.type === 'storyPropDestroyed') && payload.propKind) {
    const speaker: NarrativeSpeakerId =
      payload.propKind === 'abandoned_wreck'
        ? 'brask'
        : payload.propKind === 'signal_relay'
          ? 'sora'
          : payload.propKind === 'warning_beacon'
            ? 'kael'
            : 'maren';
    return {
      id: `prop_${payload.type}_${payload.propKind}`,
      speaker,
      channel: 'prop',
      titleKey: `props.${payload.propKind}.label`,
      bodyKey:
        payload.type === 'storyPropScanned'
          ? `props.${payload.propKind}.scanLine`
          : `props.${payload.propKind}.destroyLine`,
      durationMs: 4400,
      propKind: payload.propKind,
      priority: 1,
    };
  }
  if (payload.type === 'biomeChanged' && payload.biomeId && payload.biomeId !== 'patio_ocre') {
    const speaker: NarrativeSpeakerId =
      payload.biomeId === 'fundicion_ceniza'
        ? narrative.worldFlags.includes('foundry_sabotaged')
          ? 'brask'
          : 'sora'
        : narrative.worldFlags.includes('salt_beacon_decoded')
          ? 'custodian'
          : 'kael';
    const faction: FactionId =
      payload.biomeId === 'fundicion_ceniza' ? 'salvagers_union' : 'remnants';
    return {
      id: `biome_${payload.biomeId}`,
      speaker,
      faction,
      channel: 'biome',
      titleKey: `biomes.${payload.biomeId}.radioTitle`,
      bodyKey: `biomes.${payload.biomeId}.radioLine`,
      durationMs: 5500,
      priority: 2,
    };
  }
  if (payload.type === 'sectorEventResolved') {
    const speaker: NarrativeSpeakerId = narrative.worldFlags.includes('trusted_contact')
      ? 'maren'
      : getDominantFaction(narrative);
    return {
      id: `event_${payload.sectorEventKind ?? 'convoy'}_${payload.sectorEventOutcome ?? 'cleared'}`,
      speaker,
      faction: getDominantFaction(narrative),
      channel: 'event',
      titleKey: 'event.radioTitle',
      bodyKey:
        payload.sectorEventOutcome === 'intercepted'
          ? 'event.convoyIntercepted'
          : payload.sectorEventOutcome === 'cleared'
            ? 'event.ambushCleared'
            : 'event.signalLost',
      durationMs: 5000,
      priority: 2,
    };
  }
  return null;
}

export function getTransmissionCountForSeen(state: NarrativeState, id: string): NarrativeState {
  if (state.transmissionsSeen.includes(id)) return state;
  return {
    ...state,
    transmissionsSeen: [...state.transmissionsSeen.slice(-63), id],
  };
}
