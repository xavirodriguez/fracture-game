import type { BiomeId } from './biomes';
import type {
  BossKind,
  CampaignFinaleStage,
  EndingKey,
  EpisodeBeat,
  EvacuationLevel,
  ExpeditionMode,
  FactionId,
  FactionStanding,
  FinalGateChoice,
  FractureEventPayload,
  FractureStoredProgress,
  IlanMemoryLevel,
  LastSignalState,
  NarrativeChapterId,
  NarrativeDilemmaId,
  NarrativeEpisodeState,
  NarrativeLogId,
  NarrativeSpeakerId,
  NarrativeState,
  NarrativeTransmission,
  OpenQuestionId,
  OperationCategory,
  OperationId,
  RelicId,
  ReplayFactionTerritory,
  TransponderFragmentId,
  ValveStatus,
  WorldFlagId,
} from './types';

export const TRANSPONDER_FRAGMENT_IDS: readonly TransponderFragmentId[] = [
  'frag_static_echo',
  'frag_squad_callsign',
  'frag_foundry_stamp',
  'frag_full_warning',
];

const VALID_FRAGMENTS: ReadonlySet<string> = new Set(TRANSPONDER_FRAGMENT_IDS);

export const FACTION_IDS: readonly FactionId[] = [
  'directorate',
  'iron_nomads',
  'salvagers_union',
  'remnants',
];

/**
 * PROVISIONAL CONFIG (canon open per docs/NARRATIVE_BIBLES.md §10):
 * The exact faction demanding removal of the secondary valve in Ch. 2 is NOT closed canon yet.
 * Isolated here behind a single helper so no dialogue or test treats it as final canon.
 */
export const DEFAULT_VALVE_FACTION_ID: FactionId = 'iron_nomads';

export function getProvisionalValveFactionId(): FactionId {
  return DEFAULT_VALVE_FACTION_ID;
}

export const EPISODE_BEATS: readonly EpisodeBeat[] = [
  'intrigue',
  'discovery',
  'revelation',
  'anticipation',
];

export const OPEN_QUESTION_IDS: readonly OpenQuestionId[] = [
  'q_who_is_calling',
  'q_valve_price',
  'q_foundry_supplies',
  'q_who_closed_gate',
  'q_full_signal',
  'q_after_the_turn',
];

export const RADIO_CAST_IDS: readonly NarrativeSpeakerId[] = [
  'sora',
  'brask',
  'maren',
  'kael',
  'custodian',
  'k9',
  'ilan',
];

export const WORLD_FLAG_IDS: readonly WorldFlagId[] = [
  'convoy_disrupted',
  'foundry_sabotaged',
  'salt_beacon_decoded',
  'dredger_cleared',
  'sovereign_fallen',
  'warden_opened',
  'line_sealed',
  'trusted_contact',
];

export const CAMPAIGN_FINALE_STAGES: readonly CampaignFinaleStage[] = [
  'CAMPAIGN_RUNNING',
  'K9_DEFEATED',
  'FINAL_CONVERSATION',
  'CONFESS_OR_REMAIN_SILENT',
  'OPEN_OR_SEAL',
  'ENDING_SCENE',
  'EPILOGUE',
  'CAMPAIGN_COMPLETED',
];

const VALID_FINALE_STAGES: ReadonlySet<string> = new Set(CAMPAIGN_FINALE_STAGES);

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
  category: OperationCategory;
  biomeId: BiomeId;
  contact: NarrativeSpeakerId;
  faction: FactionId;
  rewardScrap: number;
  rewardRelic: RelicId;
  rewardFlags: readonly WorldFlagId[];
  steps: readonly OperationStepDef[];
}

export const CORE_OPERATION_CATALOG: readonly OperationCatalogItem[] = [
  {
    id: 'op_last_convoy',
    category: 'story_core',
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
    category: 'story_core',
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
    category: 'story_core',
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

export const FACTION_OPERATION_CATALOG: readonly OperationCatalogItem[] = [
  {
    id: 'op_dir_lockdown',
    category: 'faction_exclusive',
    biomeId: 'patio_ocre',
    contact: 'kael',
    faction: 'directorate',
    rewardScrap: 110,
    rewardRelic: 'military_log',
    rewardFlags: ['dredger_cleared'],
    steps: [
      { id: 'resolve_event', target: 1 },
      { id: 'interact_prop', target: 1 },
    ],
  },
  {
    id: 'op_nom_convoy_corridor',
    category: 'faction_exclusive',
    biomeId: 'patio_ocre',
    contact: 'maren',
    faction: 'iron_nomads',
    rewardScrap: 115,
    rewardRelic: 'black_box',
    rewardFlags: ['convoy_disrupted', 'trusted_contact'],
    steps: [
      { id: 'escort_evac', target: 1 },
      { id: 'clear_wave', target: 1 },
    ],
  },
  {
    id: 'op_sal_bypass_rig',
    category: 'faction_exclusive',
    biomeId: 'fundicion_ceniza',
    contact: 'brask',
    faction: 'salvagers_union',
    rewardScrap: 135,
    rewardRelic: 'industrial_blueprint',
    rewardFlags: ['foundry_sabotaged'],
    steps: [
      { id: 'enter_foundry', target: 1 },
      { id: 'survive_discharge', target: 1 },
    ],
  },
  {
    id: 'op_rem_signal_ledger',
    category: 'faction_exclusive',
    biomeId: 'salar_industrial',
    contact: 'sora',
    faction: 'remnants',
    rewardScrap: 155,
    rewardRelic: 'experimental_core',
    rewardFlags: ['salt_beacon_decoded'],
    steps: [
      { id: 'recover_fragment', target: 2 },
      { id: 'scan_beacon', target: 1 },
    ],
  },
];

export const OPERATION_CATALOG: readonly OperationCatalogItem[] = [
  ...CORE_OPERATION_CATALOG,
  ...FACTION_OPERATION_CATALOG,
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
const VALID_OPEN_QUESTIONS: ReadonlySet<string> = new Set(OPEN_QUESTION_IDS);
const VALID_VALVE_STATUSES: ReadonlySet<string> = new Set(['pending', 'intact', 'dismantled']);
const VALID_FINAL_CHOICES: ReadonlySet<string> = new Set(['open', 'seal']);
const VALID_MEMORY_LEVELS: ReadonlySet<string> = new Set(['full', 'faded']);

export function getOperationById(id: string | null | undefined): OperationCatalogItem | undefined {
  if (!id) return undefined;
  return OPERATION_CATALOG.find((o) => o.id === id);
}

export function getRelicById(id: string | null | undefined): RelicCatalogItem | undefined {
  if (!id) return undefined;
  return RELIC_CATALOG.find((r) => r.id === id);
}

export function createDefaultEpisodeState(): NarrativeEpisodeState {
  return {
    episodeNumber: 1,
    intrigueShown: false,
    discoveryUnlocked: false,
    revelationUnlocked: false,
    anticipationPending: false,
    openQuestionId: 'q_who_is_calling',
    lastOutcome: null,
  };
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
    episode: createDefaultEpisodeState(),
    valveStatus: 'pending',
    valveFactionId: DEFAULT_VALVE_FACTION_ID,
    detourTaken: false,
    ilanMemoryLevel: 'full',
    confessedToIlan: null,
    finalGateChoice: null,
    chapter2Resolved: false,
    chapter4Seen: false,
    chapter5Seen: false,
    commonEpilogueSeen: false,
    lastRunAnticipationReady: false,
    transponderFragments: [],
    evacuationProgress: 0,
    truthRevealedToSora: false,
    dischargeInterruptsSeen: 0,
    finaleStage: 'CAMPAIGN_RUNNING',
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

  const epRaw = src.episode && typeof src.episode === 'object' ? src.episode : null;
  const episode: NarrativeEpisodeState = {
    episodeNumber:
      epRaw && typeof epRaw.episodeNumber === 'number' && Number.isFinite(epRaw.episodeNumber)
        ? Math.max(1, Math.floor(epRaw.episodeNumber))
        : 1,
    intrigueShown: Boolean(epRaw?.intrigueShown),
    discoveryUnlocked: Boolean(epRaw?.discoveryUnlocked),
    revelationUnlocked: Boolean(epRaw?.revelationUnlocked),
    anticipationPending: Boolean(epRaw?.anticipationPending),
    openQuestionId:
      epRaw && typeof epRaw.openQuestionId === 'string' && VALID_OPEN_QUESTIONS.has(epRaw.openQuestionId)
        ? (epRaw.openQuestionId as OpenQuestionId)
        : 'q_who_is_calling',
    lastOutcome:
      epRaw?.lastOutcome === 'victory' || epRaw?.lastOutcome === 'defeat'
        ? epRaw.lastOutcome
        : null,
  };

  const valveStatus: ValveStatus =
    typeof src.valveStatus === 'string' && VALID_VALVE_STATUSES.has(src.valveStatus)
      ? (src.valveStatus as ValveStatus)
      : 'pending';

  const valveFactionId: FactionId =
    typeof src.valveFactionId === 'string' && VALID_FACTIONS.has(src.valveFactionId)
      ? (src.valveFactionId as FactionId)
      : DEFAULT_VALVE_FACTION_ID;

  const detourTaken = Boolean(src.detourTaken);
  const ilanMemoryLevel: IlanMemoryLevel =
    typeof src.ilanMemoryLevel === 'string' && VALID_MEMORY_LEVELS.has(src.ilanMemoryLevel)
      ? (src.ilanMemoryLevel as IlanMemoryLevel)
      : detourTaken
        ? 'faded'
        : 'full';

  const confessedToIlan =
    typeof src.confessedToIlan === 'boolean' ? src.confessedToIlan : null;

  const finalGateChoice: FinalGateChoice | null =
    typeof src.finalGateChoice === 'string' && VALID_FINAL_CHOICES.has(src.finalGateChoice)
      ? (src.finalGateChoice as FinalGateChoice)
      : null;

  const chapter2Resolved = Boolean(src.chapter2Resolved) || valveStatus !== 'pending';
  const chapter4Seen = Boolean(src.chapter4Seen);
  const chapter5Seen = Boolean(src.chapter5Seen);
  const commonEpilogueSeen = Boolean(src.commonEpilogueSeen);
  const lastRunAnticipationReady = Boolean(src.lastRunAnticipationReady);

  const transponderFragments: TransponderFragmentId[] = [];
  if (Array.isArray(src.transponderFragments)) {
    for (const fId of src.transponderFragments) {
      if (
        typeof fId === 'string' &&
        VALID_FRAGMENTS.has(fId) &&
        !transponderFragments.includes(fId as TransponderFragmentId)
      ) {
        transponderFragments.push(fId as TransponderFragmentId);
      }
    }
  }
  const evacuationProgress =
    typeof src.evacuationProgress === 'number' && Number.isFinite(src.evacuationProgress)
      ? Math.max(0, Math.floor(src.evacuationProgress))
      : 0;
  const truthRevealedToSora = Boolean(src.truthRevealedToSora) || chapter4Seen;
  const dischargeInterruptsSeen =
    typeof src.dischargeInterruptsSeen === 'number' && Number.isFinite(src.dischargeInterruptsSeen)
      ? Math.max(0, Math.floor(src.dischargeInterruptsSeen))
      : 0;
  const finaleStage: CampaignFinaleStage =
    typeof src.finaleStage === 'string' && VALID_FINALE_STAGES.has(src.finaleStage)
      ? (src.finaleStage as CampaignFinaleStage)
      : commonEpilogueSeen && finalGateChoice !== null
        ? 'CAMPAIGN_COMPLETED'
        : finalGateChoice !== null
          ? 'ENDING_SCENE'
          : confessedToIlan !== null
            ? 'OPEN_OR_SEAL'
            : 'CAMPAIGN_RUNNING';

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
    episode,
    valveStatus,
    valveFactionId,
    detourTaken,
    ilanMemoryLevel,
    confessedToIlan,
    finalGateChoice,
    chapter2Resolved,
    chapter4Seen,
    chapter5Seen,
    commonEpilogueSeen,
    lastRunAnticipationReady,
    transponderFragments,
    evacuationProgress,
    truthRevealedToSora,
    dischargeInterruptsSeen,
    finaleStage,
  };
}

/** Unified conceptual view aligned with LastSignalState without duplicating stored fields. */
export function getLastSignalState(narrative: NarrativeState): LastSignalState {
  return {
    transponderFragments: narrative.transponderFragments.length,
    secondaryValveRemoved: narrative.valveStatus === 'dismantled',
    tookDelayedRoute: narrative.detourTaken,
    evacuationProgress: narrative.evacuationProgress,
    truthRevealedToSora: narrative.truthRevealedToSora || narrative.chapter4Seen,
    truthConfessedToIlan: narrative.confessedToIlan === true,
    finalDecision:
      narrative.finalGateChoice === 'open'
        ? 'opened'
        : narrative.finalGateChoice === 'seal'
          ? 'sealed'
          : null,
  };
}

/** Builds deterministic territorial context frozen into the FR11 replay header. */
export function buildReplayFactionTerritory(narrative: NarrativeState): ReplayFactionTerritory {
  const standings: Record<FactionId, FactionStanding> = {
    directorate: getFactionStanding(narrative.factionReputation.directorate),
    iron_nomads: getFactionStanding(narrative.factionReputation.iron_nomads),
    salvagers_union: getFactionStanding(narrative.factionReputation.salvagers_union),
    remnants: getFactionStanding(narrative.factionReputation.remnants),
  };
  const nomadBonus = standings.iron_nomads === 'allied' ? 1 : 0;
  const opBonus = narrative.completedOperationIds.includes('op_nom_convoy_corridor') ? 1 : 0;
  const transponderFragmentsAtStart = Array.from(new Set(narrative.transponderFragments)).sort();
  return {
    standings,
    valveRemovedAtStart: narrative.valveStatus === 'dismantled',
    delayedRouteAtStart: narrative.detourTaken,
    activeOperationId: narrative.activeOperationId,
    evacuationBonus: nomadBonus + opBonus,
    transponderFragmentsAtStart,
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

/**
 * Derives living evacuation capacity from faction alliances, resolved dilemmas,
 * completed operations, and sector events. Never depends on confessing or detouring.
 */
export function computeEvacuationLevel(state: NarrativeState): EvacuationLevel {
  const alliedCount = FACTION_IDS.filter((f) => getFactionStanding(state.factionReputation[f]) === 'allied').length;
  const resolvedCount = Object.keys(state.resolvedDilemmas).length;
  const completedOps = state.completedOperationIds.length;
  const eventBonus = state.sectorEventsResolved >= 2 ? 1 : 0;
  const score = alliedCount * 2 + resolvedCount + completedOps + eventBonus;
  if (score >= 5) return 'broad';
  if (score >= 2) return 'partial';
  return 'minimal';
}

export interface PumpImpactSummary {
  impactKind: 'full_discharge' | 'final_rebound' | 'pending';
  pumpExposed: boolean;
  valveAbsorbs: boolean;
  mitigatesPartial: boolean;
  everyoneSaved: false;
}

/**
 * Pure physical rules summary for the Ch. 6 turn:
 * - Dismantled valve leaves Sora's mother's pump exposed in BOTH endings.
 * - Intact valve absorbs the weaker final rebound in Seal; mitigates part of Open without stopping full discharge.
 * - Opening the gate never saves everyone.
 */
export function computePumpImpactSummary(
  finalChoice: FinalGateChoice | null,
  valveStatus: ValveStatus,
): PumpImpactSummary {
  if (finalChoice === 'open') {
    return {
      impactKind: 'full_discharge',
      pumpExposed: valveStatus === 'dismantled',
      valveAbsorbs: false,
      mitigatesPartial: valveStatus === 'intact',
      everyoneSaved: false,
    };
  }
  if (finalChoice === 'seal') {
    return {
      impactKind: 'final_rebound',
      pumpExposed: valveStatus === 'dismantled',
      valveAbsorbs: valveStatus === 'intact',
      mitigatesPartial: false,
      everyoneSaved: false,
    };
  }
  return {
    impactKind: 'pending',
    pumpExposed: valveStatus === 'dismantled',
    valveAbsorbs: false,
    mitigatesPartial: false,
    everyoneSaved: false,
  };
}

export function getEndingKey(
  finalChoice: FinalGateChoice | null,
  confessedToIlan: boolean | null,
): EndingKey | null {
  if (finalChoice === null || confessedToIlan === null) return null;
  if (finalChoice === 'open') return confessedToIlan ? 'open_confess' : 'open_silent';
  return confessedToIlan ? 'seal_confess' : 'seal_silent';
}

export function getActiveOpenQuestionId(state: NarrativeState): OpenQuestionId {
  if (state.finalGateChoice !== null) return 'q_after_the_turn';
  if (state.unlockedChapters.includes('chapter_5') || state.chapter5Seen) return 'q_full_signal';
  if (state.unlockedChapters.includes('chapter_4') || state.chapter4Seen) return 'q_who_closed_gate';
  if (state.chapter2Resolved || state.unlockedChapters.includes('chapter_3')) return 'q_foundry_supplies';
  if (state.unlockedChapters.includes('chapter_2')) return 'q_valve_price';
  return 'q_who_is_calling';
}

/** Maps the 6 canonical chapters onto the 4 radio presentation episodes. */
export function getEpisodeNumberForChapters(chapters: readonly NarrativeChapterId[]): 1 | 2 | 3 | 4 {
  if (chapters.includes('chapter_6')) return 4;
  if (chapters.includes('chapter_4') || chapters.includes('chapter_5')) return 3;
  if (chapters.includes('chapter_2') || chapters.includes('chapter_3')) return 2;
  return 1;
}

export function isFactionOperationUnlocked(opId: OperationId, state: NarrativeState): boolean {
  if (state.activeOperationId === opId || state.completedOperationIds.includes(opId)) {
    return true;
  }
  const op = getOperationById(opId);
  if (!op) return false;
  if (op.category === 'story_core') {
    if (op.id === 'op_last_convoy') return true;
    if (op.id === 'op_unsigned_fire') {
      return (
        state.chapter2Resolved ||
        state.unlockedChapters.includes('chapter_2') ||
        state.unlockedChapters.includes('chapter_3')
      );
    }
    return (
      state.chapter4Seen ||
      state.unlockedChapters.includes('chapter_4') ||
      state.unlockedChapters.includes('chapter_5')
    );
  }
  // faction_exclusive: hostile factions never offer new exclusive ops,
  // while existing active/completed ops stay preserved above.
  const standing = getFactionStanding(state.factionReputation[op.faction]);
  if (standing === 'hostile') return false;
  if (op.id === 'op_dir_lockdown' || op.id === 'op_nom_convoy_corridor') {
    return (
      state.chapter2Resolved ||
      state.unlockedChapters.includes('chapter_2') ||
      state.factionReputation[op.faction] >= 10
    );
  }
  if (op.id === 'op_sal_bypass_rig') {
    return (
      state.chapter2Resolved ||
      state.unlockedChapters.includes('chapter_3')
    );
  }
  return (
    state.unlockedChapters.includes('chapter_3') ||
    state.unlockedChapters.includes('chapter_4') ||
    state.chapter4Seen
  );
}

export interface FactionConsequenceSummary {
  standing: FactionStanding;
  routeSupport: 'full' | 'limited' | 'none';
  convoyPresence: 'allied' | 'neutral' | 'hostile';
  hostileEscalation: boolean;
}

export function getFactionConsequenceSummary(
  factionId: FactionId,
  state: NarrativeState,
): FactionConsequenceSummary {
  const standing = getFactionStanding(state.factionReputation[factionId]);
  if (standing === 'allied') {
    return { standing, routeSupport: 'full', convoyPresence: 'allied', hostileEscalation: false };
  }
  if (standing === 'hostile') {
    return { standing, routeSupport: 'none', convoyPresence: 'hostile', hostileEscalation: true };
  }
  if (standing === 'cautious') {
    return { standing, routeSupport: 'none', convoyPresence: 'neutral', hostileEscalation: false };
  }
  return { standing, routeSupport: 'limited', convoyPresence: 'neutral', hostileEscalation: false };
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
  const epilogueFaction = prev.epilogueFaction;
  let activeOperationId = prev.activeOperationId;
  let operationStepProgress: Partial<Record<OperationId, number[]>> = prev.operationStepProgress;
  let completedOperationIds = prev.completedOperationIds;
  let recoveredRelics = prev.recoveredRelics;
  let worldFlags = prev.worldFlags;
  let storyPropsInteracted = prev.storyPropsInteracted;
  let episode: NarrativeEpisodeState = prev.episode;
  let lastRunAnticipationReady = prev.lastRunAnticipationReady;
  let valveStatus: ValveStatus = prev.valveStatus;
  let chapter2Resolved = prev.chapter2Resolved;
  let transponderFragments = prev.transponderFragments;
  let evacuationProgress = prev.evacuationProgress;
  let dischargeInterruptsSeen = prev.dischargeInterruptsSeen;
  let finaleStage: CampaignFinaleStage = prev.finaleStage;
  let changed = false;

  const updateEpisode = (patch: Partial<NarrativeEpisodeState>) => {
    const nextEp: NarrativeEpisodeState = { ...episode, ...patch };
    if (
      nextEp.episodeNumber !== episode.episodeNumber ||
      nextEp.intrigueShown !== episode.intrigueShown ||
      nextEp.discoveryUnlocked !== episode.discoveryUnlocked ||
      nextEp.revelationUnlocked !== episode.revelationUnlocked ||
      nextEp.anticipationPending !== episode.anticipationPending ||
      nextEp.openQuestionId !== episode.openQuestionId ||
      nextEp.lastOutcome !== episode.lastOutcome
    ) {
      episode = nextEp;
      changed = true;
    }
  };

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
      // Operations reward material/territorial progression ONLY; never unlock story chapters.
    }
  };

  if (payload.type === 'gameOver') {
    unlockChapter('chapter_1');
    unlockLog('patio_manifest');
    const nextQuestion = getActiveOpenQuestionId({ ...prev, unlockedChapters: chapters });
    updateEpisode({
      discoveryUnlocked: true,
      anticipationPending: true,
      openQuestionId: nextQuestion,
      lastOutcome: 'defeat',
      episodeNumber: getEpisodeNumberForChapters(chapters),
    });
    if (!lastRunAnticipationReady) {
      lastRunAnticipationReady = true;
      changed = true;
    }
  }

  if (payload.type === 'waveStarted') {
    if ((payload.wave ?? ctx.wave) <= 1) {
      updateEpisode({ intrigueShown: true });
    } else {
      unlockLog('patio_convoy_ping');
      advanceOpStep('op_last_convoy', 2, 1);
      advanceOpStep('op_nom_convoy_corridor', 1, 1);
      updateEpisode({ discoveryUnlocked: true });
    }
  }

  if (payload.type === 'fragmentRecovered' && payload.fragmentId && VALID_FRAGMENTS.has(payload.fragmentId)) {
    if (!transponderFragments.includes(payload.fragmentId)) {
      transponderFragments = addUnique(transponderFragments, payload.fragmentId);
      changed = true;
    }
    unlockChapter('chapter_1');
    advanceOpStep('op_rem_signal_ledger', 0, 1);
    updateEpisode({ discoveryUnlocked: true });
  }

  if (payload.type === 'valveDismantled') {
    // Only resolve Ch. 2 via in-world dismantle if the player has NOT already chosen 'detour'.
    if (valveStatus === 'pending' && !prev.detourTaken) {
      valveStatus = 'dismantled';
      chapter2Resolved = true;
      unlockChapter('chapter_2');
      unlockChapter('chapter_3');
      updateEpisode({
        revelationUnlocked: true,
        episodeNumber: getEpisodeNumberForChapters(chapters),
      });
      changed = true;
    }
  }

  if (payload.type === 'evacuationConvoyResolved') {
    const delta = Math.max(1, Math.floor(payload.evacuationDelta ?? 1));
    evacuationProgress += delta;
    changed = true;
    advanceOpStep('op_nom_convoy_corridor', 0, 1);
    updateEpisode({ discoveryUnlocked: true });
  }

  if (payload.type === 'dischargeCyclePhase') {
    if (payload.dischargePhase === 'surge' || payload.dischargePhase === 'interrupted') {
      advanceOpStep('op_sal_bypass_rig', 1, 1);
    }
    if (payload.dischargePhase === 'interrupted') {
      dischargeInterruptsSeen += 1;
      changed = true;
    }
  }

  if (payload.type === 'storyPropScanned' || payload.type === 'storyPropDestroyed') {
    storyPropsInteracted += 1;
    changed = true;
    updateEpisode({ discoveryUnlocked: true });
    if (payload.propKind === 'signal_relay') {
      unlockLog('foundry_ignition');
      advanceOpStep('op_unsigned_fire', 1, 1);
    } else if (payload.propKind === 'warning_beacon') {
      unlockLog('salt_carrier_wave');
      advanceOpStep('op_salt_echo', 1, 1);
      advanceOpStep('op_rem_signal_ledger', 1, 1);
    } else {
      unlockLog('patio_convoy_ping');
    }
    advanceOpStep('op_last_convoy', 1, 1);
    advanceOpStep('op_dir_lockdown', 1, 1);
    if (payload.propKind === 'abandoned_wreck') {
      advanceOpStep('op_unsigned_fire', 1, 1);
    }
  }

  if (payload.type === 'relicRecovered' && payload.relicId) {
    addRelic(payload.relicId);
    updateEpisode({ discoveryUnlocked: true });
    if (payload.relicId === 'black_box') unlockLog('patio_dredger_box');
    else if (payload.relicId === 'military_log') unlockLog('patio_manifest');
    else if (payload.relicId === 'industrial_blueprint') unlockLog('foundry_armor_order');
    else if (payload.relicId === 'experimental_core') unlockLog('salt_quarantine_seal');
    else if (payload.relicId === 'unknown_tech') unlockLog('salt_carrier_wave');
  }

  if (payload.type === 'sectorEventResolved') {
    sectorEventsResolved += 1;
    changed = true;
    unlockLog('patio_convoy_ping');
    maybeQueueDilemma('dilemma_first_event');
    advanceOpStep('op_last_convoy', 0, 1);
    advanceOpStep('op_dir_lockdown', 0, 1);
    advanceOpStep('op_salt_echo', 2, 1);
    updateEpisode({ discoveryUnlocked: true });
    if (payload.sectorEventKind === 'convoy' && payload.sectorEventOutcome === 'intercepted') {
      addFlag('convoy_disrupted');
    }
  }

  if (payload.type === 'biomeChanged' && payload.biomeId) {
    if (payload.biomeId === 'patio_ocre') {
      unlockLog('patio_manifest');
    } else if (payload.biomeId === 'fundicion_ceniza') {
      unlockLog('foundry_ignition');
      advanceOpStep('op_unsigned_fire', 0, 1);
      advanceOpStep('op_sal_bypass_rig', 0, 1);
      updateEpisode({ discoveryUnlocked: true });
    } else if (payload.biomeId === 'salar_industrial') {
      unlockLog('salt_carrier_wave');
      advanceOpStep('op_salt_echo', 0, 1);
      updateEpisode({ discoveryUnlocked: true });
    }
  }

  if (payload.type === 'bossPhase' && payload.bossKind && payload.count === 1) {
    if (payload.bossKind === 'slag_sovereign') {
      unlockLog('foundry_armor_order');
      advanceOpStep('op_unsigned_fire', 2, 1);
    } else if (payload.bossKind === 'voltaic_guardian') {
      unlockLog('salt_quarantine_seal');
      advanceOpStep('op_salt_echo', 2, 1);
    }
  }

  if (payload.type === 'bossDefeated' && payload.bossKind) {
    if (payload.bossKind === 'dredger_mk3') {
      unlockLog('patio_dredger_box');
      addFlag('dredger_cleared');
      maybeQueueDilemma('dilemma_dredger_box');
    } else if (payload.bossKind === 'slag_sovereign') {
      unlockLog('foundry_sovereign_tape');
      addFlag('sovereign_fallen');
      advanceOpStep('op_unsigned_fire', 2, 1);
      maybeQueueDilemma('dilemma_sovereign_ledger');
    } else if (payload.bossKind === 'voltaic_guardian') {
      unlockLog('salt_master_archive');
      advanceOpStep('op_salt_echo', 2, 1);
      maybeQueueDilemma('dilemma_salt_truth');
      if (ctx.expeditionMode === 'campaign' && finaleStage === 'CAMPAIGN_RUNNING') {
        finaleStage = 'K9_DEFEATED';
        changed = true;
      }
      // Do NOT set warden_opened, line_sealed, or unlock chapter_6 here; wait for explicit finale state machine.
    }
  }

  if (payload.type === 'campaignVictory') {
    unlockChapter('chapter_6');
    unlockLog('salt_master_archive');
    finaleStage = 'CAMPAIGN_COMPLETED';
    changed = true;
    if (prev.finalGateChoice === 'open') {
      addFlag('warden_opened');
    } else if (prev.finalGateChoice === 'seal') {
      addFlag('line_sealed');
    }
    const nextQuestion = getActiveOpenQuestionId({ ...prev, unlockedChapters: chapters });
    updateEpisode({
      discoveryUnlocked: true,
      revelationUnlocked: true,
      anticipationPending: true,
      openQuestionId: nextQuestion,
      lastOutcome: 'victory',
      episodeNumber: getEpisodeNumberForChapters(chapters),
    });
    if (!lastRunAnticipationReady) {
      lastRunAnticipationReady = true;
      changed = true;
    }
  }

  const computedQuestion = getActiveOpenQuestionId({ ...prev, unlockedChapters: chapters });
  if (payload.type !== 'gameOver' && payload.type !== 'campaignVictory' && episode.openQuestionId !== computedQuestion) {
    updateEpisode({ openQuestionId: computedQuestion });
  }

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
    episode,
    lastRunAnticipationReady,
    valveStatus,
    chapter2Resolved,
    transponderFragments,
    evacuationProgress,
    dischargeInterruptsSeen,
    finaleStage,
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
  reason?: 'not-found' | 'already-completed' | 'locked';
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
  if (!isFactionOperationUnlocked(def.id, state)) {
    return { ok: false, progress, reason: 'locked' };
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

export interface CanonChoiceResult {
  ok: boolean;
  progress: FractureStoredProgress;
  reason?: 'already-resolved' | 'confession-required' | 'invalid-stage';
}

/**
 * Pure atomic resolver for Chapter 2 ("La ruta — El precio").
 * - 'dismantle': saves time/personal memories with Ilan, leaves Sora's mother's pump exposed.
 * - 'detour': preserves valve/pump, costs Ilan personal memories (`ilanMemoryLevel: 'faded'`),
 *   NEVER degrades technical instructions or survival/evacuation numbers.
 */
export function resolveValveChoice(
  progress: FractureStoredProgress,
  choice: 'dismantle' | 'detour',
): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.chapter2Resolved && state.valveStatus !== 'pending') {
    return { ok: false, progress, reason: 'already-resolved' };
  }
  const nextChapters = addUnique(addUnique(state.unlockedChapters, 'chapter_2'), 'chapter_3');
  const nextState: NarrativeState = {
    ...state,
    unlockedChapters: nextChapters,
    valveStatus: choice === 'dismantle' ? 'dismantled' : 'intact',
    detourTaken: choice === 'detour',
    ilanMemoryLevel: choice === 'detour' ? 'faded' : 'full',
    chapter2Resolved: true,
    episode: {
      ...state.episode,
      discoveryUnlocked: true,
      episodeNumber: getEpisodeNumberForChapters(nextChapters),
      openQuestionId: getActiveOpenQuestionId({
        ...state,
        chapter2Resolved: true,
        unlockedChapters: nextChapters,
      }),
    },
  };
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: nextState,
    },
  };
}

/** Marks a canon archive scene as viewed without altering economy or simulation stats. */
export function markCanonSceneSeen(
  progress: FractureStoredProgress,
  scene: 'chapter_4' | 'chapter_5' | 'common_epilogue',
): FractureStoredProgress {
  const state = getNarrativeState(progress);
  let nextChapters = state.unlockedChapters;
  const patch: Partial<NarrativeState> = {};
  if (scene === 'chapter_4') {
    nextChapters = addUnique(nextChapters, 'chapter_4');
    patch.chapter4Seen = true;
    patch.truthRevealedToSora = true;
  } else if (scene === 'chapter_5') {
    nextChapters = addUnique(nextChapters, 'chapter_5');
    patch.chapter5Seen = true;
  } else {
    nextChapters = addUnique(nextChapters, 'chapter_6');
    patch.commonEpilogueSeen = true;
  }
  const nextState: NarrativeState = {
    ...state,
    ...patch,
    unlockedChapters: nextChapters,
    episode: {
      ...state.episode,
      episodeNumber: getEpisodeNumberForChapters(nextChapters),
      revelationUnlocked: scene === 'chapter_4' || scene === 'chapter_5' || state.episode.revelationUnlocked,
      openQuestionId: getActiveOpenQuestionId({
        ...state,
        ...patch,
        unlockedChapters: nextChapters,
      }),
    },
  };
  return {
    ...progress,
    narrative: nextState,
  };
}

/**
 * Finale state machine step 1: K9_DEFEATED -> FINAL_CONVERSATION.
 * Unlocks access to Ch. 4 closure log & Ch. 5 full message without emitting campaignVictory.
 */
export function beginFinalConversation(progress: FractureStoredProgress): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.finaleStage !== 'K9_DEFEATED' && state.finaleStage !== 'FINAL_CONVERSATION') {
    return { ok: false, progress, reason: 'invalid-stage' };
  }
  const nextChapters = addUnique(addUnique(state.unlockedChapters, 'chapter_4'), 'chapter_5');
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: {
        ...state,
        unlockedChapters: nextChapters,
        finaleStage: 'FINAL_CONVERSATION',
        episode: {
          ...state.episode,
          episodeNumber: getEpisodeNumberForChapters(nextChapters),
        },
      },
    },
  };
}

/**
 * Finale state machine step 2: FINAL_CONVERSATION -> CONFESS_OR_REMAIN_SILENT.
 */
export function advanceToConfessionChoice(progress: FractureStoredProgress): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.finaleStage !== 'FINAL_CONVERSATION' && state.finaleStage !== 'CONFESS_OR_REMAIN_SILENT') {
    return { ok: false, progress, reason: 'invalid-stage' };
  }
  const nextChapters = addUnique(
    addUnique(addUnique(state.unlockedChapters, 'chapter_4'), 'chapter_5'),
    'chapter_6',
  );
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: {
        ...state,
        unlockedChapters: nextChapters,
        chapter4Seen: true,
        truthRevealedToSora: true,
        chapter5Seen: true,
        finaleStage: 'CONFESS_OR_REMAIN_SILENT',
        episode: {
          ...state.episode,
          episodeNumber: getEpisodeNumberForChapters(nextChapters),
          revelationUnlocked: true,
        },
      },
    },
  };
}

/**
 * Pure relational confession choice in Chapter 6.
 * STRICT CANON RULE: ZERO simulation, time, resource, scrap, reputation, or evacuation penalty.
 */
export function resolveConfessionChoice(
  progress: FractureStoredProgress,
  confessed: boolean,
): CanonChoiceResult {
  const state = getNarrativeState(progress);
  const nextChapters = addUnique(state.unlockedChapters, 'chapter_6');
  const nextStage: CampaignFinaleStage =
    state.finaleStage === 'CONFESS_OR_REMAIN_SILENT'
      ? 'OPEN_OR_SEAL'
      : state.finaleStage;
  const nextState: NarrativeState = {
    ...state,
    confessedToIlan: confessed,
    unlockedChapters: nextChapters,
    finaleStage: nextStage,
    episode: {
      ...state.episode,
      episodeNumber: getEpisodeNumberForChapters(nextChapters),
    },
  };
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: nextState,
    },
  };
}

/**
 * Pure physical gate action in Chapter 6 (requires relational confession choice first).
 * Only two physical actions exist: 'open' or 'seal' (NO third ending).
 */
export function resolveFinalGateChoice(
  progress: FractureStoredProgress,
  choice: FinalGateChoice,
): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.confessedToIlan === null) {
    return { ok: false, progress, reason: 'confession-required' };
  }
  const nextFlags =
    choice === 'open'
      ? addUnique(
          state.worldFlags.filter((f) => f !== 'line_sealed'),
          'warden_opened',
        )
      : addUnique(
          state.worldFlags.filter((f) => f !== 'warden_opened'),
          'line_sealed',
        );
  const nextChapters = addUnique(state.unlockedChapters, 'chapter_6');
  const nextState: NarrativeState = {
    ...state,
    finalGateChoice: choice,
    worldFlags: nextFlags,
    unlockedChapters: nextChapters,
    finaleStage: state.finaleStage === 'OPEN_OR_SEAL' || state.finaleStage === 'ENDING_SCENE' ? 'ENDING_SCENE' : state.finaleStage,
    episode: {
      ...state.episode,
      episodeNumber: getEpisodeNumberForChapters(nextChapters),
      revelationUnlocked: true,
      anticipationPending: false,
      openQuestionId: 'q_after_the_turn',
    },
    lastRunAnticipationReady: false,
  };
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: nextState,
    },
  };
}

/**
 * Finale state machine step 5: ENDING_SCENE -> EPILOGUE.
 */
export function advanceToEpilogue(progress: FractureStoredProgress): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.finaleStage !== 'ENDING_SCENE' || state.finalGateChoice === null) {
    return { ok: false, progress, reason: 'invalid-stage' };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: {
        ...state,
        finaleStage: 'EPILOGUE',
      },
    },
  };
}

/**
 * Finale state machine step 6: EPILOGUE -> CAMPAIGN_COMPLETED.
 * Marks common epilogue seen and closes chapter 6. Idempotent (never double-completes).
 */
export function completeCampaignFinaleState(progress: FractureStoredProgress): CanonChoiceResult {
  const state = getNarrativeState(progress);
  if (state.finaleStage === 'CAMPAIGN_COMPLETED') {
    return { ok: false, progress, reason: 'already-resolved' };
  }
  if (state.finaleStage !== 'EPILOGUE' || state.finalGateChoice === null || state.confessedToIlan === null) {
    return { ok: false, progress, reason: 'invalid-stage' };
  }
  const nextChapters = addUnique(state.unlockedChapters, 'chapter_6');
  return {
    ok: true,
    progress: {
      ...progress,
      narrative: {
        ...state,
        unlockedChapters: nextChapters,
        commonEpilogueSeen: true,
        finaleStage: 'CAMPAIGN_COMPLETED',
        episode: {
          ...state.episode,
          episodeNumber: getEpisodeNumberForChapters(nextChapters),
          revelationUnlocked: true,
          anticipationPending: true,
          lastOutcome: 'victory',
          openQuestionId: 'q_after_the_turn',
        },
        lastRunAnticipationReady: true,
      },
    },
  };
}

export function markIntrigueShown(progress: FractureStoredProgress): FractureStoredProgress {
  const state = getNarrativeState(progress);
  if (state.episode.intrigueShown && !state.lastRunAnticipationReady) return progress;
  return {
    ...progress,
    narrative: {
      ...state,
      lastRunAnticipationReady: false,
      episode: {
        ...state.episode,
        intrigueShown: true,
        anticipationPending: false,
      },
    },
  };
}

export function dismissAnticipation(progress: FractureStoredProgress): FractureStoredProgress {
  const state = getNarrativeState(progress);
  if (!state.episode.anticipationPending && !state.lastRunAnticipationReady) return progress;
  return {
    ...progress,
    narrative: {
      ...state,
      lastRunAnticipationReady: false,
      episode: {
        ...state.episode,
        anticipationPending: false,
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
    const endingKey = getEndingKey(narrative.finalGateChoice, narrative.confessedToIlan);
    return {
      id: endingKey ? `ending_${endingKey}` : 'ending_awaiting_turn',
      speaker: 'vela',
      channel: 'ending',
      titleKey: 'ending.title',
      bodyKey: endingKey ? `endings.${endingKey}.summary` : 'ending.awaitingTurn',
      durationMs: 8500,
      priority: 3,
    };
  }
  if (payload.type === 'gameOver') {
    const qId = getActiveOpenQuestionId(narrative);
    return {
      id: `episode_anticipation_${qId}_${narrative.episode.episodeNumber}`,
      speaker: 'sora',
      channel: 'episode',
      titleKey: 'episode.anticipationTitle',
      bodyKey: `episode.openQuestions.${qId}.anticipationLine`,
      durationMs: 6200,
      priority: 2,
    };
  }
  if (payload.type === 'fragmentRecovered' && payload.fragmentId) {
    const delayed = narrative.detourTaken;
    const count = narrative.transponderFragments.length;
    return {
      id: `frag_${payload.fragmentId}_${delayed ? 'd' : 'f'}`,
      speaker: 'ilan',
      channel: 'canon_scene',
      titleKey: 'transponder.radioTitle',
      bodyKey:
        delayed && count >= 3
          ? `transponder.fragments.${payload.fragmentId}.delayedLine`
          : `transponder.fragments.${payload.fragmentId}.line`,
      durationMs: 6200,
      priority: 3,
    };
  }
  if (payload.type === 'valveDismantled') {
    return {
      id: 'valve_dismantled_world',
      speaker: 'sora',
      faction: narrative.valveFactionId,
      channel: 'canon_scene',
      titleKey: 'scenes.ch2.valveDismantledTitle',
      bodyKey: 'scenes.ch2.valveDismantledRadio',
      durationMs: 5600,
      priority: 3,
    };
  }
  if (payload.type === 'dischargeCyclePhase' && payload.dischargePhase === 'interrupted') {
    return {
      id: 'discharge_interrupted_salar',
      speaker: 'ilan',
      channel: 'canon_scene',
      titleKey: 'discharge.interruptedTitle',
      bodyKey: narrative.detourTaken ? 'discharge.interruptedDelayedLine' : 'discharge.interruptedLine',
      durationMs: 4200,
      priority: 1,
    };
  }
  if (payload.type === 'relicRecovered' && payload.relicId) {
    const speaker: NarrativeSpeakerId =
      payload.relicId === 'unknown_tech' || payload.relicId === 'experimental_core'
        ? 'k9'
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
    const marenStanding = getFactionStanding(narrative.factionReputation.iron_nomads);
    const speaker: NarrativeSpeakerId =
      payload.biomeId === 'fundicion_ceniza'
        ? narrative.valveStatus === 'dismantled'
          ? 'sora'
          : narrative.worldFlags.includes('foundry_sabotaged')
            ? 'brask'
            : 'sora'
        : narrative.worldFlags.includes('salt_beacon_decoded')
          ? 'k9'
          : marenStanding === 'allied'
            ? 'maren'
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
    const nomadStanding = getFactionStanding(narrative.factionReputation.iron_nomads);
    const dirStanding = getFactionStanding(narrative.factionReputation.directorate);
    const speaker: NarrativeSpeakerId =
      nomadStanding === 'allied' || narrative.worldFlags.includes('trusted_contact')
        ? 'maren'
        : dirStanding === 'hostile'
          ? 'directorate'
          : getDominantFaction(narrative);
    return {
      id: `event_${payload.sectorEventKind ?? 'convoy'}_${payload.sectorEventOutcome ?? 'cleared'}`,
      speaker,
      faction: getDominantFaction(narrative),
      channel: 'event',
      titleKey: 'event.radioTitle',
      bodyKey:
        payload.sectorEventOutcome === 'intercepted' && nomadStanding === 'allied'
          ? 'event.convoyInterceptedAllied'
          : payload.sectorEventOutcome === 'intercepted'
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
