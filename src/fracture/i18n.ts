import type { BiomeId } from './biomes';
import type {
  BossKind,
  ChassisId,
  CosmeticCategory,
  CosmeticId,
  FractureHudSnapshot,
  RouteChoiceOption,
  SectorModuleId,
  WeaponId,
} from './types';

export type FractureLocale = 'gl' | 'en';

export const DEFAULT_LOCALE: FractureLocale = 'gl';

export const SUPPORTED_LOCALES: readonly FractureLocale[] = ['gl', 'en'] as const;

let activeLocale: FractureLocale = DEFAULT_LOCALE;

export function sanitizeLocale(raw: unknown): FractureLocale {
  return raw === 'en' ? 'en' : 'gl';
}

export function getCurrentLocale(): FractureLocale {
  return activeLocale;
}

export function setCurrentLocale(locale: FractureLocale): void {
  activeLocale = sanitizeLocale(locale);
}

export function getIntlLocale(locale: FractureLocale = activeLocale): string {
  return locale === 'en' ? 'en-US' : 'gl-ES';
}

export function formatText(
  template: string,
  params: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : `{${key}}`,
  );
}

export interface LocalizedChassisText {
  name: string;
  role: string;
  description: string;
}

export interface LocalizedWeaponText {
  name: string;
  shortName: string;
  role: string;
  description: string;
}

export interface LocalizedBiomeText {
  name: string;
  shortName: string;
  subtitle: string;
  atmosphereLabel: string;
}

export interface LocalizedModuleText {
  name: string;
  effect: string;
}

export interface LocalizedMutatorText {
  name: string;
  description: string;
}

export interface LocalizedAchievementText {
  title: string;
  description: string;
}

export interface LocalizedContractText {
  owner: string;
  version?: string;
  exports?: string[];
  plannedApis: string[];
  impact: string;
  note: string;
}

export interface LocalizedEceText {
  title: string;
  classification: string;
  status: string;
  evidence: string;
  proposal: string;
}

export interface FractureMessages {
  meta: {
    description: string;
    languageLabel: string;
    languageDesc: string;
    glName: string;
    enName: string;
    glShort: string;
    enShort: string;
  };
  nav: {
    ariaLabel: string;
    play: string;
    garage: string;
    contracts: string;
    contractsMobile: string;
    guide: string;
    pause: string;
    resume: string;
    chooseRoute: string;
    exitReplay: string;
    startExpedition: string;
  };
  common: {
    audio: string;
    muted: string;
    muteAudio: string;
    unmuteAudio: string;
    garage: string;
    retry: string;
    exit: string;
    skip: string;
    active: string;
    enabled: string;
    disabled: string;
    seed: string;
    sector: string;
    wave: string;
    score: string;
    bestScore: string;
    scrap: string;
    kills: string;
    chains: string;
    time: string;
    copyCode: string;
    shareSeed: string;
    tutorial: string;
    endless: string;
    ghost: string;
    replay: string;
  };
  errorBoundary: {
    title: string;
    fallback: string;
    reload: string;
    retry: string;
  };
  touch: {
    ariaGroup: string;
    moveAria: string;
    aimAria: string;
    drive: string;
    turbo: string;
    drift: string;
    turret: string;
  };
  hud: {
    integrity: string;
    hpShort: string;
    turbo: string;
    tutorial: string;
    endlessShort: string;
    sectorOf: string;
    hostiles: string;
    scrap: string;
    score: string;
    touch: string;
    touchShow: string;
    touchHide: string;
    pbr: string;
    pbrEnable: string;
    pbrDisable: string;
    bossPhaseOf: string;
    bossNodes: string;
    trainingDone: string;
    stepOf: string;
    startCampaign: string;
    driftBonus: string;
    driftAngle: string;
    turboActive: string;
    normalTraction: string;
    controlsHint: string;
    waveShort: string;
  };
  title: {
    tagline: string;
    chassis: string;
    weapon: string;
    seed: string;
    startCampaign: string;
    seedBestMeta: string;
    hintMove: string;
    hintDrift: string;
    hintTurbo: string;
    hintFire: string;
  };
  pause: {
    heading: string;
    meta: string;
    metaMobile: string;
    resume: string;
    restartSector: string;
    backToGarage: string;
    toggleAria: string;
  };
  choice: {
    heading: string;
    cleared: string;
    riskLabel: string;
    moduleLabel: string;
    bossAlert: string;
    selectRoute: string;
    rewardSummary: string;
  };
  victory: {
    heading: string;
    subtitle: string;
    continueEndless: string;
  };
  gameOver: {
    heading: string;
  };
  replay: {
    saveAndVerify: string;
    saveCompactBtn: string;
    verifiedOk: string;
    divergenceAt: string;
    portableCodeLabel: string;
    savedCompactNotice: string;
    savedNotice: string;
    codeLabel: string;
    copiedToClipboard: string;
    manualFieldReady: string;
    seedLinkCopied: string;
    seedLinkReady: string;
    seedLinkCopyFail: string;
    codeCopyFail: string;
    saveVerifyFail: string;
    saveStorageFail: string;
    saveOkMobile: string;
    importedVerified: string;
    importedDivergence: string;
    importedMobile: string;
    importedUnverified: string;
    incompatiblePlay: string;
    incompatibleExport: string;
    replayLabelWeb: string;
    errEmpty: string;
    errTooLarge: string;
    errLegacyVersion: string;
    errBadFormat: string;
    errBadChecksum: string;
    errDecodeFail: string;
    errSchemaFail: string;
  };
  garage: {
    heading: string;
    subtitle: string;
    bestScore: string;
    bestWave: string;
    totalScrap: string;
    mobileStats: string;
    chassisHeading: string;
    selected: string;
    available: string;
    statSpeed: string;
    statDrift: string;
    statArmor: string;
    statTurbo: string;
    statVelShort: string;
    statDriftShort: string;
    weaponHeading: string;
    activeFem: string;
    damage: string;
    cadence: string;
    cadenceShort: string;
    radius: string;
    pierce: string;
    mutatorsHeading: string;
    multiplier: string;
    activeMasc: string;
    advantage: string;
    ptsSuffix: string;
    seedHeading: string;
    seedHeadingShort: string;
    random: string;
    randomShort: string;
    link: string;
    seedHint: string;
    repeatTutorial: string;
    quickTutorial: string;
    startCampaign: string;
    modeHeading: string;
    modeCampaign: string;
    modeEndless: string;
    modeTimeTrial: string;
    modeDriftChallenge: string;
    modeSlalom: string;
    launchSelectedMode: string;
    achievementsHeading: string;
    unlockedCount: string;
    completed: string;
    pending: string;
    replaysHeading: string;
    replaysSavedCount: string;
    noReplaysWeb: string;
    noReplaysMobile: string;
    legacyIncompatible: string;
    verifiedTag: string;
    divergenceTag: string;
    play: string;
    view: string;
    ghostActive: string;
    enableGhost: string;
    deleteReplayAria: string;
    lastExportedLabel: string;
    importHeading: string;
    importDesc: string;
    importPlaceholder: string;
    importPlaceholderMobile: string;
    validateAndImport: string;
    importBtn: string;
    controlsHeading: string;
    optionsHeading: string;
    controlsSubtitle: string;
    touchTitle: string;
    touchDesc: string;
    touchAuto: string;
    touchAlways: string;
    touchOff: string;
    mutedAudio: string;
    reducedMotionTitle: string;
    reducedMotionDesc: string;
    steerSensitivityTitle: string;
    steerSensitivityDesc: string;
    countersteerAssistTitle: string;
    countersteerAssistDesc: string;
    legacyTag: string;
  };
  contracts: {
    heading: string;
    subtitle: string;
    inNpm: string;
    activeWeb: string;
    planned: string;
    blocked404: string;
    filterAll: string;
    filterActive: string;
    filterPlanned: string;
    filterBlocked: string;
    searchPlaceholder: string;
    colPackage: string;
    colVersion: string;
    colStatus: string;
    colPhase: string;
    formerly: string;
    noMatches: string;
    previousName: string;
    consumer: string;
    verifiedExports: string;
    depsLabel: string;
    noDeps: string;
    noPeers: string;
    apisNow: string;
    apisPlanned: string;
    testsImpact: string;
    recipesHeading: string;
    colRecipe: string;
    colCategory: string;
    colHash: string;
    colValidation: string;
    valid: string;
    warnings: string;
    eceHeading: string;
    colId: string;
    colCapability: string;
    colEvidenceProposal: string;
    mobileHeading: string;
    mobileMeta: string;
    mobileStatusActive: string;
    mobileItems: Array<{ id: string; title: string; detail: string }>;
  };
  guide: {
    heading: string;
    subtitle: string;
    controlsHeading: string;
    controls: Array<{ keys: string; desc: string }>;
    enemiesHeading: string;
    enemies: Array<{ name: string; signal: string; desc: string }>;
    campaignHeading: string;
    campaignBullets: string[];
    extraHeading: string;
    extraBullets: string[];
    mobileSections: Array<{ title: string; items: string[] }>;
  };
  sim: {
    initialSector: string;
    training: string;
    tutorialNotice1: string;
    tutorialNotice2: string;
    tutorialNotice3: string;
    tutorialNotice4: string;
    tutorialNoticeDone: string;
    step1Done: string;
    turboCharged: string;
    chainActivated: string;
    trainingDone: string;
    endlessUnlocked: string;
    blocked: string;
    stunned: string;
    graze: string;
    nearMiss: string;
    driftClean: string;
    driftPerfect: string;
    flowChain: string;
    maneuverHandbrake: string;
    maneuverPowerSlide: string;
    maneuverJTurn: string;
    maneuverCountersteer: string;
    maneuverSlalom: string;
    maneuverDriftCancel: string;
    chainDetonation: string;
    barrelRam: string;
    barrelArc: string;
    barrelChain: string;
    sectorClearedChoose: string;
    bossIncoming: string;
    bossAlertNotice: string;
    bossGeneric: string;
    nodeDestroyed: string;
    bossPhase2Notice: string;
    bossPhase2Float: string;
    bossPhase3Float: string;
    bossPhase3Notice: string;
    bossDefeatedFloat: string;
    bossDefeatedNotice: string;
    integrityPickup: string;
    turboPickup: string;
    sectorNotice: string;
    sectorHealFloat: string;
    ghostLabel: string;
    tutorialSteps: Array<{ title: string; instruction: string }>;
  };
  riskTiers: Record<RouteChoiceOption['riskTier'], string>;
  hpLabels: Record<FractureHudSnapshot['hpLabel'], string>;
  bossPhases: Record<BossKind, [string, string, string]>;
  bossNames: Record<BossKind, string>;
  chassis: Record<ChassisId, LocalizedChassisText>;
  weapons: Record<WeaponId, LocalizedWeaponText>;
  biomes: Record<BiomeId, LocalizedBiomeText>;
  modules: Record<SectorModuleId, LocalizedModuleText>;
  mutators: Record<string, LocalizedMutatorText>;
  achievements: Record<string, LocalizedAchievementText>;
  riskRoutes: Array<{ name: string; desc: string }>;
  safeRoutes: Array<{ name: string; desc: string }>;
  contractTexts: Record<string, LocalizedContractText>;
  eceTexts: Record<string, LocalizedEceText>;
  cosmetics: {
    heading: string;
    subtitle: string;
    scrapBalance: string;
    categories: Record<CosmeticCategory, string>;
    buy: string;
    equip: string;
    equipped: string;
    owned: string;
    freeLabel: string;
    priceScrap: string;
    needScrap: string;
    saveFailed: string;
    items: Record<CosmeticId, { name: string; note: string }>;
  };
  weather: {
    warningNotice: string;
    warningTag: string;
    activeTag: string;
    clearingTag: string;
    sandstorm: { name: string; hint: string };
    crosswind: { name: string; hint: string };
    rain: { name: string; hint: string };
  };
  synergies: {
    badgeLabel: string;
    completesPrefix: string;
    activeHeading: string;
    unlockedNotice: string;
    voltaic_drift: { name: string; effect: string };
    overcharged_ram: { name: string; effect: string };
    scrap_storm: { name: string; effect: string };
    storm_magnet: { name: string; effect: string };
  };
  narrative: {
    archiveHeading: string;
    archiveSubtitle: string;
    tabs: {
      story: string;
      chapters: string;
      operations: string;
      factions: string;
      logs: string;
      relics: string;
      consequences: string;
      dilemma: string;
    };
    protagonistName: string;
    protagonistRole: string;
    protagonistMotivation: string;
    mysteryLabel: string;
    mysteryQuestion: string;
    regionalMysteryLabel: string;
    progressChapters: string;
    progressLogs: string;
    chapterUnlocked: string;
    chapterLocked: string;
    logLocked: string;
    logGroupFaction: string;
    standings: {
      hostile: string;
      cautious: string;
      neutral: string;
      allied: string;
    };
    reputationLabel: string;
    philosophyLabel: string;
    interestLabel: string;
    tensionLabel: string;
    lastDecisionLabel: string;
    noDecisionYet: string;
    noPendingDilemma: string;
    dilemmaPromptLabel: string;
    dilemmaResolvedNote: string;
    dilemmaSaveFailed: string;
    radioDismiss: string;
    radioTag: string;
    replayMutedNote: string;
    epilogueHeading: string;
    chapters: Record<
      'chapter_1' | 'chapter_2' | 'chapter_3' | 'chapter_4' | 'chapter_5' | 'chapter_6',
      { title: string; summary: string; unlockHint: string }
    >;
    factions: Record<
      'directorate' | 'iron_nomads' | 'salvagers_union' | 'remnants',
      { name: string; philosophy: string; interest: string; tension: string }
    >;
    regionalMysteries: Record<'patio_ocre' | 'fundicion_ceniza' | 'salar_industrial', string>;
    logs: Record<
      | 'patio_manifest'
      | 'patio_convoy_ping'
      | 'patio_dredger_box'
      | 'foundry_ignition'
      | 'foundry_armor_order'
      | 'foundry_sovereign_tape'
      | 'salt_carrier_wave'
      | 'salt_quarantine_seal'
      | 'salt_master_archive'
      | 'fac_directorate_memo'
      | 'fac_nomads_chart'
      | 'fac_salvagers_spec'
      | 'fac_remnants_oath',
      { title: string; body: string }
    >;
    dilemmas: Record<
      'dilemma_first_event' | 'dilemma_dredger_box' | 'dilemma_sovereign_ledger' | 'dilemma_salt_truth',
      {
        title: string;
        prompt: string;
        options: [{ label: string; consequence: string }, { label: string; consequence: string }];
      }
    >;
    bosses: Record<
      'dredger_mk3' | 'slag_sovereign' | 'voltaic_guardian',
      { speaker: string; preTitle: string; preLine: string; postTitle: string; postLine: string }
    >;
    biomes: {
      fundicion_ceniza: { radioTitle: string; radioLine: string };
      salar_industrial: { radioTitle: string; radioLine: string };
    };
    event: {
      radioTitle: string;
      convoyIntercepted: string;
      convoyInterceptedAllied: string;
      ambushCleared: string;
      signalLost: string;
    };
    ending: {
      title: string;
      awaitingTurn: string;
      directorate: string;
      iron_nomads: string;
      salvagers_union: string;
      remnants: string;
    };
    cast: Record<'vela' | 'sora' | 'brask' | 'maren' | 'kael' | 'ilan' | 'k9' | 'custodian', { name: string; role: string }>;
    opLabels: {
      heading: string;
      active: string;
      completed: string;
      select: string;
      deselect: string;
      lockedPlaying: string;
      reward: string;
      noneActive: string;
    };
    operations: Record<
      | 'op_last_convoy'
      | 'op_unsigned_fire'
      | 'op_salt_echo'
      | 'op_dir_lockdown'
      | 'op_nom_convoy_corridor'
      | 'op_sal_bypass_rig'
      | 'op_rem_signal_ledger',
      { title: string; summary: string; steps: string[] }
    >;
    relicLabels: {
      radioTitle: string;
      recovered: string;
      locked: string;
      claim: string;
      claimed: string;
      saveFailed: string;
      propsCount: string;
    };
    relics: Record<
      'black_box' | 'military_log' | 'industrial_blueprint' | 'experimental_core' | 'unknown_tech',
      { name: string; lore: string; radioLine: string }
    >;
    flagLabels: {
      heading: string;
      noneActive: string;
      activeTag: string;
      inactiveTag: string;
    };
    worldFlags: Record<
      | 'convoy_disrupted'
      | 'foundry_sabotaged'
      | 'salt_beacon_decoded'
      | 'dredger_cleared'
      | 'sovereign_fallen'
      | 'warden_opened'
      | 'line_sealed'
      | 'trusted_contact',
      { title: string; desc: string }
    >;
    props: Record<
      'abandoned_wreck' | 'signal_relay' | 'warning_beacon' | 'black_box_cache' | 'valve_pump',
      { label: string; scanLine: string; destroyLine: string }
    >;
    episode: {
      heading: string;
      intrigueTitle: string;
      anticipationTitle: string;
      openQuestionLabel: string;
      openArchiveAction: string;
      pendingDecisionHint: string;
      beats: Record<'intrigue' | 'discovery' | 'revelation' | 'anticipation', string>;
      outcomeVictory: string;
      outcomeDefeat: string;
      openQuestions: Record<
        | 'q_who_is_calling'
        | 'q_valve_price'
        | 'q_foundry_supplies'
        | 'q_who_closed_gate'
        | 'q_full_signal'
        | 'q_after_the_turn',
        { title: string; intrigueLine: string; anticipationLine: string }
      >;
    };
    evacuation: {
      heading: string;
      levels: Record<'minimal' | 'partial' | 'broad', string>;
      valveLabel: string;
      valveStates: Record<'pending' | 'intact' | 'dismantled', string>;
      pumpLabel: string;
      pumpStates: {
        pendingIntact: string;
        pendingDismantled: string;
        openIntact: string;
        openDismantled: string;
        sealIntact: string;
        sealDismantled: string;
      };
      routeSupportLabel: string;
      routeSupport: Record<'full' | 'limited' | 'none', string>;
      convoyLabel: string;
      convoyStates: Record<'allied' | 'neutral' | 'hostile', string>;
      neverAllSavedNote: string;
    };
    scenes: {
      heading: string;
      lockedHint: string;
      markRead: string;
      seenTag: string;
      ch1: {
        title: string;
        fragmentLine: string;
        soraPrompt: string;
        velaLie: string;
        note: string;
      };
      ch2: {
        title: string;
        marenOffer: string;
        soraContext: string;
        dismantleCostNote: string;
        detourCostNote: string;
        holdToDismantle: string;
        holdingLabel: string;
        holdHint: string;
        detourBtn: string;
        resolvedDismantled: string;
        resolvedDetour: string;
        valveDismantledTitle: string;
        valveDismantledRadio: string;
      };
      ch3: {
        title: string;
        summary: string;
        kaelNote: string;
      };
      ch4: {
        title: string;
        logLine: string;
        soraLieFound: string;
        soraIfIntact: string;
        soraIfDismantled: string;
      };
      ch5: {
        title: string;
        fullMessage: string;
        ilanReason: string;
        memoryFull: string;
        memoryFaded: string;
        techCompleteNote: string;
      };
      ch6: {
        title: string;
        rulesHeading: string;
        ruleDischarge: string;
        ruleManualCut: string;
        ruleValve: string;
        ruleOpenVsSeal: string;
        step1Label: string;
        zeroPenaltyNote: string;
        confessBtn: string;
        silentBtn: string;
        confessedState: string;
        silentState: string;
        step2Label: string;
        step2Locked: string;
        openGateBtn: string;
        sealLineBtn: string;
      };
    };
    endings: Record<
      'open_confess' | 'open_silent' | 'seal_confess' | 'seal_silent',
      { title: string; line: string; summary: string; pumpNoteIntact: string; pumpNoteDismantled: string }
    >;
    commonEpilogue: {
      title: string;
      setting: string;
      confessedLine: string;
      silentLine: string;
      markSeen: string;
    };
    transponder: {
      label: string;
      radioTitle: string;
      signalTag: string;
      delayedTag: string;
      fragmentsTag: string;
      holdValveHint: string;
      holdValveBtn: string;
      holdingValveBtn: string;
      valveRemovedTag: string;
      valveIntactTag: string;
      previewLines: string[];
      fragments: Record<
        'frag_static_echo' | 'frag_squad_callsign' | 'frag_foundry_stamp' | 'frag_full_warning',
        { label: string; line: string; delayedLine: string }
      >;
    };
    discharge: {
      heading: string;
      warning: string;
      surge: string;
      interrupted: string;
      interruptedTitle: string;
      interruptedLine: string;
      interruptedDelayedLine: string;
    };
    k9Terminal: {
      heading: string;
      unitLine: string;
      uptimeLabel: string;
      uptimeVal: string;
      filtersLabel: string;
      filtersVal: string;
      priorCloseLabel: string;
      priorCloseVal: string;
      currentSealLabel: string;
      currentSealVal: string;
      statusLabel: string;
      statusOpen: string;
      statusSealed: string;
    };
    factionOpsHeading: string;
    endingsCanvas: {
      openCaptionIntact: string;
      openCaptionDismantled: string;
      sealCaptionIntact: string;
      sealCaptionDismantled: string;
      epilogueCaption: string;
      signalLostLabel: string;
      pipePressureLabel: string;
      radioRepairLabel: string;
    };
    finale: {
      stageLabels: {
        K9_DEFEATED: string;
        FINAL_CONVERSATION: string;
        CONFESS_OR_REMAIN_SILENT: string;
        OPEN_OR_SEAL: string;
        ENDING_SCENE: string;
        EPILOGUE: string;
      };
      k9DefeatedTitle: string;
      k9DefeatedBody: string;
      k9DefeatedCta: string;
      finalConvTitle: string;
      finalConvBody: string;
      finalConvCta: string;
      confessTitle: string;
      confessBody: string;
      confessCta: string;
      silentCta: string;
      confessZeroPenaltyNote: string;
      gateTitle: string;
      gateBody: string;
      gateNoThirdWayNote: string;
      openCta: string;
      sealCta: string;
      endingTitle: string;
      endingContinueCta: string;
      endingOutcomeLabels: {
        open_confess: string;
        open_silent: string;
        seal_confess: string;
        seal_silent: string;
      };
      evacuationSummaryLabel: string;
      pumpSummaryLabel: string;
      pumpIntactLabel: string;
      pumpDismantledLabel: string;
      epilogueTitle: string;
      epilogueConfessText: string;
      epilogueSilentText: string;
      epilogueCompleteCta: string;
      commonEpilogueNote: string;
      valveSourcePendingNote: string;
    };
  };
}

export const MESSAGES: Record<FractureLocale, FractureMessages> = {
  gl: {
    meta: {
      description: 'Condución cenital con derrape táctico e combate twin-stick en arena industrial.',
      languageLabel: 'Idioma',
      languageDesc: 'Cambia o idioma da interface e das mensaxes de combate en tempo real.',
      glName: 'Galego',
      enName: 'English',
      glShort: 'GL',
      enShort: 'EN',
    },
    nav: {
      ariaLabel: 'Navegación principal',
      play: 'Xogar',
      garage: 'Garaxe',
      contracts: 'Contratos',
      contractsMobile: 'Core',
      guide: 'Guía',
      pause: 'Pausar',
      resume: 'Reanudar',
      chooseRoute: 'Elixe ruta',
      exitReplay: 'Saír do replay',
      startExpedition: 'Iniciar expedición',
    },
    common: {
      audio: 'Audio',
      muted: 'Silenciado',
      muteAudio: 'Silenciar audio',
      unmuteAudio: 'Activar audio',
      garage: 'Garaxe',
      retry: 'Reintentar',
      exit: 'Saír',
      skip: 'Omitir',
      active: 'Activo',
      enabled: 'Activado',
      disabled: 'Desactivado',
      seed: 'Semente',
      sector: 'Sector',
      wave: 'Vaga',
      score: 'Puntos',
      bestScore: 'Mellor marca',
      scrap: 'Chatarra',
      kills: 'Baixas',
      chains: 'Cadeas',
      time: 'Tempo',
      copyCode: 'Copiar código',
      shareSeed: 'Compartir semente',
      tutorial: 'Titorial',
      endless: 'Infinito',
      ghost: 'Pantasma',
      replay: 'Replay',
    },
    errorBoundary: {
      title: 'Erro ao cargar a sesión',
      fallback: 'Produciuse un fallo inesperado na interface.',
      reload: 'Recargar aplicación',
      retry: 'Reintentar',
    },
    touch: {
      ariaGroup: 'Controis táctiles twin-stick',
      moveAria: 'Control de dirección e aceleración',
      aimAria: 'Control de apuntado e disparo',
      drive: 'Conducir',
      turbo: 'Turbo',
      drift: 'Derrape',
      turret: 'Torreta',
    },
    hud: {
      integrity: 'Integridade',
      hpShort: 'HP',
      turbo: 'Turbo',
      tutorial: 'Titorial',
      endlessShort: 'Infinito · S{sector}',
      sectorOf: 'Sector {sector}/{total}',
      hostiles: 'Hostís',
      scrap: 'Chatarra',
      score: 'Puntos',
      touch: 'Táctil',
      touchShow: 'Mostrar controis táctiles',
      touchHide: 'Ocultar controis táctiles',
      pbr: 'PBR',
      pbrEnable: 'Activar iluminación PBR WebGL2',
      pbrDisable: 'Desactivar iluminación PBR WebGL2',
      bossPhaseOf: 'Fase {phase}/3 · {label}',
      bossNodes: ' · {count} nodos',
      trainingDone: 'Adestramento completado',
      stepOf: 'Paso {index}/{total}',
      startCampaign: 'Iniciar campaña',
      driftBonus: 'Derrape {deg}° · +20% dano',
      driftAngle: 'Derrape {deg}°',
      turboActive: 'Turbo activo',
      normalTraction: 'Tracción normal',
      controlsHint: 'WASD · Espazo derrape · Shift turbo · P pausa',
      waveShort: 'Vaga {wave}',
    },
    title: {
      tagline: 'Condución cenital con derrape táctico e combate twin-stick en arena industrial.',
      chassis: 'Chasis',
      weapon: 'Arma',
      seed: 'Semente',
      startCampaign: 'Iniciar campaña',
      seedBestMeta: 'Semente {seed} · Mellor marca {best}',
      hintMove: 'WASD ou frechas',
      hintDrift: 'Espazo derrape',
      hintTurbo: 'Shift turbo',
      hintFire: 'Rato + clic disparar',
    },
    pause: {
      heading: 'Pausa',
      meta: 'Sector {sector} · {enemies} hostís · {time}',
      metaMobile: 'Sector {sector} · Vaga {wave}',
      resume: 'Reanudar',
      restartSector: 'Reiniciar sector',
      backToGarage: 'Volver ao garaxe',
      toggleAria: 'Alternar pausa',
    },
    choice: {
      heading: 'Sector {sector}: elixe ruta',
      cleared: 'Sector {sector} despexado',
      riskLabel: 'Risco {tier}',
      moduleLabel: 'Módulo',
      bossAlert: 'Xefe do sector · {name}',
      selectRoute: 'Elixir ruta',
      rewardSummary: '+{scrap} chatarra · +{healPct}% casco · {barrels} barrís',
    },
    victory: {
      heading: 'Sector asegurado',
      subtitle: '{biome} despexado. Garda o replay verificado ou segue en modo infinito.',
      continueEndless: 'Continuar en modo infinito',
    },
    gameOver: {
      heading: 'Integridade esgotada',
    },
    replay: {
      saveAndVerify: 'Gardar e verificar replay',
      saveCompactBtn: 'Gardar FR11',
      verifiedOk: 'Replay verificado · 0 diverxencias',
      divergenceAt: 'Diverxencia no tick {tick}',
      portableCodeLabel: 'Código portable de replay',
      savedCompactNotice: 'Replay gardado (modo compacto) e código FR11 xerado.',
      savedNotice: 'Replay gardado e código FR11 xerado.',
      codeLabel: 'Código de replay',
      copiedToClipboard: '{label} copiado ao portapapeis.',
      manualFieldReady: '{label} listo no campo de selección manual.',
      seedLinkCopied: 'Ligazón de semente {seed} copiada.',
      seedLinkReady: 'Ligazón lista: {url}',
      seedLinkCopyFail: 'Non se puido copiar a ligazón.',
      codeCopyFail: 'Non se puido copiar o código.',
      saveVerifyFail: 'Non se puido verificar o replay determinista desta partida.',
      saveStorageFail: 'Erro ao gardar o replay no almacenamento local.',
      saveOkMobile: 'Replay FR11 verificado e gardado.',
      importedVerified: 'Replay importado e verificado (0 diverxencias) · Semente {seed} · Pantasma activada.',
      importedDivergence: 'Replay importado con aviso de diverxencia no tick {tick}.',
      importedMobile: 'Replay {seed} importado ({status}).',
      importedUnverified: 'sen verificar',
      incompatiblePlay: 'Replay v{version} incompatible coa física e condución v11.',
      incompatibleExport: 'Replay v{version} incompatible coa exportación FR11.',
      replayLabelWeb: 'Semente {seed} · {score} pts · Hash {hash}',
      errEmpty: 'Introduce un código de replay válido.',
      errTooLarge: 'O código supera o tamaño máximo permitido.',
      errLegacyVersion: 'Este código pertence á versión {version} e non é compatible coa física e condución v11.',
      errBadFormat: 'Formato non válido. O código debe ser FR11-<datos>-<checksum>.',
      errBadChecksum: 'Código alterado ou corrupto: o checksum non coincide.',
      errDecodeFail: 'Non se puido decodificar a carga útil do replay.',
      errSchemaFail: 'O replay non cumpre o esquema de validación v11.',
    },
    garage: {
      heading: 'Garaxe e preparación',
      subtitle: 'Configura chasis, arma de torreta, mutadores e semente antes de entrar no sector.',
      bestScore: 'Mellor marca',
      bestWave: 'Mellor vaga',
      totalScrap: 'Chatarra total',
      mobileStats: 'Mellor marca {best} · Mellor vaga {wave} · Chatarra {scrap}',
      chassisHeading: 'Chasis',
      selected: 'Seleccionado',
      available: 'Dispoñible',
      statSpeed: 'Velocidade',
      statDrift: 'Derrape',
      statArmor: 'Blindaxe',
      statTurbo: 'Recarga turbo',
      statVelShort: 'Vel',
      statDriftShort: 'Der',
      weaponHeading: 'Arma de torreta',
      activeFem: 'Activa',
      damage: 'Dano',
      cadence: 'Cadencia',
      cadenceShort: 'Cad',
      radius: 'Raio',
      pierce: 'Perfora',
      mutatorsHeading: 'Mutadores de expedición',
      multiplier: 'Multiplicador x{value}',
      activeMasc: 'Activo',
      advantage: 'Vantaxe',
      ptsSuffix: '+{pct}% pts',
      seedHeading: 'Semente determinista do sector',
      seedHeadingShort: 'Semente do sector',
      random: 'Aleatoria',
      randomShort: 'Azar',
      link: 'Ligazón',
      seedHint: 'A mesma semente xera os mesmos búnkeres, fendas, barrís e orde de aparición.',
      repeatTutorial: 'Repetir titorial',
      quickTutorial: 'Titorial rápido',
      startCampaign: 'Iniciar campaña',
      modeHeading: 'Modo de expedición',
      modeCampaign: 'Campaña',
      modeEndless: 'Sen fin',
      modeTimeTrial: 'Time Trial',
      modeDriftChallenge: 'Drift',
      modeSlalom: 'Slalom',
      launchSelectedMode: 'Despregar modo',
      achievementsHeading: 'Fitos de piloto',
      unlockedCount: '{unlocked}/{total} desbloqueados',
      completed: 'Completado',
      pending: 'Pendente',
      replaysHeading: 'Replays gardados e pantasma',
      replaysSavedCount: '{count}/5 gardados',
      noReplaysWeb: 'Aínda non hai replays gardados. Ao rematar unha expedición, preme "Gardar e verificar replay" para validar o seu determinismo e competir contra a túa pantasma.',
      noReplaysMobile: 'Aínda non hai replays gardados. Remata unha expedición ou importa un código FR11-.',
      legacyIncompatible: 'Legado v{version} · Incompatible',
      verifiedTag: 'v11 · 0 diverxencias',
      divergenceTag: 'v11 · Div. tick {tick}',
      play: 'Reproducir',
      view: 'Ver',
      ghostActive: 'Pantasma activa',
      enableGhost: 'Activar pantasma',
      deleteReplayAria: 'Eliminar replay',
      lastExportedLabel: 'Último código portable exportado (selección manual dispoñible)',
      importHeading: 'Importar código de replay (FR11-...)',
      importDesc: 'Valida o formato v11, o checksum e volve simular a partida antes de gardala e activar a súa pantasma.',
      importPlaceholder: 'Pega aquí un código FR11-...',
      importPlaceholderMobile: 'Pega código FR11-...',
      validateAndImport: 'Validar e importar',
      importBtn: 'Importar',
      controlsHeading: 'Controis, idioma e accesibilidade',
      optionsHeading: 'Opcións',
      controlsSubtitle: 'Preferencias gardadas localmente para idioma, controis táctiles e baixa estimulación.',
      touchTitle: 'Controis táctiles en pantalla',
      touchDesc: 'Automático actívaos en pantallas táctiles ou xanelas estreitas (< 900 px).',
      touchAuto: 'Automático',
      touchAlways: 'Sempre',
      touchOff: 'Ocultar',
      mutedAudio: 'Audio silenciado',
      reducedMotionTitle: 'Movemento reducido',
      reducedMotionDesc: 'Atenúa sacudidas de cámara, escintileos, transicións de interface, zoom reactivo e ondas do shader.',
      steerSensitivityTitle: 'Sensibilidade de xiro táctil',
      steerSensitivityDesc: 'Axusta a resposta do stick antes de rexistrar o input determinista.',
      countersteerAssistTitle: 'Asistencia de contradirección',
      countersteerAssistDesc: 'Axuda suave en táctil cando o derrape supera o ángulo óptimo (antes do replay).',
      legacyTag: 'Legado v{version}',
    },
    contracts: {
      heading: 'Contratos reais de @arcadekernel/*',
      subtitle: 'Estado verificado contra registry.npmjs.org para os 9 paquetes antes chamados @tiny-aster/*.',
      inNpm: 'En npm',
      activeWeb: 'Activos web',
      planned: 'Planificados',
      blocked404: 'Bloqueados (404)',
      filterAll: 'Todos ({count})',
      filterActive: 'Activos ({count})',
      filterPlanned: 'Planificados ({count})',
      filterBlocked: 'Bloqueados ({count})',
      searchPlaceholder: 'Buscar paquete ou API...',
      colPackage: 'Paquete actual',
      colVersion: 'Versión npm',
      colStatus: 'Estado',
      colPhase: 'Fase',
      formerly: 'antes {name}',
      noMatches: 'Non hai contratos que coincidan coa busca.',
      previousName: 'Nome previo: {name}',
      consumer: 'Consumidor',
      verifiedExports: 'Exports verificados',
      depsLabel: 'Dependencias / Peer dependencies',
      noDeps: 'sen deps',
      noPeers: 'sen peers',
      apisNow: 'APIs consumidas agora mesmo',
      apisPlanned: 'APIs previstas (seguintes fases)',
      testsImpact: 'Probas requiridas / Impacto',
      recipesHeading: 'Receitas activas de @arcadekernel/arcade-sound-kit',
      colRecipe: 'Receita',
      colCategory: 'Categoría',
      colHash: 'Hash',
      colValidation: 'Validación',
      valid: 'Válida',
      warnings: 'Con advertencias',
      eceHeading: 'Evolución de capacidades do motor (ECE-001 a ECE-006)',
      colId: 'ID',
      colCapability: 'Capacidade e paquete',
      colEvidenceProposal: 'Evidencia e proposta',
      mobileHeading: 'Estado do núcleo móbil',
      mobileMeta: 'Replays almacenados: {count} · Motor: Hermes / Skia / Expo SDK',
      mobileStatusActive: 'Activo',
      mobileItems: [
        {
          id: 'CORE-60HZ',
          title: 'Simulación fixa 60 Hz',
          detail: 'FractureSimulation e FractureLoopCoordinator corren sen DOM nin React no bucle crítico.',
        },
        {
          id: 'REPLAY-FR11',
          title: 'Replays deterministas v11',
          detail: 'Codificación Base64URL pura (encoding.ts) e entradas cuantizadas (inputFusion.ts).',
        },
        {
          id: 'RENDER-SKIA',
          title: 'Renderizado GPU Skia',
          detail: 'Cámara adaptativa (cameraMath.ts) e xeometría de cintas (trailParity.ts) compartidas.',
        },
        {
          id: 'STORAGE-ASYNC',
          title: 'Persistencia tipada',
          detail: 'AsyncStorage sobre AsyncKeyValueStorage con erros tipados e saneado de esquema.',
        },
        {
          id: 'AUDIO-WAV',
          title: 'Audio pre-renderizado',
          detail: '{count} pistas WAV xeradas desde FRACTURE_RECIPES (sen wavefile en Hermes).',
        },
      ],
    },
    guide: {
      heading: 'Guía de expedición',
      subtitle: 'Controis de condución e torreta, sinais previas de inimigos e estrutura de campaña.',
      controlsHeading: 'Controis',
      controls: [
        { keys: 'W / S ou Frechas arriba/abaixo', desc: 'Acelerar, frear e retroceder (marcha atrás máis lenta)' },
        { keys: 'A / D ou Frechas esq./der.', desc: 'Xirar o chasis segundo a velocidade actual' },
        { keys: 'Espazo', desc: 'Derrape controlado: libera agarre traseiro e recarga turbo' },
        { keys: 'Shift', desc: 'Activar turbo: aumenta velocidade e permite embestir inimigos' },
        { keys: 'Rato + clic esquerdo', desc: 'Apuntar e disparar a torreta independentemente do chasis' },
        { keys: 'Táctil (stick esq. / der.)', desc: 'Stick esquerdo conduce; stick dereito apunta e dispara automaticamente' },
        { keys: 'Botóns táctiles', desc: 'Derrape e Turbo con seguimento multitouch independente' },
        { keys: 'P ou Escape', desc: 'Pausar ou reanudar (pausa automática ao perder o foco)' },
        { keys: 'M', desc: 'Silenciar ou activar o audio procedural' },
      ],
      enemiesHeading: 'Inimigos e sinais previas',
      enemies: [
        {
          name: 'Dron enxame',
          signal: 'Silueta triangular rápida',
          desc: 'Flanquea en grupo para castigar quedar quieto. Ideal varrelo co Canón rotativo, Escopeta ou en derrape.',
        },
        {
          name: 'Torreta de pivote',
          signal: 'Liña láser punteada ámbar',
          desc: 'Predí a túa traxectoria antes de disparar unha refaga de tres tiros. Usa os búnkeres ou rompe a súa liña coa Lanza de arco.',
        },
        {
          name: 'Embestidor hidráulico',
          signal: 'Carril de frechas no chan',
          desc: 'Frea brevemente antes de cargar en liña recta. Esquívao derrapando para expoñer o seu flanco.',
        },
        {
          name: 'Artilleiro de escoria',
          signal: 'Anel expansivo na terra',
          desc: 'Dispara morteiros lentos que obrigan a cambiar de trazada e despexar o punto marcado antes do impacto.',
        },
        {
          name: 'Minador de escoria',
          signal: 'Chasis hexagonal · anel punteado',
          desc: 'Deposita minas de proximidade armadas que detonan ao achegarte ou ao seren alcanzadas por lume e cadeas de barrís.',
        },
        {
          name: 'Escudo de choque',
          signal: 'Arco frontal metálico groso',
          desc: 'Desvía disparos frontais estándar. Flanquea cara ao seu núcleo traseiro ou atravesa a defensa con Lanza de arco, explosións ou Bobina Tesla.',
        },
      ],
      campaignHeading: 'Campaña, biomas e xefes',
      campaignBullets: [
        'Campaña de 6 sectores + modo infinito: Sectores 1–2 en Patio Ocre, 3–4 en Fundición Cinza e 5–6 en Salar Industrial. Ao vencer o sector 6 péchase a campaña con pantalla de vitoria e acceso opcional ao modo infinito.',
        'Tres xefes de sector: Núcleo Dragador Mk-III (S3), Soberano de Escoria Mk-V (S6, dobre láser e 3 nodos débiles destrutibles) e Gardiá Voltaica K-9 (S9+ en infinito, embestidas rápidas e zonas electrificadas).',
        'Cinco armas de torreta: Canón rotativo, Lanza de arco perforante, Morteiro de fragmentación, Escopeta de escoria e Bobina Tesla (arco en cadea que ignora escudos frontais).',
        'Os barrís reactivos marcados con triángulo ámbar detonan en cadea ao seren alcanzados por disparos ou explosións próximas.',
      ],
      extraHeading: 'Titorial, replays e accesibilidade',
      extraBullets: [
        'Desde a pantalla inicial ou Garaxe podes lanzar o Titorial rápido (4 pasos) para practicar condución, derrape, disparo e cadeas de barrís, con opción de omitir en calquera momento.',
        'Cada replay verificado pode exportarse como código portable FR11-... con checksum e validación estrita, ou compartir a semente mediante ?seed=.',
        'A cámara aplica zoom adaptativo e o minimapa recolócase automaticamente en pantallas estreitas para non estorbar aos controis táctiles.',
        'O axuste de Movemento reducido (respectando tamén a preferencia do sistema) atenúa sacudidas, escintileos, transicións e ondas nos charcos.',
      ],
      mobileSections: [
        {
          title: 'Condución twin-stick',
          items: [
            'Stick esquerdo: acelera, frea e xira o chasis con física arcade.',
            'Stick dereito: apunta a torreta de forma independente e auto-dispara ao superar o limiar.',
            'Derrape: reduce agarre lateral, carga turbo e dispara o bonus de rozamento próximo.',
            'Turbo: impulso de velocidade e impacto de embestida contra drons.',
          ],
        },
        {
          title: 'Bucle de expedición',
          items: [
            'Limpa cada sector aproveitando barrís explosivos e reaccións en cadea.',
            'Ao completar un sector elixe unha das rutas tácticas con módulos e risco.',
            'Os xefes aparecen con fases, láseres telegrafiados e nodos débiles destrutibles.',
          ],
        },
        {
          title: 'Paridade e replays FR11',
          items: [
            'Toda partida usa paso fixo de 60 Hz e entradas cuantizadas compatibles coa versión Web.',
            'Comparte códigos FR11-... desde o Garaxe para verificar 0 diverxencias entre móbil e escritorio.',
            'O botón Atrás de Android pausa ou reanuda a partida; saír a segundo plano pausa automaticamente.',
          ],
        },
      ],
    },
    sim: {
      initialSector: 'Sector inicial',
      training: 'Adestramento',
      tutorialNotice1: 'Titorial 1/4 · Conduce pola arena',
      tutorialNotice2: 'Titorial 2/4 · Mantén Espazo ao xirar para derrapar',
      tutorialNotice3: 'Titorial 3/4 · Dispara a un barril laranxa',
      tutorialNotice4: 'Titorial 4/4 · Esquiva a liña láser ámbar',
      tutorialNoticeDone: 'Titorial completado · Listo para a campaña',
      step1Done: 'Paso 1 completado',
      turboCharged: 'Turbo recargado',
      chainActivated: 'Cadea activada',
      trainingDone: 'Adestramento completado',
      endlessUnlocked: 'Modo infinito desbloqueado · Elixe ruta cara ao sector 7',
      blocked: 'Bloqueado',
      stunned: 'ATURDIDO',
      graze: 'ROCE',
      nearMiss: 'POR POUCO',
      driftClean: 'SAÍDA LIMPA',
      driftPerfect: 'SAÍDA PERFECTA',
      flowChain: 'FLUXO x{count}',
      maneuverHandbrake: 'Xiro freo',
      maneuverPowerSlide: 'Derrape forte',
      maneuverJTurn: 'Xiro en J',
      maneuverCountersteer: 'Contradirección',
      maneuverSlalom: 'Slalom',
      maneuverDriftCancel: 'Corte limpo',
      chainDetonation: 'Detonación en cadea x{count}',
      barrelRam: 'Embestida',
      barrelArc: 'Arco',
      barrelChain: 'Cadea',
      sectorClearedChoose: 'Sector {sector} despexado · Elixe ruta',
      bossIncoming: 'Xefe: {name} · +{heal} casco',
      bossAlertNotice: 'Alerta: {name} no sector',
      bossGeneric: 'Xefe de sector',
      nodeDestroyed: 'Nodo destruído · Blindaxe reducida',
      bossPhase2Notice: '{name} · Fase 2',
      bossPhase2Float: 'Fase 2 · {label}',
      bossPhase3Float: 'Fase 3 · Núcleo exposto (+35% dano)',
      bossPhase3Notice: '{name} · Sobrecarga crítica',
      bossDefeatedFloat: '{name} desmantelado · +{bonus}',
      bossDefeatedNotice: 'Xefe neutralizado · Sector despexado',
      integrityPickup: '+{value} integridade',
      turboPickup: '+{value} turbo',
      sectorNotice: '{biome} · Sector {sector}',
      sectorHealFloat: '{biome} · S{sector} · +{heal} casco',
      ghostLabel: 'PANTASMA',
      tutorialSteps: [
        {
          title: 'Condución e xiro',
          instruction: 'Avanza e xira pola arena con WASD, frechas ou joystick esquerdo.',
        },
        {
          title: 'Derrape e recarga de turbo',
          instruction: 'Mantén Espazo (ou botón Derrape) mentres xiras para cargar o turbo.',
        },
        {
          title: 'Detonación en cadea',
          instruction: 'Apunta e dispara a un barril laranxa para activar unha reacción en cadea.',
        },
        {
          title: 'Esquiva un ataque telegrafiado',
          instruction: 'Evita a liña ou carril ámbar do hostil e mantén o casco intacto.',
        },
      ],
    },
    riskTiers: {
      Moderado: 'Moderado',
      Alto: 'Alto',
      Crítico: 'Crítico',
    },
    hpLabels: {
      Óptimo: 'Óptimo',
      Estable: 'Estable',
      Daño: 'Dano',
      Crítico: 'Crítico',
    },
    bossNames: {
      dredger_mk3: 'Núcleo Dragador Mk-III',
      slag_sovereign: 'Soberano de Escoria Mk-V',
      voltaic_guardian: 'Gardiá Voltaica K-9',
    },
    bossPhases: {
      dredger_mk3: ['Barrido láser', 'Bombardeo perimetral', 'Sobrecarga crítica'],
      slag_sovereign: ['Dobre barrido e nodos', 'Bombardeo perimetral', 'Sobrecarga crítica'],
      voltaic_guardian: ['Embestida eléctrica', 'Descargas en cadea', 'Sobrecarga crítica'],
    },
    chassis: {
      interceptor: {
        name: 'Interceptor K-4',
        role: 'Velocidade e derrape áxil',
        description: 'Chasis lixeiro pensado para cruzar liñas de lume derrapando sen perder inercia.',
      },
      siege: {
        name: 'Asedio B-9',
        role: 'Blindaxe pesada e embestida',
        description: 'Plataforma acoirazada con dobre marxe de integridade e pulo demoledor contra enxames.',
      },
      harpoon: {
        name: 'Arpoeiro V-2',
        role: 'Equilibrio e turbo por derrape',
        description: 'Recupera turbo rápido ao encadear curvas abertas e castiga os flancos inimigos.',
      },
    },
    weapons: {
      cannon: {
        name: 'Canón rotativo de chatarra',
        shortName: 'Canón rotativo',
        role: 'Cadencia alta contra enxames',
        description: 'Refaga continua de dispersión moderada para varrer drons e activar barrís próximos.',
      },
      rail: {
        name: 'Lanza de arco',
        shortName: 'Lanza de arco',
        role: 'Perforante contra armadura',
        description: 'Descarga eléctrica veloz que atravesa múltiples obxectivos e rompe torretas en liña.',
      },
      mortar: {
        name: 'Morteiro de fragmentación',
        shortName: 'Morteiro',
        role: 'Control de zona e cadeas',
        description: 'Proxectil pesado de impacto explosivo que desata reaccións en cadea entre barrís.',
      },
      scatter: {
        name: 'Escopeta de escoria',
        shortName: 'Escopeta',
        role: 'Abanico pesado a curta distancia',
        description: 'Dispara 5 postas incandescentes en cono pechado con alto pulo e castigo letal en derrape próximo.',
      },
      tesla: {
        name: 'Bobina Tesla',
        shortName: 'Tesla',
        role: 'Arco eléctrico en cadea',
        description: 'Lanza un arco instantáneo que salta entre ata 3 hostís ou barrís próximos e ignora blindaxes frontais.',
      },
    },
    biomes: {
      patio_ocre: {
        name: 'Patio Ocre',
        shortName: 'Patio Ocre',
        subtitle: 'Formigón solarizado e brétema dourada',
        atmosphereLabel: 'Brétema dourada',
      },
      fundicion_ceniza: {
        name: 'Fundición Cinza',
        shortName: 'Fundición',
        subtitle: 'Basalto escuro e escoria incandescente',
        atmosphereLabel: 'Vapor térmico',
      },
      salar_industrial: {
        name: 'Salar Industrial',
        shortName: 'Salar',
        subtitle: 'Costra mineral fría e salmoira especular',
        atmosphereLabel: 'Vento mineral',
      },
    },
    modules: {
      overdrive_turbo: { name: 'Turbo sobrecargado', effect: '+12% potencia e +40% recarga de turbo' },
      pierce_rounds: { name: 'Munición perforante', effect: '+1 perforación por disparo' },
      reactive_armor: { name: 'Blindaxe reactiva', effect: '-20% dano recibido' },
      blast_expander: { name: 'Carga expansiva', effect: '+28% raio en morteiro e barrís' },
      scrap_magnet: { name: 'Imán industrial', effect: '+60% alcance magnético e +50% chatarra' },
      rapid_loader: { name: 'Cargador rápido', effect: '+22% cadencia de disparo' },
      drifter_core: { name: 'Núcleo de derrape', effect: '+28% turbo e +15% pulo derrapando | -12% agarre base' },
      ramrunner_rig: { name: 'Ariete de impacto', effect: '+45% dano de arremetida e +35% barricadas | -12% cadencia' },
      stormrunner_coil: { name: 'Bobina de treboada', effect: 'Explosións e cadeas crean zona eléctrica | -10% casco máx.' },
      mobile_gunner: { name: 'Artilleiro móbil', effect: '+25% cadencia en movemento | -15% dano parado' },
    },
    mutators: {
      fracture_hyper_drift: {
        name: 'Derrape magnético',
        description: '+25% recarga de turbo ao manter o chasis en derrape controlado.',
      },
      fracture_plasma_pierce: {
        name: 'Núcleos de arco',
        description: '+1 perforación inicial en todas as armas de torreta.',
      },
      fracture_overclock_enemies: {
        name: 'Hostís en sobrecarga',
        description: 'Inimigos +18% velocidade e saúde. Bonificación: +30% puntuación.',
      },
      fracture_fragile_hull: {
        name: 'Chasis alixeirado',
        description: '-20% integridade máxima, +15% velocidade punta. Bonificación: +25% puntuación.',
      },
    },
    achievements: {
      first_run: {
        title: 'Primeira expedición',
        description: 'Completa unha expedición en calquera semente.',
      },
      chain_master: {
        title: 'Detonador en cadea',
        description: 'Encadea 3 ou máis barrís reactivos nunha soa expedición.',
      },
      boss_slayer: {
        title: 'Verdugo do Dragador',
        description: 'Desmantela ao xefe Núcleo Dragador Mk-III (sector 3).',
      },
      campaign_clear: {
        title: 'Campaña pechada',
        description: 'Derrota ao Soberano de Escoria Mk-V no sector 6.',
      },
      all_biomes: {
        title: 'Cartógrafo industrial',
        description: 'Percorre Patio Ocre, Fundición Cinza e Salar Industrial.',
      },
      arsenal_master: {
        title: 'Arsenais avanzados',
        description: 'Combate con Escopeta de escoria e Bobina Tesla.',
      },
      apex_hunter: {
        title: 'Cazador dos tres núcleos',
        description: 'Derrota a Mk-III, Soberano Mk-V e Gardiá Voltaica K-9.',
      },
      verified_pilot: {
        title: 'Piloto determinista',
        description: 'Verifica un replay con 0 diverxencias ou importa un compartido.',
      },
    },
    riskRoutes: [
      { name: 'Atallo minado', desc: 'Maior presión de inimigos a cambio de chatarra extra e máis barrís reactivos.' },
      { name: 'Batería de fundición', desc: 'Corredor industrial denso con vagas reforzadas e botín elevado.' },
      { name: 'Fosa de escoria', desc: 'Risco elevado con detonacións frecuentes e subministración táctica superior.' },
    ],
    safeRoutes: [
      { name: 'Viaduto de mantemento', desc: 'Ruta controlada con reparación de casco garantida e densidade moderada.' },
      { name: 'Corredor de drenaxe', desc: 'Desvío estable que prioriza recuperación estrutural e módulo de sector.' },
      { name: 'Plataforma de carga', desc: 'Avance equilibrado con barrís espazados e desgaste contido.' },
    ],
    contractTexts: {
      core: {
        owner: 'Simulación FRACTURE + Cliente',
        plannedApis: [
          'VehicleSteeringSystem (pendente ECE-003)',
          'CompactInputFrame multi-eixo (mitigado por bitmask, pendente ECE-002)',
          'GameDefinition / GameId (pendente ECE-001)',
        ],
        impact: 'Crítico — núcleo ECS, eventos, determinismo, replays verificados e contrato de simulación pura.',
        note: 'Publicado en npm@0.1.0. Usa World, EventBus, SeededRandom, createTrailComponent, replays deterministas, hashWorldSnapshot e DivergenceDetector en vivo.',
      },
      'gameplay-kit': {
        owner: 'Simulación FRACTURE + Capa Juice',
        plannedApis: ['CombatSystem', 'SpawnDirectorSystem', 'JuiceSpawner solarizado (ECE-005)'],
        impact: 'Alto — cambios en HitStopSystem, MutatorRegistry ou utilidades de combate afectan ao game feel e ao balance.',
        note: 'Publicado en npm@0.1.0. Hit-stop con propietario único, detonacións en cadea, rebote, imán, predición de tiro e MutatorRegistry integrados.',
      },
      'renderer-canvas': {
        owner: 'Presentación Web',
        plannedApis: ['CanvasRenderer', 'CanvasBoxDrawer', 'CanvasCircleDrawer', 'CanvasPolygonDrawer'],
        impact: 'Alto en web — a lexibilidade das estelas de derrape e turbo depende de drawTrailRibbon.',
        note: 'Publicado en npm@0.1.0. As estelas do vehículo e do turbo debúxanse mediante drawTrailRibbon e o rendemento mídese con FrameTimeMeter.',
      },
      'arcade-sound-kit': {
        owner: 'Audio FRACTURE',
        plannedApis: ['racingPack / racingExtraPack WAV pipeline offline'],
        impact: 'Baixo-medio — cambios no motor de receitas modifican hashes e saída acústica.',
        note: 'Publicado en npm@0.1.0. Todas as receitas de disparo, explosión, cadea, alarma, derrape e recollida valídanse e renderízanse en vivo con renderFinal().',
      },
      games: {
        owner: 'Monorepo ArcadeGames',
        version: 'Non publicado',
        exports: ['(non accesible en npm público)'],
        plannedApis: ['Patrón ADR-015 FractureGame headless e exportacións con prefixo Fracture*'],
        impact: 'Alto en integración monorepo — HTTP 404 en registry.npmjs.org ao verificar o scope @arcadekernel.',
        note: 'Único paquete dos 9 que devolve HTTP 404 en npmjs.org. Segue sendo interno do repositorio xavirodriguez/ArcadeGames.',
      },
      'renderer-skia': {
        owner: 'Presentación Móbil',
        plannedApis: ['SkiaRenderer', 'SkiaShapeDrawers', 'SkiaSpriteDrawer', 'SkiaTrailDrawer (ECE-004)'],
        impact: 'Alto en móbil — require peer @shopify/react-native-skia e paridade de estelas (ECE-004).',
        note: 'Publicado en npm@0.1.0. Non instalado neste contorno web para evitar dependencias nativas de Skia.',
      },
      network: {
        owner: 'Rede FRACTURE',
        plannedApis: ['InputRingBuffer', 'InputSerializer', 'PredictionBuffer', 'InterpolationSystem'],
        impact: 'Alto en cooperativo — xa declara @arcadekernel/core en dependencies (mellora fronte a @tiny-aster).',
        note: 'Publicado en npm@0.1.0. Reservado para a fase cooperativa tras resolver ECE-002 (input multi-eixo twin-stick).',
      },
      'network-colyseus': {
        owner: 'Rede FRACTURE + server/',
        plannedApis: ['ColyseusTransport', 'FractureRoom extends BaseRoom'],
        impact: 'Alto en cooperativo — require servidor Colyseus activo e peer @colyseus/sdk.',
        note: 'Publicado en npm@0.1.0. Sen servidor autoritativo multixogador nesta fase individual.',
      },
      'react-native': {
        owner: 'Host Móbil',
        plannedApis: ['useGameLoop', 'useWorld', 'useGame', 'ExpoAudioPlayer'],
        impact: 'Medio — enfocado no host Expo/RN e controis táctiles twin-stick.',
        note: 'Publicado en npm@0.1.0. Non aplicable directamente no cliente web Vite.',
      },
    },
    eceTexts: {
      'ECE-001': {
        title: 'Rexistro extensible de GameId',
        classification: 'API insuficiente',
        status: 'Detectado',
        evidence: 'GameId enumera 10 xogos fixos sen "fracture".',
        proposal: 'Engadir "fracture" ou permitir rexistro extensible retrocompatible en GameDefinitionRegistry.',
      },
      'ECE-002': {
        title: 'CompactInputFrame multi-eixo (twin-stick)',
        classification: 'API insuficiente',
        status: 'Mitigado parcialmente',
        evidence: 'CompactInputFrame.a admite só 2 eixos [number, number], insuficiente para conducir + apuntar.',
        proposal: 'FRACTURE codifica dirección/accións no bitmask b e apuntado en a=[aimX,aimY] para replays verificados; falta soporte analóxico nativo de 4 eixos.',
      },
      'ECE-003': {
        title: 'Física de derrape, marcha atrás e turbo en VehicleSteeringSystem',
        classification: 'API insuficiente',
        status: 'Mitigado parcialmente',
        evidence: 'VehicleSteeringSystem xira incluso parado, sen amortecer vLong nin expoñer slipAngle/isDrifting.',
        proposal: 'En FRACTURE impleméntase física arcade propia temporal (xiro por velocidade, marcha atrás lenta, derrape e turbo) ata evolucionar o sistema base.',
      },
      'ECE-004': {
        title: 'Paridade de estelas en Skia (SkiaTrailDrawer)',
        classification: 'Falta funcionalidade',
        status: 'Mitigado parcialmente',
        evidence: 'renderer-canvas exporta drawTrailRibbon; renderer-skia carece de drawer equivalente.',
        proposal: 'FRACTURE extrae xeometría pura de estelas en src/fracture/trailParity.ts (buildTrailRibbonGeometry) compatible con TrailComponent; pendente integrar SkiaTrailDrawer nativo en Expo/RN.',
      },
      'ECE-005': {
        title: 'Perfil visual extensible para VFX solarizado',
        classification: 'API insuficiente',
        status: 'Mitigado parcialmente',
        evidence: 'VFXVisualProfileId está limitado a "arcade-neon" | "sumi-e".',
        proposal: 'Úsase createVisualTheme() para tokens solarizados neste prototipo; pendente abrir o rexistro en JuiceSpawner.',
      },
      'ECE-006': {
        title: 'Adaptador de persistencia multiplataforma',
        classification: 'Falta funcionalidade',
        status: 'En análise',
        evidence: 'Non existe paquete @arcadekernel/persistence en npm nin no monorepo auditado.',
        proposal: 'Avaliar un StorageAdapter lixeiro versionado con esquema Zod sobre localStorage/AsyncStorage.',
      },
    },
    cosmetics: {
      heading: 'Personalización',
      subtitle: 'Acabados puramente visuais desbloqueables con chatarra acumulada.',
      scrapBalance: 'Chatarra dispoñible · {scrap}',
      categories: {
        livery: 'Libreas',
        trail: 'Estelas',
        reticle: 'Miras',
      },
      buy: 'Comprar',
      equip: 'Equipar',
      equipped: 'Equipado',
      owned: 'En propiedade',
      freeLabel: 'Base',
      priceScrap: '{price} chatarra',
      needScrap: 'Faltan {missing} chatarra',
      saveFailed: 'Non se puido gardar o cambio de cosmético.',
      items: {
        industrial: { name: 'Industrial base', note: 'Chasis claro estándar con acento laranxa' },
        amber_oxide: { name: 'Óxido ámbar', note: 'Cobertura fundida de cantera e bronce' },
        voltaic_frost: { name: 'Xeo voltaico', note: 'Esmalte frío de subestación con acento ciano' },
        charcoal_night: { name: 'Noite de carbón', note: 'Acero mate escuro con contraste carmesí' },
        tactical_rubber: { name: 'Goma táctica', note: 'Rodadas sobrias e chispa ámbar clásica' },
        solar_ember: { name: 'Brasa solar', note: 'Estela cálida de incandescencia continua' },
        cyan_arc: { name: 'Arco ciano', note: 'Trazos ionizados de derrape e turbo' },
        acid_emerald: { name: 'Esmeralda ácida', note: 'Rastro reactivo de alta visibilidade' },
        standard: { name: 'Mira estándar', note: 'Anel táctico laranxa equilibrado' },
        industrial_cross: { name: 'Cruz industrial', note: 'Retícula ámbar de eixos finos' },
        cyan_diamond: { name: 'Rombo ciano', note: 'Vértices eléctricos para tiro preciso' },
        mortar_ring: { name: 'Anel de morteiro', note: 'Corona segmentada de lectura ampla' },
      },
    },
    weather: {
      warningNotice: 'Alerta climática · {name}',
      warningTag: 'AVISO',
      activeTag: 'ACTIVO',
      clearingTag: 'AMAINANDO',
      sandstorm: { name: 'Tormenta de area', hint: '+12% arrastre suave' },
      crosswind: { name: 'Vento lateral', hint: 'Empuxe segundo masa' },
      rain: { name: 'Choiva', hint: 'Menor agarre en curva' },
    },
    synergies: {
      badgeLabel: 'Sinerxia',
      completesPrefix: 'Completa sinerxia · {name}',
      activeHeading: 'Sinerxias activas',
      unlockedNotice: 'Sinerxia activada · {name}',
      voltaic_drift: {
        name: 'Derrape voltaico',
        effect: 'Saída limpa de derrape deixa un pulso eléctrico detrás',
      },
      overcharged_ram: {
        name: 'Embestida sobrecargada',
        effect: 'Embestir con turbo emite onda expansiva curta',
      },
      scrap_storm: {
        name: 'Tormenta de chatarra',
        effect: 'Cada 3º tiro a alta velocidade gaña +1 perforación',
      },
      storm_magnet: {
        name: 'Imán de tormenta',
        effect: 'Zonas eléctricas atraen chatarra e ralentizan pequenos',
      },
    },
    narrative: {
      archiveHeading: 'Arquivo',
      archiveSubtitle: 'Rexistros da corentena, faccións do val e a última voz que Vela non soubo esquecer.',
      tabs: {
        story: 'Escenas',
        chapters: 'Capítulos',
        operations: 'Operacións',
        factions: 'Faccións',
        logs: 'Rexistros',
        relics: 'Reliquias',
        consequences: 'Consecuencias',
        dilemma: 'Dilema',
      },
      protagonistName: 'Vela',
      protagonistRole: 'Antigo escolta de convoi · recuperadora independente',
      protagonistMotivation:
        'Un fragmento de voz pola radio do Salar leva un ano chamando polo nome de Vela. Non volve só por chatarra.',
      mysteryLabel: 'Misterio central',
      mysteryQuestion:
        'Que pasou realmente cando pecharon a compuerta do Salar hai un ano e quen mantén acesa a liña?',
      regionalMysteryLabel: 'Enigma rexional',
      progressChapters: '{count}/{total} capítulos',
      progressLogs: '{count}/{total} rexistros',
      chapterUnlocked: 'Aberto',
      chapterLocked: 'Pechado',
      logLocked: 'Rexistro cifrado pendente de recuperación',
      logGroupFaction: 'Rexistros de facción',
      standings: {
        hostile: 'Hostil',
        cautious: 'Cautelosa',
        neutral: 'Neutral',
        allied: 'Aliada',
      },
      reputationLabel: 'Afinidade',
      philosophyLabel: 'Filosofía',
      interestLabel: 'Interese',
      tensionLabel: 'Custo moral',
      lastDecisionLabel: 'Última decisión',
      noDecisionYet: 'Sen contacto rexistrado',
      noPendingDilemma: 'Non hai dilemas pendentes. Completa un evento de sector ou vence a un xefe.',
      dilemmaPromptLabel: 'Decisión de facción pendente',
      dilemmaResolvedNote: 'Decisión rexistrada no arquivo',
      dilemmaSaveFailed: 'Non se puido gardar a decisión. Reintentao.',
      radioDismiss: 'Pechar',
      radioTag: 'Radio',
      replayMutedNote: 'Os replays non desbloquean historia nin reputación.',
      epilogueHeading: 'Estado do turno · {faction}',
      chapters: {
        chapter_1: {
          title: '1. A voz',
          summary: 'No Patio Ocre chega un fragmento cortado: «Vela… [ruído]… a porta.» Vela cálalle a Sora que era a voz de Ilan.',
          unlockHint: 'Remata ou cae nunha expedición no Patio Ocre',
        },
        chapter_2: {
          title: '2. A ruta — O prezo',
          summary: 'Maren ofrece un atallo rápido se Vela desmonta unha válvula secundaria que protexe a bomba de auga onde traballa a nai de Sora.',
          unlockHint: 'Resolve un evento de sector ou chega ao sector 2',
        },
        chapter_3: {
          title: '3. O forno',
          summary: 'A Fundición Cinza fabrica filtros e racións para manter vivo a Ilan. K-9 sostiño alí dentro. Kael sabiao.',
          unlockHint: 'Entra na Fundición Cinza ou decide a válvula no capítulo 2',
        },
        chapter_4: {
          title: '4. O rexistro',
          summary: 'K-9 mostra o rexistro do peche manual dun ano atrás. Vela non tiña a chave para selar a liña, só pechou a compuerta.',
          unlockHint: 'Visita o Salar Industrial ou reúne 4 rexistros',
        },
        chapter_5: {
          title: '5. A chave',
          summary: 'A transmisión completa chega sen ruído. Ilan ten medo e quere volver a casa, pero pide non abrir a porta.',
          unlockHint: 'Derrota a 2 xefes distintos ou resolve 3 dilemas',
        },
        chapter_6: {
          title: '6. O turno',
          summary: 'Coa chave de K-9, Vela decide primeiro se confesa a Ilan a verdade e despois se abre a porta ou sela a liña para sempre.',
          unlockHint: 'Derrota aos 3 xefes distintos ou completa a campaña',
        },
      },
      factions: {
        directorate: {
          name: 'The Directorate',
          philosophy: 'Orde e control',
          interest: 'Manter a corentena industrial e controlar os corredores do val.',
          tension: 'Pechou rutas enteiras sen explicar o risco real.',
        },
        iron_nomads: {
          name: 'Iron Nomads',
          philosophy: 'Liberdade e supervivencia',
          interest: 'Manter abertas as rutas comerciais, a auga e os pasos de evacuación.',
          tension: 'Para pasar rápido, ás veces desmontan proteccións secundarias.',
        },
        salvagers_union: {
          name: 'Salvagers Union',
          philosophy: 'Recuperación tecnolóxica',
          interest: 'Extraer filtros, núcleos e planos da rede industrial.',
          tension: 'Desmonta sistemas activos antes de entender que sostiñan.',
        },
        remnants: {
          name: 'The Remnants',
          philosophy: 'Preservación',
          interest: 'Custodiar os rexistros da evacuación e a memoria do que pasou.',
          tension: 'Garda silencios que chegan demasiado tarde para os vivos.',
        },
      },
      regionalMysteries: {
        patio_ocre: 'Por que alguén segue transmitindo desde dentro despois da evacuación oficial?',
        fundicion_ceniza: 'Quen segue encargando filtros e racións á Fundición Cinza e por que Kael o ocultou?',
        salar_industrial: 'Que garda K-9 tras a compuerta do Salar e por que sostén a liña en marcha?',
      },
      logs: {
        patio_manifest: {
          title: 'Manifesto 04-B',
          body: 'Tres días despois da evacuación oficial, a saída sur seguiu rexistrando caixas de filtros e auga.',
        },
        patio_convoy_ping: {
          title: 'Bucle de baliza',
          body: 'Un convoi sen matrícula pide paso pola ruta norte. A mesma portadora corta todas as frases.',
        },
        patio_dredger_box: {
          title: 'Caixa negra Mk-III',
          body: 'O dragador seguiu excavando baixo a orde de corentena. Sobre o paradoiro do resto da escuadra de Vela non hai confirmación.',
        },
        foundry_ignition: {
          title: 'Rexistro de ignición',
          body: 'Os fornos non traballan para a guerra: producen filtros respirables e racións seladas a ritmo constante.',
        },
        foundry_armor_order: {
          title: 'Orde de subministración',
          body: 'As placas de blindaxe reforzan conductos contra descargas do Salar. Kael asinou o último envío sen deixar nota.',
        },
        foundry_sovereign_tape: {
          title: 'Cinta do forno',
          body: '«O forno só segue aceso porque alguén alí dentro precisa respirar. O resto é problema voso.»',
        },
        salt_carrier_wave: {
          title: 'Onda portadora K-9',
          body: 'A frecuencia do salar repite unha mensaxe entrecortada desde o interior. O filtro de ruído deixa pasar só a palabra «porta».',
        },
        salt_quarantine_seal: {
          title: 'Protocolo de corentena',
          body: 'A Fractura declarouse como evacuación para encubrir un protocolo interno contra unha reacción industrial en cadea.',
        },
        salt_master_archive: {
          title: 'Rexistro de peche',
          body: 'Hai un ano a compuerta pechouse de forma manual sen usar a chave de K-9. A liña quedou intacta; o que estaba dentro quedou illado.',
        },
        fac_directorate_memo: {
          title: 'Circular de contención',
          body: 'Directorate autoriza pechar as rutas externas aínda que queden corredores illados sen evacuación completa.',
        },
        fac_nomads_chart: {
          title: 'Carta de rutas grises',
          body: 'Os Iron Nomads coñecen un desvío polo perímetro seco que evita os sensores e deixa as bombas de auga intactas.',
        },
        fac_salvagers_spec: {
          title: 'Esquema de filtros',
          body: 'Salvagers Union documentou o circuíto que desvía enerxía dos fornos aos filtros do Salar.',
        },
        fac_remnants_oath: {
          title: 'Xuramento da cinza',
          body: 'Os Remnants conservan os rexistros intactos, incluídos os peches manuais que ninguén quixo asinar.',
        },
      },
      dilemmas: {
        dilemma_first_event: {
          title: 'Manifesto interceptado',
          prompt: 'O convoi levaba rutas de evacuación. Dúas faccións reclaman o disco antes de que o sinal se apague.',
          options: [
            {
              label: 'Entregar a The Directorate',
              consequence: '+25 Directorate · -10 Iron Nomads · rexistro exclusivo',
            },
            {
              label: 'Filtrar a Iron Nomads',
              consequence: '+25 Iron Nomads · -10 Directorate · rexistro exclusivo',
            },
          ],
        },
        dilemma_dredger_box: {
          title: 'Caixa negra do Dragador',
          prompt: 'O núcleo do Mk-III garda datos de subministración e pistas sen pechar sobre a escuadra de Vela.',
          options: [
            {
              label: 'Vender a Salvagers Union',
              consequence: '+25 Salvagers Union · -10 The Remnants · rexistro exclusivo',
            },
            {
              label: 'Custodiar con The Remnants',
              consequence: '+25 The Remnants · -10 Salvagers Union · rexistro exclusivo',
            },
          ],
        },
        dilemma_sovereign_ledger: {
          title: 'Libro da Fundición',
          prompt: 'As listas de filtros poden abrir rutas de evacuación ou acelerar a desmontaxe de válvulas.',
          options: [
            {
              label: 'Compartir con Iron Nomads',
              consequence: '+22 Iron Nomads · -8 Directorate · rexistro exclusivo',
            },
            {
              label: 'Ceder a Salvagers Union',
              consequence: '+22 Salvagers Union · -8 The Remnants · rexistro exclusivo',
            },
          ],
        },
        dilemma_salt_truth: {
          title: 'Rexistro de evacuación',
          prompt: 'Co acceso á liña aberto, dúas faccións queren xestionar as rutas de evacuación fóra do Salar.',
          options: [
            {
              label: 'Entregar control a Directorate',
              consequence: '+28 Directorate · -10 Iron Nomads · rexistro exclusivo',
            },
            {
              label: 'Preservar cos Remnants',
              consequence: '+28 The Remnants · -10 Salvagers Union · rexistro exclusivo',
            },
          ],
        },
      },
      bosses: {
        dredger_mk3: {
          speaker: 'Núcleo Dragador Mk-III',
          preTitle: 'Directiva de corentena · Patio Ocre',
          preLine: '«Perímetro baixo protocolo interno. Ninguén cruza cara á Fundición sen autorización.»',
          postTitle: 'Caixa negra recuperada',
          postLine: '«Rastro localizado: os últimos filtros saíron cara aos fornos antes do peche.»',
        },
        slag_sovereign: {
          speaker: 'Soberano de Escoria Mk-V',
          preTitle: 'Vixía da fundición · Fundición Cinza',
          preLine: '«Esta cadea non para. Alguén leva un ano recollendo racións e filtros aquí.»',
          postTitle: 'Cinta do forno',
          postLine: '«Non era para a guerra. Se paras a descarga, que non chegue á xente do val.»',
        },
        voltaic_guardian: {
          speaker: 'Gardiá Voltaica K-9',
          preTitle: 'Custodia da liña · Salar Industrial',
          preLine: '«Peche previo sen chave rexistrado. A liña segue activa. Presenta a autorización.»',
          postTitle: 'Chave entregada',
          postLine: '«Agora tes a chave de selado. Podes abrir a compuerta ou destruír a liña.»',
        },
      },
      biomes: {
        fundicion_ceniza: {
          radioTitle: 'Liña da Fundición',
          radioLine: '«Os fornos seguen quentes. Non producen munición: fan filtros e racións.»',
        },
        salar_industrial: {
          radioTitle: 'Onda do Salar',
          radioLine: '«A portadora repite o nome de Vela. Non é un eco de máquina.»',
        },
      },
      event: {
        radioTitle: 'Interceptación de ruta',
        convoyIntercepted: '«Convoi asegurado. As faccións moven rutas segundo a túa última decisión.»',
        convoyInterceptedAllied: '«Maren limpa o corredor. Os Iron Nomads abren paso para a evacuación.»',
        ambushCleared: '«Emboscada despejada. Aínda queda estática nos repetidores do sector.»',
        signalLost: '«O sinal perdeu forza tras o paso do convoi, pero deixou rastro no arquivo.»',
      },
      ending: {
        title: 'Despois do turno · Vela',
        awaitingTurn: 'Chegaches á compuerta coa chave de K-9. Abre Escenas no Arquivo para facer o teu turno.',
        directorate: 'Directorate reforza o perímetro externo. A historia de Vela e Ilan decídese na compuerta.',
        iron_nomads: 'Os Iron Nomads manteñen corredores abertos para evacuar parte do val.',
        salvagers_union: 'Salvagers Union mantén activos os fornos e filtros da ruta.',
        remnants: 'The Remnants gardan o rexistro completo do peche.',
      },
      cast: {
        vela: { name: 'Vela', role: 'Recuperadora' },
        sora: { name: 'Sora', role: 'Operadora de radio' },
        brask: { name: 'Brask', role: 'Xefe de taller' },
        maren: { name: 'Maren', role: 'Contacto nómada' },
        kael: { name: 'Kael', role: 'Piloto retirado' },
        ilan: { name: 'Ilan', role: 'Voz trala porta' },
        k9: { name: 'K-9', role: 'Custodia da liña' },
        custodian: { name: 'K-9', role: 'Custodia da liña' },
      },
      opLabels: {
        heading: 'Operacións narrativas',
        active: 'Activa',
        completed: 'Completada',
        select: 'Seleccionar',
        deselect: 'Quitar',
        lockedPlaying: 'Bloqueada en expedición',
        reward: '+{scrap} chatarra · reliquia',
        noneActive: 'Ningunha operación activa.',
      },
      operations: {
        op_last_convoy: {
          title: 'O derradeiro convoi',
          summary: 'Maren rastrexou un envío de filtros perdido no Patio Ocre antes de cortarse o sinal.',
          steps: [
            'Resolve un evento de sector',
            'Escanea ou destrúe un resto no sector',
            'Supera a primeira oleada',
          ],
        },
        op_unsigned_fire: {
          title: 'Lume sen sinatura',
          summary: 'Brask detectou relés que manteñen acesos os fornos de filtros sen orde oficial.',
          steps: [
            'Entra na Fundición Cinza',
            'Escanea ou destrúe 2 relés ou restos',
            'Enfronta ou vence ao Soberano de Escoria',
          ],
        },
        op_salt_echo: {
          title: 'Ecos baixo o sal',
          summary: 'Kael coñece esa frecuencia do Salar. Non explica por que gardou silencio.',
          steps: [
            'Entra no Salar Industrial',
            'Escanea ou destrúe unha baliza de aviso',
            'Resolve un evento ou enfronta a K-9',
          ],
        },
        op_dir_lockdown: {
          title: 'Expediente selado',
          summary: 'O Directorio ofrece paso franco se aseguras os rexistros de acceso no Patio Ocre.',
          steps: [
            'Resolve un evento de sector',
            'Examina un resto ou caixa negra',
          ],
        },
        op_nom_convoy_corridor: {
          title: 'Corredor da Cuenca',
          summary: 'Os Iron Nomads abren vehículos de evacuación se protexes o traslado no camiño.',
          steps: [
            'Completa un convoi de evacuación',
            'Supera unha oleada activa',
          ],
        },
        op_sal_bypass_rig: {
          title: 'Ponte de filtros',
          summary: 'A Unión de Chatarreiros axusta válvulas e blindaxes para amortecer as descargas.',
          steps: [
            'Entra na Fundición Cinza',
            'Resiste unha descarga do núcleo',
          ],
        },
        op_rem_signal_ledger: {
          title: 'Frecuencia da escuadra',
          summary: 'Os Remnants rescatan balizas antigas para reconstruír o transpondedor de Vela.',
          steps: [
            'Recupera 2 fragmentos do transpondedor',
            'Escanea unha baliza no Salar',
          ],
        },
      },
      relicLabels: {
        radioTitle: 'Reliquia recuperada',
        recovered: 'Recuperada',
        locked: 'Sen atopar',
        claim: 'Reclamar +{scrap}',
        claimed: 'Reclamada',
        saveFailed: 'Non se puido reclamar a recompensa.',
        propsCount: '{count} restos examinados',
      },
      relics: {
        black_box: {
          name: 'Caixa negra',
          lore: 'Gravación de cabina con envíos de filtros e racións cara ao interior do val.',
          radioLine: '«Caixa negra asegurada. Alguén leva un ano enviando subministración cara dentro.»',
        },
        military_log: {
          name: 'Bitácora de evacuación',
          lore: 'Orde oficial que declara a Fractura como evacuación mentres encobre a corentena.',
          radioLine: '«Teño a bitácora. O peche declarouse como evacuación antes de informar ao val.»',
        },
        industrial_blueprint: {
          name: 'Plano de válvula',
          lore: 'Esquema da válvula secundaria que desvía o rebote da liña lonxe da bomba de auga.',
          radioLine: '«Ese circuíto non é de armas. Protexe as bombas de auga do exterior.»',
        },
        experimental_core: {
          name: 'Núcleo de soporte',
          lore: 'Estabilizador que mantivo funcionando a ventilación e os filtros de K-9.',
          radioLine: '«Ese núcleo estivo alimentando o soporte vital do Salar.»',
        },
        unknown_tech: {
          name: 'Peza resonante',
          lore: 'Módulo de radio sen marca que reenvía a portadora limpa ata a superficie.',
          radioLine: '«Non responde a ningunha facción. Só reenvía a voz de dentro.»',
        },
      },
      flagLabels: {
        heading: 'Consecuencias persistentes',
        noneActive: 'Aínda non deixaches pegada permanente no val.',
        activeTag: 'Activa',
        inactiveTag: 'Pendente',
      },
      worldFlags: {
        convoy_disrupted: {
          title: 'Ruta alterada',
          desc: 'Os convois da zona desvían a súa frecuencia tras a túa interceptación.',
        },
        foundry_sabotaged: {
          title: 'Forno intervido',
          desc: 'Brask segue a saída de filtros e racións da Fundición.',
        },
        salt_beacon_decoded: {
          title: 'Baliza descifrada',
          desc: 'A portadora do Salar agora deixa pasar a voz enteira sen tanto ruído.',
        },
        dredger_cleared: {
          title: 'Patio despexado',
          desc: 'O Dragador Mk-III deixou de bloquear o paso cara aos fornos.',
        },
        sovereign_fallen: {
          title: 'Forno aberto',
          desc: 'Os envíos de filtros e racións da Fundición quedaron ao descuberto.',
        },
        warden_opened: {
          title: 'Compuerta aberta',
          desc: 'Vela abriu a compuerta para sacar a Ilan. A descarga completa acadou a Cuenca Baixa.',
        },
        line_sealed: {
          title: 'Liña selada',
          desc: 'Vela usou a chave de K-9 para destruír a liña de forma irreversible.',
        },
        trusted_contact: {
          title: 'Contacto de confianza',
          desc: 'Maren avisa pola radio cando cambian os corredores.',
        },
      },
      props: {
        abandoned_wreck: {
          label: 'Vehículo abandonado',
          scanLine: '«Chasis da anterior escolta. Sen confirmación do destino do resto da escuadra.»',
          destroyLine: '«Chatarra solta entre o óxido. Parte do rexistro perdeuse.»',
        },
        signal_relay: {
          label: 'Relé de sinal',
          scanLine: '«Relé sincronizado. O ruído sobre a voz baixa un pouco.»',
          destroyLine: '«Relé anulado. Ese corredor perde cobertura de radio.»',
        },
        warning_beacon: {
          label: 'Baliza de aviso',
          scanLine: '«Baliza lida. Marca o límite da corentena interna.»',
          destroyLine: '«Baliza silenciada. Alguén na ruta vai entrar sen aviso.»',
        },
        black_box_cache: {
          label: 'Depósito de caixa negra',
          scanLine: '«Contedor aberto en limpo. Os rexistros van ao arquivo.»',
          destroyLine: '«Pechadura reventada. Parte da cinta sobreviviu ao golpe.»',
        },
        valve_pump: {
          label: 'Bomba e válvula secundaria',
          scanLine: '«A válvula mantén illada a bomba de auga da Cuenca.»',
          destroyLine: '«Estrutura reforzada. Só se pode desmontar manualmente.»',
        },
      },
      episode: {
        heading: 'Episodio {num}',
        intrigueTitle: 'Antes de saír',
        anticipationTitle: 'Nova pista ao regresar',
        openQuestionLabel: 'Pregunta aberta',
        openArchiveAction: 'Abrir Escenas',
        pendingDecisionHint: 'Decisión pendente en Escenas',
        beats: {
          intrigue: 'Intriga',
          discovery: 'Descubrimento',
          revelation: 'Revelación',
          anticipation: 'Anticipación',
        },
        outcomeVictory: 'Volveches coa liña aberta.',
        outcomeDefeat: 'Caíches na ruta, pero a investigación avanza.',
        openQuestions: {
          q_who_is_calling: {
            title: 'Quen seguía transmitindo?',
            intrigueLine: 'A gravación repite «Vela… [ruído]… a porta.» Sora pregunta se recoñeces a voz.',
            anticipationLine: 'No manifesto aparece un envío posterior á evacuación. Quen segue alí dentro?',
          },
          q_valve_price: {
            title: 'Que custa chegar antes?',
            intrigueLine: 'Maren ofrece desmontar a válvula secundaria para gañar tempo. A bomba de auga depende dela.',
            anticipationLine: 'A ruta rápida deixa a bomba desprotexida. O desvío custa tempo con Ilan.',
          },
          q_foundry_supplies: {
            title: 'Para quen forxa a Fundición?',
            intrigueLine: 'Os fornos seguen producindo filtros e racións, non armas. Alguén os recolle.',
            anticipationLine: 'Kael sabía que Ilan seguía vivo, pero non di por que o calou.',
          },
          q_who_closed_gate: {
            title: 'Que mostra o rexistro de K-9?',
            intrigueLine: 'A compuerta non fallou soa hai un ano: alguén a pechou a man.',
            anticipationLine: 'O rexistro non usa a chave de K-9. A liña seguía intacta detrás.',
          },
          q_full_signal: {
            title: 'Que pide Ilan sen ruído?',
            intrigueLine: 'A portadora do Salar está case limpa. Falta escoitar a mensaxe enteira.',
            anticipationLine: 'Ilan quere volver a casa e aínda así pide non abrir a porta.',
          },
          q_after_the_turn: {
            title: 'E agora, sen mentiras?',
            intrigueLine: 'O turno rematou. No taller queda unha radio por reparar.',
            anticipationLine: 'A relación con Sora e o val xa non volta ao comezo.',
          },
        },
      },
      evacuation: {
        heading: 'Situación do val',
        levels: {
          minimal: 'Mínima',
          partial: 'Parcial',
          broad: 'Ampla',
        },
        valveLabel: 'Válvula secundaria',
        valveStates: {
          pending: 'Sen decidir',
          intact: 'Intacta (desvío)',
          dismantled: 'Desmontada',
        },
        pumpLabel: 'Bomba de auga',
        pumpStates: {
          pendingIntact: 'Protexida se se conserva a válvula',
          pendingDismantled: 'Exposta se se desmonta a válvula',
          openIntact: 'Mitiga parte do impacto (non frea a descarga completa)',
          openDismantled: 'Exposta á descarga completa',
          sealIntact: 'Absorbe o rebote final ao selar a liña',
          sealDismantled: 'Exposta ao rebote final ao selar a liña',
        },
        routeSupportLabel: 'Apoio de ruta',
        routeSupport: {
          full: 'Corredor aberto',
          limited: 'Paso limitado',
          none: 'Sen apoio',
        },
        convoyLabel: 'Convois',
        convoyStates: {
          allied: 'Aliados',
          neutral: 'Neutrais',
          hostile: 'Hostís',
        },
        neverAllSavedNote: 'Abrir a porta nunca salva a todo o mundo.',
      },
      scenes: {
        heading: 'Escenas canónicas',
        lockedHint: 'Avanza nos capítulos para desbloquear esta escena.',
        markRead: 'Marcar como lida',
        seenTag: 'Lida',
        ch1: {
          title: 'Capítulo 1 · A voz',
          fragmentLine: '«Vela… [ruído]… a porta.»',
          soraPrompt: 'Sora: «Recoñeces esa voz?»',
          velaLie: 'Vela: «Non. Interferencias.»',
          note: 'A gravación non aclara se pide abrir ou non abrir. Vela oculta a verdade desde o primeiro minuto.',
        },
        ch2: {
          title: 'Capítulo 2 · A ruta — O prezo',
          marenOffer: 'Maren ofrece un atallo rápido pola válvula secundaria. Mantén a presión da bomba de auga onde traballa a nai de Sora.',
          soraContext: 'Sora non sabe que a nai pode quedar exposta se a válvula cae.',
          dismantleCostNote: 'Desmontar: gañas tempo persoal con Ilan; a bomba queda exposta tanto se abres coma se selas.',
          detourCostNote: 'Desvío: a válvula segue intacta; perdes tempo de memoria persoal con Ilan (as instrucións técnicas chegan completas).',
          holdToDismantle: 'Manter premido para desmontar',
          holdingLabel: 'Desmontando…',
          holdHint: 'Mantén premido o botón ou Espazo / Enter para confirmar.',
          detourBtn: 'Rexeitar e coller o desvío',
          resolvedDismantled: 'Válvula desmontada. A bomba de auga está exposta en ambos finais.',
          resolvedDetour: 'Desvío escollido. A válvula segue intacta; as lembranzas persoais con Ilan serán máis breves.',
          valveDismantledTitle: 'Válvula secundaria desmontada',
          valveDismantledRadio: '«Queda feito. A bomba da Cuenca perde a protección secundaria. Seguimos pola ruta rápida.»',
        },
        ch3: {
          title: 'Capítulo 3 · O forno',
          summary: 'A Fundición Cinza fabrica filtros e racións para manter vivo a Ilan. K-9 sostiño dentro todo este ano.',
          kaelNote: 'Kael sabía que Ilan seguía vivo. Por que o ocultou segue sen responderse.',
        },
        ch4: {
          title: 'Capítulo 4 · O rexistro',
          logLine: 'Rexistro de K-9: peche manual da compuerta hai un ano. Non se usou a chave de K-9. A liña permaneceu intacta.',
          soraLieFound: 'Sora descobre a primeira mentira: «Dixeches que eran interferencias.»',
          soraIfIntact: 'Sora mira a válvula intacta, logo mira a Vela, e garda o rexistro sen engadir nada máis.',
          soraIfDismantled: 'Sora le a orde da válvula desmontada. Non berra: colle o casco e sae fóra.',
        },
        ch5: {
          title: 'Capítulo 5 · A chave',
          fullMessage: '«Vela, pase o que pase, non deixes que ninguén abra a porta.»',
          ilanReason: '«Pensaba que estabas ao outro lado, intentando abrila.»',
          memoryFull: 'Ilan ten medo e quere volver a casa. Fala despacio e lembra contigo os anos antes do peche sen présas.',
          memoryFaded: 'Ilan ten medo e quere volver a casa. A conversa persoal córtase pronto antes de despedirse.',
          techCompleteNote: 'As instrucións técnicas para o turno chegan completas nos dous casos.',
        },
        ch6: {
          title: 'Capítulo 6 · O turno',
          rulesHeading: 'Regras físicas antes de decidir',
          ruleDischarge: 'A liña ten unha descarga periódica e un corte manual que require a chave de K-9.',
          ruleManualCut: 'O corte manual só destrúe a liña coa chave de K-9. Hai un ano Vela non a tiña: só pechou a compuerta.',
          ruleValve: 'Válvula intacta: absorbe o rebote final se selas e mitiga parte do impacto se abres. Desmontada: a bomba queda exposta nos dous finais.',
          ruleOpenVsSeal: 'Abrir salva a Ilan pero libera a descarga completa (nunca salva a todos). Selar usa a chave de K-9 para destruír a liña: mata a Ilan cun rebote final máis débil.',
          step1Label: '1 · Relación con Ilan (sen penalización de xogo)',
          zeroPenaltyNote: 'Confesar ou calar non cambia chatarra, tempo, evacuación nin supervivencia.',
          confessBtn: 'Confesar que pechaches a compuerta',
          silentBtn: 'Manter silencio',
          confessedState: 'Confesaches a verdade antes da acción física.',
          silentState: 'Non llo dixeches antes da acción física.',
          step2Label: '2 · Acción física (só dúas opcións)',
          step2Locked: 'Escolle primeiro se confesas ou calas.',
          openGateBtn: 'Abrir a porta',
          sealLineBtn: 'Selar a liña',
        },
      },
      endings: {
        open_confess: {
          title: 'Abrir + Confesar',
          line: 'Ilan sae sabendo que Vela o encerrou. Non a abraza: busca primeiro á nai de Sora.',
          summary: 'A porta abriuse con Ilan sabendo toda a verdade.',
          pumpNoteIntact: 'A válvula intacta mitiga parte da descarga, pero non detén o golpe completo.',
          pumpNoteDismantled: 'Coa válvula desmontada, a bomba de auga recibe a descarga completa.',
        },
        open_silent: {
          title: 'Abrir + Calar',
          line: 'Ilan abraza a Vela crendo que ela nunca deixou de intentar sacalo. Sora míraos e aparta a vista.',
          summary: 'A porta abriuse mantendo o silencio sobre o peche manual.',
          pumpNoteIntact: 'A válvula intacta mitiga parte da descarga, pero non detén o golpe completo.',
          pumpNoteDismantled: 'Coa válvula desmontada, a bomba de auga recibe a descarga completa.',
        },
        seal_confess: {
          title: 'Selar + Confesar',
          line: '«Entón xa sabes o que custa. Non me fagas pedircho outra vez.»',
          summary: 'A liña selouse coa chave de K-9 despois da confesión.',
          pumpNoteIntact: 'A válvula intacta absorbe o rebote final máis débil.',
          pumpNoteDismantled: 'Coa válvula desmontada, a bomba de auga recibe o rebote final.',
        },
        seal_silent: {
          title: 'Selar + Calar',
          line: '«Grazas por volver.» Vela non responde.',
          summary: 'A liña selouse coa chave de K-9 en silencio.',
          pumpNoteIntact: 'A válvula intacta absorbe o rebote final máis débil.',
          pumpNoteDismantled: 'Coa válvula desmontada, a bomba de auga recibe o rebote final.',
        },
      },
      commonEpilogue: {
        title: 'Epílogo común · A radio',
        setting: 'No taller, Sora e Vela reparan unha radio avariada en silencio.',
        confessedLine: 'Sora pousa o soldador e pídelle a Vela que lle fale de Ilan.',
        silentLine: 'Sora segue traballando sen facer ningunha pregunta.',
        markSeen: 'Pechar epílogo',
      },
      transponder: {
        label: 'Transpondedor',
        radioTitle: 'Sinal de transpondedor',
        signalTag: 'SINAL {pct}%',
        delayedTag: 'DEGRADADO',
        fragmentsTag: '{count}/{total} FRAG',
        holdValveHint: 'Mantén [E] ou o botón xunto á bomba para desmontar a válvula',
        holdValveBtn: 'Desmontar válvula',
        holdingValveBtn: 'Desmontando {pct}%',
        valveRemovedTag: 'VÁLVULA DESMONTADA',
        valveIntactTag: 'VÁLVULA INTACTA',
        previewLines: [
          '«…[ruído]…»',
          '«Vela… [ruído]… a porta.»',
          '«Vela… non deixes que ninguén… [ruído]…»',
          '«Vela, pase o que pase… non deixes que abra…»',
          '«Vela, pase o que pase, non deixes que ninguén abra a porta.»',
        ],
        fragments: {
          frag_static_echo: {
            label: 'Eco en estática',
            line: '«Vela… [ruído]… a porta.»',
            delayedLine: '«Vela… [pausa longa]… porta…»',
          },
          frag_squad_callsign: {
            label: 'Indicativo borrado',
            line: '«…non… [respiración]… ninguén…»',
            delayedLine: '«…o nome… non me lembro do… a porta.»',
          },
          frag_foundry_stamp: {
            label: 'Selo de subministración',
            line: '«…envío de filtros ao Salar… pase o que pase…»',
            delayedLine: '«…filtros… [tos]… aínda aguanto o corte…»',
          },
          frag_full_warning: {
            label: 'Mensaxe completa',
            line: '«Vela, pase o que pase, non deixes que ninguén abra a porta.»',
            delayedLine: '«Non deixes que… a porta. [silencio] Xa non me lembro do resto da foto.»',
          },
        },
      },
      discharge: {
        heading: 'Núcleo do Salar',
        warning: 'Pulso de carga en curso',
        surge: 'Descarga nas tuberías',
        interrupted: 'Corte manual detectado',
        interruptedTitle: 'Interrupción manual',
        interruptedLine: '«Cortei o retorno… aguanta uns segundos.»',
        interruptedDelayedLine: '«[respiración] …cortado. Non sei cantas máis.»',
      },
      k9Terminal: {
        heading: 'Terminal de diagnóstico · K-9',
        unitLine: 'Unidade de custodia · Liña Salar–Cuenca',
        uptimeLabel: 'Horas activas',
        uptimeVal: '8 764 h',
        filtersLabel: 'Filtros enviados ao Salar',
        filtersVal: '312 cartuchos',
        priorCloseLabel: 'Peche previo (hai 1 ano)',
        priorCloseVal: 'SEN CHAVE · reversible',
        currentSealLabel: 'Selado con chave K-9',
        currentSealVal: 'IRREVERSIBLE · liña morta',
        statusLabel: 'Estado da compuerta',
        statusOpen: 'ABERTA',
        statusSealed: 'SELADA',
      },
      factionOpsHeading: 'Operacións exclusivas por facción',
      endingsCanvas: {
        openCaptionIntact: 'A descarga percorre o Salar. A válvula secundaria contén parte do golpe sobre a bomba.',
        openCaptionDismantled: 'Sen a válvula secundaria, a bomba da Cuenca absorbe toda a descarga.',
        sealCaptionIntact: 'Explosión contida. O sinal de Ilan apágase e a válvula absorbe o derradeiro rebote.',
        sealCaptionDismantled: 'Silencio no Salar. O sinal de Ilan morre e o último rebote dana a bomba sen protección.',
        epilogueCaption: 'Taller de madrugada · Reparación da radio local',
        signalLostLabel: 'SINAL DE ILAN · PERDIDO',
        pipePressureLabel: 'LIÑA PRINCIPAL · DESCARGA',
        radioRepairLabel: 'FRECUENCIA LOCAL · ESTABLE',
      },
      finale: {
        stageLabels: {
          K9_DEFEATED: 'K-9 neutralizado',
          FINAL_CONVERSATION: 'Conversa final',
          CONFESS_OR_REMAIN_SILENT: 'Confesión',
          OPEN_OR_SEAL: 'Compuerta',
          ENDING_SCENE: 'Desenlace',
          EPILOGUE: 'Epílogo',
        },
        k9DefeatedTitle: 'K-9 deixou de responder',
        k9DefeatedBody: 'A sala da compuerta está en silencio. O terminal de diagnóstico permanece activo e a radio local aínda sostén unha portadora débil. Antes de tocar a chave, revisa o que quedou rexistrado.',
        k9DefeatedCta: 'Abrir conversa final',
        finalConvTitle: 'O rexistro completo',
        finalConvBody: 'O peche de hai un ano fíxose sen chave: era reversible. A selaxe que agora che pide o sistema é definitiva. Na mesma fita aparece a mensaxe enteira antes da evacuación, e o motivo real de K-9 segue sen figurar nos arquivos.',
        finalConvCta: 'Ir á decisión con Ilan',
        confessTitle: 'Dicirlle a verdade a Ilan',
        confessBody: 'Esta decisión afecta só á vosa relación e ao epílogo. Non cambia os recursos, o tempo, a reputación das faccións nin o estado da evacuación.',
        confessCta: 'Confesar o que pasou',
        silentCta: 'Gardar silencio',
        confessZeroPenaltyNote: 'Sen penalizacións de simulación, recursos nin faccións.',
        gateTitle: 'A última compuerta',
        gateBody: 'Só existen dúas accións físicas sobre a liña Salar–Cuenca. Calquera das dúas deixa un dano e un silencio distintos.',
        gateNoThirdWayNote: 'Non existe unha terceira saída nin un peche sen consecuencias.',
        openCta: 'Abrir a compuerta',
        sealCta: 'Selar a liña',
        endingTitle: 'Consecuencia rexistrada',
        endingContinueCta: 'Ir ao epílogo',
        endingOutcomeLabels: {
          open_confess: 'Aberta · Con confesión',
          open_silent: 'Aberta · En silencio',
          seal_confess: 'Selada · Con confesión',
          seal_silent: 'Selada · En silencio',
        },
        evacuationSummaryLabel: 'Evacuación',
        pumpSummaryLabel: 'Bomba secundaria',
        pumpIntactLabel: 'Válvula intacta · amortiguamento activo',
        pumpDismantledLabel: 'Válvula desmontada · impacto directo',
        epilogueTitle: 'Epílogo · Taller de madrugada',
        epilogueConfessText: 'Sora e Vela reparan unha radio local antes do amencer. O que se dixo sobre Ilan queda entre as dúas: non hai perdón automático, só un sinal novo que volve entrar en sintonía.',
        epilogueSilentText: 'Sora e Vela reparan unha radio local antes do amencer. Falan só de frecuencias e soldaduras; o silencio sobre Ilan permanece como un peso que ningunha das dúas move.',
        epilogueCompleteCta: 'Pechar campaña',
        commonEpilogueNote: 'Epílogo común: só varía segundo a confesión, nunca pola facción dominante.',
        valveSourcePendingNote: 'A orixe exacta da orde sobre a válvula segue aberta nos arquivos.',
      },
    },
  },
  en: {
    meta: {
      description: 'Top-down tactical drift driving and twin-stick combat in an industrial arena.',
      languageLabel: 'Language',
      languageDesc: 'Switch interface and combat text language in real time.',
      glName: 'Galego',
      enName: 'English',
      glShort: 'GL',
      enShort: 'EN',
    },
    nav: {
      ariaLabel: 'Primary navigation',
      play: 'Play',
      garage: 'Garage',
      contracts: 'Contracts',
      contractsMobile: 'Core',
      guide: 'Guide',
      pause: 'Pause',
      resume: 'Resume',
      chooseRoute: 'Choose route',
      exitReplay: 'Exit replay',
      startExpedition: 'Start run',
    },
    common: {
      audio: 'Audio',
      muted: 'Muted',
      muteAudio: 'Mute audio',
      unmuteAudio: 'Unmute audio',
      garage: 'Garage',
      retry: 'Retry',
      exit: 'Exit',
      skip: 'Skip',
      active: 'Active',
      enabled: 'On',
      disabled: 'Off',
      seed: 'Seed',
      sector: 'Sector',
      wave: 'Wave',
      score: 'Score',
      bestScore: 'Best score',
      scrap: 'Scrap',
      kills: 'Kills',
      chains: 'Chains',
      time: 'Time',
      copyCode: 'Copy code',
      shareSeed: 'Share seed',
      tutorial: 'Tutorial',
      endless: 'Endless',
      ghost: 'Ghost',
      replay: 'Replay',
    },
    errorBoundary: {
      title: 'Failed to load session',
      fallback: 'An unexpected interface error occurred.',
      reload: 'Reload app',
      retry: 'Retry',
    },
    touch: {
      ariaGroup: 'Twin-stick touch controls',
      moveAria: 'Steering and throttle control',
      aimAria: 'Aim and fire control',
      drive: 'Drive',
      turbo: 'Turbo',
      drift: 'Drift',
      turret: 'Turret',
    },
    hud: {
      integrity: 'Integrity',
      hpShort: 'HP',
      turbo: 'Turbo',
      tutorial: 'Tutorial',
      endlessShort: 'Endless · S{sector}',
      sectorOf: 'Sector {sector}/{total}',
      hostiles: 'Hostiles',
      scrap: 'Scrap',
      score: 'Score',
      touch: 'Touch',
      touchShow: 'Show touch controls',
      touchHide: 'Hide touch controls',
      pbr: 'PBR',
      pbrEnable: 'Enable WebGL2 PBR lighting',
      pbrDisable: 'Disable WebGL2 PBR lighting',
      bossPhaseOf: 'Phase {phase}/3 · {label}',
      bossNodes: ' · {count} nodes',
      trainingDone: 'Training complete',
      stepOf: 'Step {index}/{total}',
      startCampaign: 'Start campaign',
      driftBonus: 'Drift {deg}° · +20% dmg',
      driftAngle: 'Drift {deg}°',
      turboActive: 'Turbo active',
      normalTraction: 'Normal grip',
      controlsHint: 'WASD · Space drift · Shift turbo · P pause',
      waveShort: 'Wave {wave}',
    },
    title: {
      tagline: 'Top-down tactical drift driving and twin-stick combat in an industrial arena.',
      chassis: 'Chassis',
      weapon: 'Weapon',
      seed: 'Seed',
      startCampaign: 'Start campaign',
      seedBestMeta: 'Seed {seed} · Best {best}',
      hintMove: 'WASD or arrows',
      hintDrift: 'Space drift',
      hintTurbo: 'Shift turbo',
      hintFire: 'Mouse + click to fire',
    },
    pause: {
      heading: 'Paused',
      meta: 'Sector {sector} · {enemies} hostiles · {time}',
      metaMobile: 'Sector {sector} · Wave {wave}',
      resume: 'Resume',
      restartSector: 'Restart sector',
      backToGarage: 'Back to garage',
      toggleAria: 'Toggle pause',
    },
    choice: {
      heading: 'Sector {sector}: choose route',
      cleared: 'Sector {sector} cleared',
      riskLabel: '{tier} risk',
      moduleLabel: 'Module',
      bossAlert: 'Sector boss · {name}',
      selectRoute: 'Select route',
      rewardSummary: '+{scrap} scrap · +{healPct}% hull · {barrels} barrels',
    },
    victory: {
      heading: 'Sector secured',
      subtitle: '{biome} cleared. Save the verified replay or continue into endless mode.',
      continueEndless: 'Continue in endless mode',
    },
    gameOver: {
      heading: 'Integrity depleted',
    },
    replay: {
      saveAndVerify: 'Save & verify replay',
      saveCompactBtn: 'Save FR11',
      verifiedOk: 'Replay verified · 0 divergences',
      divergenceAt: 'Divergence at tick {tick}',
      portableCodeLabel: 'Portable replay code',
      savedCompactNotice: 'Replay saved (compact mode) and FR11 code generated.',
      savedNotice: 'Replay saved and FR11 code generated.',
      codeLabel: 'Replay code',
      copiedToClipboard: '{label} copied to clipboard.',
      manualFieldReady: '{label} ready in the manual selection field.',
      seedLinkCopied: 'Seed link {seed} copied.',
      seedLinkReady: 'Link ready: {url}',
      seedLinkCopyFail: 'Could not copy link.',
      codeCopyFail: 'Could not copy code.',
      saveVerifyFail: 'Could not verify the deterministic replay for this run.',
      saveStorageFail: 'Failed to save replay to local storage.',
      saveOkMobile: 'FR11 replay verified and saved.',
      importedVerified: 'Replay imported and verified (0 divergences) · Seed {seed} · Ghost enabled.',
      importedDivergence: 'Replay imported with divergence warning at tick {tick}.',
      importedMobile: 'Replay {seed} imported ({status}).',
      importedUnverified: 'unverified',
      incompatiblePlay: 'Replay v{version} is incompatible with v11 physics and driving.',
      incompatibleExport: 'Replay v{version} is incompatible with FR11 export.',
      replayLabelWeb: 'Seed {seed} · {score} pts · Hash {hash}',
      errEmpty: 'Enter a valid replay code.',
      errTooLarge: 'The code exceeds the maximum allowed length.',
      errLegacyVersion: 'This code belongs to version {version} and is incompatible with v11 physics and driving.',
      errBadFormat: 'Invalid format. Code must be FR11-<data>-<checksum>.',
      errBadChecksum: 'Tampered or corrupt code: checksum mismatch.',
      errDecodeFail: 'Could not decode replay payload.',
      errSchemaFail: 'Replay does not match the v11 validation schema.',
    },
    garage: {
      heading: 'Garage & loadout',
      subtitle: 'Configure chassis, turret weapon, mutators, and seed before entering the sector.',
      bestScore: 'Best score',
      bestWave: 'Best wave',
      totalScrap: 'Total scrap',
      mobileStats: 'Best {best} · Best wave {wave} · Scrap {scrap}',
      chassisHeading: 'Chassis',
      selected: 'Selected',
      available: 'Available',
      statSpeed: 'Speed',
      statDrift: 'Drift',
      statArmor: 'Armor',
      statTurbo: 'Turbo recharge',
      statVelShort: 'Spd',
      statDriftShort: 'Drf',
      weaponHeading: 'Turret weapon',
      activeFem: 'Active',
      damage: 'Damage',
      cadence: 'Fire rate',
      cadenceShort: 'ROF',
      radius: 'Radius',
      pierce: 'Pierce',
      mutatorsHeading: 'Run mutators',
      multiplier: 'Multiplier x{value}',
      activeMasc: 'Active',
      advantage: 'Perk',
      ptsSuffix: '+{pct}% pts',
      seedHeading: 'Deterministic sector seed',
      seedHeadingShort: 'Sector seed',
      random: 'Random',
      randomShort: 'Roll',
      link: 'Link',
      seedHint: 'The same seed generates identical bunkers, cracks, barrels, and spawn order.',
      repeatTutorial: 'Replay tutorial',
      quickTutorial: 'Quick tutorial',
      startCampaign: 'Start campaign',
      modeHeading: 'Expedition mode',
      modeCampaign: 'Campaign',
      modeEndless: 'Endless',
      modeTimeTrial: 'Time Trial',
      modeDriftChallenge: 'Drift',
      modeSlalom: 'Slalom',
      launchSelectedMode: 'Launch mode',
      achievementsHeading: 'Pilot milestones',
      unlockedCount: '{unlocked}/{total} unlocked',
      completed: 'Unlocked',
      pending: 'Locked',
      replaysHeading: 'Saved replays & ghost',
      replaysSavedCount: '{count}/5 saved',
      noReplaysWeb: 'No saved replays yet. After completing a run, press "Save & verify replay" to validate determinism and race your ghost.',
      noReplaysMobile: 'No saved replays yet. Finish a run or import an FR11- code.',
      legacyIncompatible: 'Legacy v{version} · Incompatible',
      verifiedTag: 'v11 · 0 divergences',
      divergenceTag: 'v11 · Div. tick {tick}',
      play: 'Play',
      view: 'Watch',
      ghostActive: 'Ghost active',
      enableGhost: 'Enable ghost',
      deleteReplayAria: 'Delete replay',
      lastExportedLabel: 'Last exported portable code (manual selection available)',
      importHeading: 'Import replay code (FR11-...)',
      importDesc: 'Validates v11 format, checksum, and re-simulates the run before saving it and activating its ghost.',
      importPlaceholder: 'Paste an FR11-... code here',
      importPlaceholderMobile: 'Paste FR11-... code',
      validateAndImport: 'Validate & import',
      importBtn: 'Import',
      controlsHeading: 'Controls, language & accessibility',
      optionsHeading: 'Options',
      controlsSubtitle: 'Locally saved preferences for language, touch controls, and reduced motion.',
      touchTitle: 'On-screen touch controls',
      touchDesc: 'Auto enables them on touchscreens or narrow viewports (< 900 px).',
      touchAuto: 'Auto',
      touchAlways: 'Always',
      touchOff: 'Hide',
      mutedAudio: 'Audio muted',
      reducedMotionTitle: 'Reduced motion',
      reducedMotionDesc: 'Softens camera shake, flashes, UI transitions, reactive zoom, and puddle ripples.',
      steerSensitivityTitle: 'Touch steering sensitivity',
      steerSensitivityDesc: 'Tunes stick response before deterministic replay input recording.',
      countersteerAssistTitle: 'Countersteer assist',
      countersteerAssistDesc: 'Soft touch assist when slip exceeds the optimal band (pre-replay).',
      legacyTag: 'Legacy v{version}',
    },
    contracts: {
      heading: 'Verified @arcadekernel/* contracts',
      subtitle: 'Status verified against registry.npmjs.org for the 9 packages previously named @tiny-aster/*.',
      inNpm: 'On npm',
      activeWeb: 'Active web',
      planned: 'Planned',
      blocked404: 'Blocked (404)',
      filterAll: 'All ({count})',
      filterActive: 'Active ({count})',
      filterPlanned: 'Planned ({count})',
      filterBlocked: 'Blocked ({count})',
      searchPlaceholder: 'Search package or API...',
      colPackage: 'Package',
      colVersion: 'npm version',
      colStatus: 'Status',
      colPhase: 'Phase',
      formerly: 'formerly {name}',
      noMatches: 'No contracts match your search.',
      previousName: 'Previous name: {name}',
      consumer: 'Consumer',
      verifiedExports: 'Verified exports',
      depsLabel: 'Dependencies / Peer dependencies',
      noDeps: 'no deps',
      noPeers: 'no peers',
      apisNow: 'APIs used right now',
      apisPlanned: 'Planned APIs (upcoming phases)',
      testsImpact: 'Required tests / Impact',
      recipesHeading: 'Active @arcadekernel/arcade-sound-kit recipes',
      colRecipe: 'Recipe',
      colCategory: 'Category',
      colHash: 'Hash',
      colValidation: 'Validation',
      valid: 'Valid',
      warnings: 'Warnings',
      eceHeading: 'Engine capability evolution (ECE-001 to ECE-006)',
      colId: 'ID',
      colCapability: 'Capability & package',
      colEvidenceProposal: 'Evidence & proposal',
      mobileHeading: 'Mobile core status',
      mobileMeta: 'Stored replays: {count} · Runtime: Hermes / Skia / Expo SDK',
      mobileStatusActive: 'Active',
      mobileItems: [
        {
          id: 'CORE-60HZ',
          title: 'Fixed 60 Hz simulation',
          detail: 'FractureSimulation and FractureLoopCoordinator run without DOM or React on the hot loop.',
        },
        {
          id: 'REPLAY-FR11',
          title: 'Deterministic v11 replays',
          detail: 'Pure Base64URL encoding (encoding.ts) and quantized inputs (inputFusion.ts).',
        },
        {
          id: 'RENDER-SKIA',
          title: 'GPU Skia rendering',
          detail: 'Shared adaptive camera (cameraMath.ts) and trail ribbon geometry (trailParity.ts).',
        },
        {
          id: 'STORAGE-ASYNC',
          title: 'Typed persistence',
          detail: 'AsyncStorage over AsyncKeyValueStorage with typed errors and schema sanitization.',
        },
        {
          id: 'AUDIO-WAV',
          title: 'Pre-rendered audio',
          detail: '{count} WAV tracks generated from FRACTURE_RECIPES (no wavefile on Hermes).',
        },
      ],
    },
    guide: {
      heading: 'Expedition guide',
      subtitle: 'Driving and turret controls, enemy telegraphs, and campaign structure.',
      controlsHeading: 'Controls',
      controls: [
        { keys: 'W / S or Up/Down arrows', desc: 'Accelerate, brake, and reverse (slower reverse speed)' },
        { keys: 'A / D or Left/Right arrows', desc: 'Steer chassis based on current speed' },
        { keys: 'Space', desc: 'Controlled drift: releases rear grip and charges turbo' },
        { keys: 'Shift', desc: 'Activate turbo: boosts speed and enables enemy ramming' },
        { keys: 'Mouse + left click', desc: 'Aim and fire the turret independently from the chassis' },
        { keys: 'Touch (left / right stick)', desc: 'Left stick drives; right stick aims and auto-fires' },
        { keys: 'Touch buttons', desc: 'Drift and Turbo with independent multitouch tracking' },
        { keys: 'P or Escape', desc: 'Pause or resume (auto-pauses when window loses focus)' },
        { keys: 'M', desc: 'Mute or unmute procedural audio' },
      ],
      enemiesHeading: 'Enemies & telegraphs',
      enemies: [
        {
          name: 'Swarm drone',
          signal: 'Fast triangular silhouette',
          desc: 'Flanks in packs to punish standing still. Best swept with the Rotary Cannon, Scattergun, or while drifting.',
        },
        {
          name: 'Pivot turret',
          signal: 'Amber dashed laser line',
          desc: 'Leads your path before firing a three-round burst. Use bunkers or pierce its sightline with the Arc Lance.',
        },
        {
          name: 'Hydraulic rammer',
          signal: 'Chevron charge lane on ground',
          desc: 'Brakes briefly before charging straight ahead. Drift aside to expose its flank.',
        },
        {
          name: 'Slag artillery',
          signal: 'Expanding ground ring',
          desc: 'Lobs slow mortars that force line changes and reward clearing the marked impact zone.',
        },
        {
          name: 'Slag miner',
          signal: 'Hexagonal chassis · dashed ring',
          desc: 'Drops armed proximity mines that detonate when approached or struck by gunfire and barrel chains.',
        },
        {
          name: 'Shock shield',
          signal: 'Thick metallic front arc',
          desc: 'Deflects standard frontal shots. Flank its rear core or punch through with Arc Lance, blasts, or Tesla Coil.',
        },
      ],
      campaignHeading: 'Campaign, biomes & bosses',
      campaignBullets: [
        '6-sector campaign + endless mode: Sectors 1–2 in Ochre Yard, 3–4 in Ash Foundry, and 5–6 in Industrial Salt Flat. Clearing sector 6 finishes the campaign with a victory screen and optional endless mode.',
        'Three sector bosses: Dredger Core Mk-III (S3), Slag Sovereign Mk-V (S6, twin laser and 3 destructible weak nodes), and Voltaic Warden K-9 (S9+ endless, rapid dashes and electrified zones).',
        'Five turret weapons: Rotary Cannon, piercing Arc Lance, Frag Mortar, Slag Scattergun, and Tesla Coil (chain arc bypassing front shields).',
        'Reactive barrels marked with an amber triangle detonate in chains when hit by shots or nearby blasts.',
      ],
      extraHeading: 'Tutorial, replays & accessibility',
      extraBullets: [
        'Launch the Quick Tutorial (4 steps) from the title screen or Garage to practice driving, drifting, firing, and barrel chains — skippable anytime.',
        'Every verified replay can be exported as a portable FR11-... code with strict checksum validation, or share seeds via ?seed=.',
        'Adaptive camera zoom and automatic minimap repositioning keep narrow screens clear of touch controls.',
        'Reduced motion (also respecting system preference) softens camera shake, flashes, transitions, and puddle ripples.',
      ],
      mobileSections: [
        {
          title: 'Twin-stick driving',
          items: [
            'Left stick: accelerates, brakes, and steers with arcade physics.',
            'Right stick: aims the turret independently and auto-fires past the threshold.',
            'Drift: loosens lateral grip, charges turbo, and triggers near-miss bonuses.',
            'Turbo: speed burst and ramming impact against drones.',
          ],
        },
        {
          title: 'Expedition loop',
          items: [
            'Clear each sector using explosive barrels and chain reactions.',
            'After clearing a sector, pick one of two tactical routes with modules and risk.',
            'Bosses feature phases, telegraphed lasers, and destructible weak nodes.',
          ],
        },
        {
          title: 'Parity & FR11 replays',
          items: [
            'Every run uses a fixed 60 Hz step and quantized inputs compatible with the Web build.',
            'Share FR11-... codes from the Garage to verify 0 divergences between mobile and desktop.',
            'Android Back pauses or resumes the run; backgrounding auto-pauses.',
          ],
        },
      ],
    },
    sim: {
      initialSector: 'Starting sector',
      training: 'Training',
      tutorialNotice1: 'Tutorial 1/4 · Drive across the arena',
      tutorialNotice2: 'Tutorial 2/4 · Hold Space while turning to drift',
      tutorialNotice3: 'Tutorial 3/4 · Shoot an orange barrel',
      tutorialNotice4: 'Tutorial 4/4 · Dodge the amber laser line',
      tutorialNoticeDone: 'Tutorial complete · Ready for campaign',
      step1Done: 'Step 1 complete',
      turboCharged: 'Turbo charged',
      chainActivated: 'Chain triggered',
      trainingDone: 'Training complete',
      endlessUnlocked: 'Endless mode unlocked · Choose route to sector 7',
      blocked: 'Blocked',
      stunned: 'STUNNED',
      graze: 'GRAZE',
      nearMiss: 'NEAR MISS',
      driftClean: 'CLEAN EXIT',
      driftPerfect: 'PERFECT EXIT',
      flowChain: 'FLOW x{count}',
      maneuverHandbrake: 'Handbrake Turn',
      maneuverPowerSlide: 'Power Slide',
      maneuverJTurn: 'J-Turn',
      maneuverCountersteer: 'Countersteer',
      maneuverSlalom: 'Slalom',
      maneuverDriftCancel: 'Drift Cancel',
      chainDetonation: 'Chain blast x{count}',
      barrelRam: 'Ram',
      barrelArc: 'Arc',
      barrelChain: 'Chain',
      sectorClearedChoose: 'Sector {sector} cleared · Choose route',
      bossIncoming: 'Boss: {name} · +{heal} hull',
      bossAlertNotice: 'Alert: {name} in sector',
      bossGeneric: 'Sector boss',
      nodeDestroyed: 'Node destroyed · Armor reduced',
      bossPhase2Notice: '{name} · Phase 2',
      bossPhase2Float: 'Phase 2 · {label}',
      bossPhase3Float: 'Phase 3 · Core exposed (+35% dmg)',
      bossPhase3Notice: '{name} · Critical overdrive',
      bossDefeatedFloat: '{name} dismantled · +{bonus}',
      bossDefeatedNotice: 'Boss neutralized · Sector cleared',
      integrityPickup: '+{value} integrity',
      turboPickup: '+{value} turbo',
      sectorNotice: '{biome} · Sector {sector}',
      sectorHealFloat: '{biome} · S{sector} · +{heal} hull',
      ghostLabel: 'GHOST',
      tutorialSteps: [
        {
          title: 'Driving & steering',
          instruction: 'Move and steer across the arena with WASD, arrows, or left joystick.',
        },
        {
          title: 'Drift & turbo charge',
          instruction: 'Hold Space (or Drift button) while steering to charge turbo.',
        },
        {
          title: 'Chain detonation',
          instruction: 'Aim and shoot an orange barrel to trigger a chain reaction.',
        },
        {
          title: 'Dodge a telegraphed attack',
          instruction: 'Avoid the hostile amber line or lane and keep your hull intact.',
        },
      ],
    },
    riskTiers: {
      Moderado: 'Moderate',
      Alto: 'High',
      Crítico: 'Critical',
    },
    hpLabels: {
      Óptimo: 'Optimal',
      Estable: 'Stable',
      Daño: 'Damaged',
      Crítico: 'Critical',
    },
    bossNames: {
      dredger_mk3: 'Dredger Core Mk-III',
      slag_sovereign: 'Slag Sovereign Mk-V',
      voltaic_guardian: 'Voltaic Warden K-9',
    },
    bossPhases: {
      dredger_mk3: ['Laser sweep', 'Perimeter barrage', 'Critical overdrive'],
      slag_sovereign: ['Twin sweep & nodes', 'Perimeter barrage', 'Critical overdrive'],
      voltaic_guardian: ['Electric dash', 'Chain discharges', 'Critical overdrive'],
    },
    chassis: {
      interceptor: {
        name: 'Interceptor K-4',
        role: 'Speed & agile drifting',
        description: 'Light chassis built to cut across firing lines in controlled drifts without losing momentum.',
      },
      siege: {
        name: 'Siege B-9',
        role: 'Heavy armor & ramming',
        description: 'Armored platform with double hull margin and crushing push against swarms.',
      },
      harpoon: {
        name: 'Harpoon V-2',
        role: 'Balance & drift turbo',
        description: 'Recovers turbo rapidly when chaining wide corners and punishes enemy flanks.',
      },
    },
    weapons: {
      cannon: {
        name: 'Scrap rotary cannon',
        shortName: 'Rotary cannon',
        role: 'High fire rate vs swarms',
        description: 'Sustained burst with moderate spread to clear drones and spark nearby barrels.',
      },
      rail: {
        name: 'Arc lance',
        shortName: 'Arc lance',
        role: 'Armor piercing',
        description: 'High-velocity electrical bolt that pierces multiple targets and cracks lined turrets.',
      },
      mortar: {
        name: 'Frag mortar',
        shortName: 'Mortar',
        role: 'Area control & chains',
        description: 'Heavy explosive shell built to trigger barrel chain reactions.',
      },
      scatter: {
        name: 'Slag scattergun',
        shortName: 'Scattergun',
        role: 'Close-range heavy spread',
        description: 'Fires 5 incandescent pellets in a tight cone with high knockback and lethal drift damage.',
      },
      tesla: {
        name: 'Tesla coil',
        shortName: 'Tesla',
        role: 'Chaining electric arc',
        description: 'Fires an instant arc jumping across up to 3 nearby hostiles or barrels, ignoring front shields.',
      },
    },
    biomes: {
      patio_ocre: {
        name: 'Ochre Yard',
        shortName: 'Ochre Yard',
        subtitle: 'Solarized concrete and golden haze',
        atmosphereLabel: 'Golden haze',
      },
      fundicion_ceniza: {
        name: 'Ash Foundry',
        shortName: 'Foundry',
        subtitle: 'Dark basalt and glowing slag',
        atmosphereLabel: 'Thermal vapor',
      },
      salar_industrial: {
        name: 'Industrial Salt Flat',
        shortName: 'Salt Flat',
        subtitle: 'Cold mineral crust and specular brine',
        atmosphereLabel: 'Mineral wind',
      },
    },
    modules: {
      overdrive_turbo: { name: 'Overdrive turbo', effect: '+12% turbo power and +40% recharge' },
      pierce_rounds: { name: 'Piercing rounds', effect: '+1 pierce per shot' },
      reactive_armor: { name: 'Reactive armor', effect: '-20% incoming damage' },
      blast_expander: { name: 'Blast expander', effect: '+28% mortar and barrel radius' },
      scrap_magnet: { name: 'Industrial magnet', effect: '+60% magnet range and +50% scrap' },
      rapid_loader: { name: 'Rapid loader', effect: '+22% fire rate' },
      drifter_core: { name: 'Drifter core', effect: '+28% drift turbo and +15% exit boost | -12% base grip' },
      ramrunner_rig: { name: 'Ramrunner rig', effect: '+45% ram and +35% barricade damage | -12% fire rate' },
      stormrunner_coil: { name: 'Stormrunner coil', effect: 'Blasts & chains spawn shock zones | -10% max hull' },
      mobile_gunner: { name: 'Mobile gunner', effect: '+25% fire rate while moving | -15% stationary damage' },
    },
    mutators: {
      fracture_hyper_drift: {
        name: 'Magnetic drift',
        description: '+25% turbo recharge while holding the chassis in controlled drift.',
      },
      fracture_plasma_pierce: {
        name: 'Arc cores',
        description: '+1 starting pierce on all turret weapons.',
      },
      fracture_overclock_enemies: {
        name: 'Overclocked hostiles',
        description: 'Enemies +18% speed and health. Bonus: +30% score.',
      },
      fracture_fragile_hull: {
        name: 'Lightened hull',
        description: '-20% max integrity, +15% top speed. Bonus: +25% score.',
      },
    },
    achievements: {
      first_run: {
        title: 'First expedition',
        description: 'Complete an expedition on any seed.',
      },
      chain_master: {
        title: 'Chain detonator',
        description: 'Chain 3 or more reactive barrels in a single run.',
      },
      boss_slayer: {
        title: 'Dredger breaker',
        description: 'Dismantle the Dredger Core Mk-III boss (sector 3).',
      },
      campaign_clear: {
        title: 'Campaign cleared',
        description: 'Defeat Slag Sovereign Mk-V in sector 6.',
      },
      all_biomes: {
        title: 'Industrial cartographer',
        description: 'Visit Ochre Yard, Ash Foundry, and Industrial Salt Flat.',
      },
      arsenal_master: {
        title: 'Advanced arsenal',
        description: 'Fight with both Slag Scattergun and Tesla Coil.',
      },
      apex_hunter: {
        title: 'Three-core hunter',
        description: 'Defeat Mk-III, Sovereign Mk-V, and Voltaic Warden K-9.',
      },
      verified_pilot: {
        title: 'Deterministic pilot',
        description: 'Verify a replay with 0 divergences or import a shared one.',
      },
    },
    riskRoutes: [
      { name: 'Mined shortcut', desc: 'Heavier enemy pressure in exchange for extra scrap and more reactive barrels.' },
      { name: 'Foundry battery', desc: 'Dense industrial corridor with reinforced waves and elevated loot.' },
      { name: 'Slag pit', desc: 'High risk with frequent detonations and superior tactical supplies.' },
    ],
    safeRoutes: [
      { name: 'Maintenance viaduct', desc: 'Controlled route with guaranteed hull repair and moderate density.' },
      { name: 'Drainage corridor', desc: 'Stable detour prioritizing structural recovery and sector module.' },
      { name: 'Loading deck', desc: 'Balanced advance with spaced barrels and contained attrition.' },
    ],
    contractTexts: {
      core: {
        owner: 'FRACTURE Simulation + Client',
        plannedApis: [
          'VehicleSteeringSystem (pending ECE-003)',
          'Multi-axis CompactInputFrame (mitigated via bitmask, pending ECE-002)',
          'GameDefinition / GameId (pending ECE-001)',
        ],
        impact: 'Critical — ECS core, events, determinism, verified replays, and pure simulation contract.',
        note: 'Published on npm@0.1.0. Uses World, EventBus, SeededRandom, createTrailComponent, deterministic replays, hashWorldSnapshot, and DivergenceDetector live.',
      },
      'gameplay-kit': {
        owner: 'FRACTURE Simulation + Juice Layer',
        plannedApis: ['CombatSystem', 'SpawnDirectorSystem', 'Solarized JuiceSpawner (ECE-005)'],
        impact: 'High — changes in HitStopSystem, MutatorRegistry, or combat helpers affect game feel and balance.',
        note: 'Published on npm@0.1.0. Single-owner hit-stop, chain detonations, bounce, magnet, lead prediction, and MutatorRegistry integrated.',
      },
      'renderer-canvas': {
        owner: 'Web Presentation',
        plannedApis: ['CanvasRenderer', 'CanvasBoxDrawer', 'CanvasCircleDrawer', 'CanvasPolygonDrawer'],
        impact: 'High on web — drift and turbo trail readability depends on drawTrailRibbon.',
        note: 'Published on npm@0.1.0. Vehicle and turbo trails draw through drawTrailRibbon and performance is measured with FrameTimeMeter.',
      },
      'arcade-sound-kit': {
        owner: 'FRACTURE Audio',
        plannedApis: ['racingPack / racingExtraPack offline WAV pipeline'],
        impact: 'Low-medium — recipe engine changes alter hashes and acoustic output.',
        note: 'Published on npm@0.1.0. All shot, blast, chain, alert, drift, and pickup recipes validate and render live with renderFinal().',
      },
      games: {
        owner: 'ArcadeGames Monorepo',
        version: 'Unpublished',
        exports: ['(not reachable on public npm)'],
        plannedApis: ['ADR-015 headless FractureGame pattern and Fracture* prefixed exports'],
        impact: 'High for monorepo integration — HTTP 404 on registry.npmjs.org when checking @arcadekernel scope.',
        note: 'Only package out of 9 returning HTTP 404 on npmjs.org. Still internal to xavirodriguez/ArcadeGames.',
      },
      'renderer-skia': {
        owner: 'Mobile Presentation',
        plannedApis: ['SkiaRenderer', 'SkiaShapeDrawers', 'SkiaSpriteDrawer', 'SkiaTrailDrawer (ECE-004)'],
        impact: 'High on mobile — requires @shopify/react-native-skia peer and trail parity (ECE-004).',
        note: 'Published on npm@0.1.0. Not installed in this web environment to avoid native Skia dependencies.',
      },
      network: {
        owner: 'FRACTURE Networking',
        plannedApis: ['InputRingBuffer', 'InputSerializer', 'PredictionBuffer', 'InterpolationSystem'],
        impact: 'High for co-op — already declares @arcadekernel/core in dependencies (improvement over @tiny-aster).',
        note: 'Published on npm@0.1.0. Reserved for co-op phase after solving ECE-002 (multi-axis twin-stick input).',
      },
      'network-colyseus': {
        owner: 'FRACTURE Networking + server/',
        plannedApis: ['ColyseusTransport', 'FractureRoom extends BaseRoom'],
        impact: 'High for co-op — requires active Colyseus server and @colyseus/sdk peer.',
        note: 'Published on npm@0.1.0. No authoritative multiplayer server in this single-player phase.',
      },
      'react-native': {
        owner: 'Mobile Host',
        plannedApis: ['useGameLoop', 'useWorld', 'useGame', 'ExpoAudioPlayer'],
        impact: 'Medium — focused on Expo/RN host and twin-stick touch controls.',
        note: 'Published on npm@0.1.0. Not directly applicable in the Vite web client.',
      },
    },
    eceTexts: {
      'ECE-001': {
        title: 'Extensible GameId registry',
        classification: 'Insufficient API',
        status: 'Detected',
        evidence: 'GameId enumerates 10 fixed games without "fracture".',
        proposal: 'Add "fracture" or enable backwards-compatible extensible registration in GameDefinitionRegistry.',
      },
      'ECE-002': {
        title: 'Multi-axis CompactInputFrame (twin-stick)',
        classification: 'Insufficient API',
        status: 'Partially mitigated',
        evidence: 'CompactInputFrame.a only allows 2 axes [number, number], insufficient for drive + aim.',
        proposal: 'FRACTURE packs steering/actions into bitmask b and aim into a=[aimX,aimY] for verified replays; native 4-axis analog support still pending.',
      },
      'ECE-003': {
        title: 'Drift, reverse & turbo physics in VehicleSteeringSystem',
        classification: 'Insufficient API',
        status: 'Partially mitigated',
        evidence: 'VehicleSteeringSystem turns even while stationary, without damping vLong or exposing slipAngle/isDrifting.',
        proposal: 'FRACTURE uses temporary custom arcade physics (speed-based turn, slow reverse, drift, turbo) until the base system evolves.',
      },
      'ECE-004': {
        title: 'Skia trail parity (SkiaTrailDrawer)',
        classification: 'Missing feature',
        status: 'Partially mitigated',
        evidence: 'renderer-canvas exports drawTrailRibbon; renderer-skia lacks an equivalent drawer.',
        proposal: 'FRACTURE extracts pure trail geometry in src/fracture/trailParity.ts (buildTrailRibbonGeometry) compatible with TrailComponent; native SkiaTrailDrawer integration pending in Expo/RN.',
      },
      'ECE-005': {
        title: 'Extensible visual profile for solarized VFX',
        classification: 'Insufficient API',
        status: 'Partially mitigated',
        evidence: 'VFXVisualProfileId is limited to "arcade-neon" | "sumi-e".',
        proposal: 'Uses createVisualTheme() for solarized tokens in this prototype; opening the registry in JuiceSpawner is pending.',
      },
      'ECE-006': {
        title: 'Cross-platform persistence adapter',
        classification: 'Missing feature',
        status: 'Under analysis',
        evidence: 'No @arcadekernel/persistence package exists on npm or in the audited monorepo.',
        proposal: 'Evaluate a lightweight versioned StorageAdapter with Zod schema over localStorage/AsyncStorage.',
      },
    },
    cosmetics: {
      heading: 'Customization',
      subtitle: 'Visual-only finishes unlocked directly with total scrap.',
      scrapBalance: 'Available scrap · {scrap}',
      categories: {
        livery: 'Liveries',
        trail: 'Trails',
        reticle: 'Reticles',
      },
      buy: 'Buy',
      equip: 'Equip',
      equipped: 'Equipped',
      owned: 'Owned',
      freeLabel: 'Base',
      priceScrap: '{price} scrap',
      needScrap: 'Need {missing} more scrap',
      saveFailed: 'Could not save cosmetic selection.',
      items: {
        industrial: { name: 'Industrial base', note: 'Light standard chassis with orange accent' },
        amber_oxide: { name: 'Amber oxide', note: 'Quarry-baked bronze and warm steel plates' },
        voltaic_frost: { name: 'Voltaic frost', note: 'Cool substation coat with cyan trim' },
        charcoal_night: { name: 'Charcoal night', note: 'Matte dark steel with crimson highlights' },
        tactical_rubber: { name: 'Tactical rubber', note: 'Restrained tread marks and amber spark' },
        solar_ember: { name: 'Solar ember', note: 'Warm incandescent drift and boost trail' },
        cyan_arc: { name: 'Cyan arc', note: 'Ionized drift streaks and turbo core' },
        acid_emerald: { name: 'Acid emerald', note: 'High-visibility reactive emerald wake' },
        standard: { name: 'Standard reticle', note: 'Balanced tactical orange aim ring' },
        industrial_cross: { name: 'Industrial cross', note: 'Fine-axis amber crosshair frame' },
        cyan_diamond: { name: 'Cyan diamond', note: 'Electric diamond pips for precision aim' },
        mortar_ring: { name: 'Mortar ring', note: 'Segmented wide-read emerald collar' },
      },
    },
    weather: {
      warningNotice: 'Weather alert · {name}',
      warningTag: 'WARN',
      activeTag: 'ACTIVE',
      clearingTag: 'CLEARING',
      sandstorm: { name: 'Sandstorm', hint: '+12% mild drag' },
      crosswind: { name: 'Crosswind', hint: 'Mass-scaled push' },
      rain: { name: 'Rain', hint: 'Reduced corner grip' },
    },
    synergies: {
      badgeLabel: 'Synergy',
      completesPrefix: 'Completes synergy · {name}',
      activeHeading: 'Active synergies',
      unlockedNotice: 'Synergy unlocked · {name}',
      voltaic_drift: {
        name: 'Voltaic drift',
        effect: 'Clean drift exits leave a short electric pulse behind',
      },
      overcharged_ram: {
        name: 'Overcharged ram',
        effect: 'Turbo ramming emits a short knockback shockwave',
      },
      scrap_storm: {
        name: 'Scrap storm',
        effect: 'Every 3rd shot at high speed gains +1 pierce',
      },
      storm_magnet: {
        name: 'Storm magnet',
        effect: 'Electric zones pull scrap and slow small enemies',
      },
    },
    narrative: {
      archiveHeading: 'Archive',
      archiveSubtitle: 'Quarantine logs, valley factions, and the last voice Vela could not stop chasing.',
      tabs: {
        story: 'Scenes',
        chapters: 'Chapters',
        operations: 'Operations',
        factions: 'Factions',
        logs: 'Logs',
        relics: 'Relics',
        consequences: 'Consequences',
        dilemma: 'Dilemma',
      },
      protagonistName: 'Vela',
      protagonistRole: 'Former convoy escort · independent salvager',
      protagonistMotivation:
        'A broken voice fragment on the Salt Basin frequency has been calling Vela’s name for a year. She is not returning only for scrap.',
      mysteryLabel: 'Central mystery',
      mysteryQuestion:
        'What really happened when the Salt Basin gate closed a year ago, and who keeps the line alive?',
      regionalMysteryLabel: 'Regional mystery',
      progressChapters: '{count}/{total} chapters',
      progressLogs: '{count}/{total} logs',
      chapterUnlocked: 'Open',
      chapterLocked: 'Locked',
      logLocked: 'Encrypted log awaiting recovery',
      logGroupFaction: 'Faction logs',
      standings: {
        hostile: 'Hostile',
        cautious: 'Cautious',
        neutral: 'Neutral',
        allied: 'Allied',
      },
      reputationLabel: 'Standing',
      philosophyLabel: 'Philosophy',
      interestLabel: 'Interest',
      tensionLabel: 'Moral cost',
      lastDecisionLabel: 'Last decision',
      noDecisionYet: 'No recorded contact',
      noPendingDilemma: 'No pending dilemmas. Resolve a sector event or defeat a boss.',
      dilemmaPromptLabel: 'Pending faction decision',
      dilemmaResolvedNote: 'Decision logged in archive',
      dilemmaSaveFailed: 'Could not save decision. Try again.',
      radioDismiss: 'Close',
      radioTag: 'Radio',
      replayMutedNote: 'Replays do not unlock story progress or reputation.',
      epilogueHeading: 'Shift status · {faction}',
      chapters: {
        chapter_1: {
          title: '1. The Voice',
          summary: 'In Ochre Yard, a broken fragment comes through: “Vela… [noise]… the door.” Vela hides from Sora that it was Ilan’s voice.',
          unlockHint: 'Finish or fall in an expedition in Ochre Yard',
        },
        chapter_2: {
          title: '2. The Route — The Price',
          summary: 'Maren offers a fast shortcut if Vela dismantles a secondary valve protecting the water pump where Sora’s mother works.',
          unlockHint: 'Resolve a sector event or reach sector 2',
        },
        chapter_3: {
          title: '3. The Furnace',
          summary: 'Ash Foundry manufactures filters and rations to keep Ilan alive. K-9 sustained him inside. Kael knew.',
          unlockHint: 'Enter Ash Foundry or resolve the valve in Chapter 2',
        },
        chapter_4: {
          title: '4. The Log',
          summary: 'K-9 shows the manual closure log from a year ago. Vela lacked K-9’s key to seal the line; she only shut the gate.',
          unlockHint: 'Visit Salt Basin or gather 4 field logs',
        },
        chapter_5: {
          title: '5. The Key',
          summary: 'The full transmission arrives clear. Ilan is scared and wants to come home, yet begs not to open the door.',
          unlockHint: 'Defeat 2 distinct bosses or resolve 3 dilemmas',
        },
        chapter_6: {
          title: '6. The Turn',
          summary: 'Holding K-9’s key, Vela chooses first whether to confess to Ilan, then whether to open the door or seal the line for good.',
          unlockHint: 'Defeat all 3 distinct bosses or complete the campaign',
        },
      },
      factions: {
        directorate: {
          name: 'The Directorate',
          philosophy: 'Order and control',
          interest: 'Maintain the industrial quarantine and control valley corridors.',
          tension: 'Closed entire lanes without explaining the real hazard.',
        },
        iron_nomads: {
          name: 'Iron Nomads',
          philosophy: 'Freedom and survival',
          interest: 'Keep trade routes, water lines, and evacuation corridors open.',
          tension: 'To move faster, they sometimes strip secondary safeguards.',
        },
        salvagers_union: {
          name: 'Salvagers Union',
          philosophy: 'Tech recovery',
          interest: 'Pull filters, cores, and schematics from the industrial network.',
          tension: 'Dismantles live hardware before understanding what it held together.',
        },
        remnants: {
          name: 'The Remnants',
          philosophy: 'Preservation',
          interest: 'Guard evacuation records and the memory of what happened.',
          tension: 'Keeps silences that arrive too late for the living.',
        },
      },
      regionalMysteries: {
        patio_ocre: 'Why is someone still transmitting from inside after the official evacuation?',
        fundicion_ceniza: 'Who keeps ordering filters and rations from Ash Foundry, and why did Kael hide it?',
        salar_industrial: 'What does K-9 guard behind the Salt Basin gate, and why does it keep the line running?',
      },
      logs: {
        patio_manifest: {
          title: 'Manifest 04-B',
          body: 'Three days past the official evacuation, the south lane still logged crates of filters and water.',
        },
        patio_convoy_ping: {
          title: 'Beacon loop',
          body: 'An unmarked convoy asks clearance on the north lane. The same carrier clips every sentence.',
        },
        patio_dredger_box: {
          title: 'Mk-III black box',
          body: 'The dredger kept working under quarantine protocol. The fate of the rest of Vela’s squad remains unconfirmed.',
        },
        foundry_ignition: {
          title: 'Ignition log',
          body: 'The furnaces are not forging for war: they turn out breathable filters and sealed rations on a steady schedule.',
        },
        foundry_armor_order: {
          title: 'Supply order',
          body: 'Shield plates reinforce conduits against Salt Basin discharges. Kael signed the last shipment with no note.',
        },
        foundry_sovereign_tape: {
          title: 'Furnace tape',
          body: '“The furnace only stays lit because someone inside needs to breathe. The rest is your problem.”',
        },
        salt_carrier_wave: {
          title: 'K-9 carrier wave',
          body: 'The basin frequency repeats a broken message from inside. Noise filtering only lets the word “door” through.',
        },
        salt_quarantine_seal: {
          title: 'Quarantine protocol',
          body: 'The Fracture was declared an evacuation to cover up an internal protocol against an industrial chain reaction.',
        },
        salt_master_archive: {
          title: 'Closure log',
          body: 'A year ago the gate was closed manually without K-9’s key. The line stayed intact; whoever was inside stayed isolated.',
        },
        fac_directorate_memo: {
          title: 'Containment memo',
          body: 'Directorate authorizes closing outer roads even when whole corridors remain without full evacuation.',
        },
        fac_nomads_chart: {
          title: 'Grey route chart',
          body: 'Iron Nomads mapped a dry perimeter bypass that skips sensors and leaves the water pumps intact.',
        },
        fac_salvagers_spec: {
          title: 'Filter schematic',
          body: 'Salvagers Union logged the circuit diverting furnace power to the Salt Basin air filters.',
        },
        fac_remnants_oath: {
          title: 'Oath of ash',
          body: 'The Remnants preserve intact records, including the manual closures nobody wanted to sign.',
        },
      },
      dilemmas: {
        dilemma_first_event: {
          title: 'Intercepted manifest',
          prompt: 'The convoy carried evacuation lanes. Two factions demand the drive before the signal fades.',
          options: [
            {
              label: 'Hand to The Directorate',
              consequence: '+25 Directorate · -10 Iron Nomads · exclusive log',
            },
            {
              label: 'Leak to Iron Nomads',
              consequence: '+25 Iron Nomads · -10 Directorate · exclusive log',
            },
          ],
        },
        dilemma_dredger_box: {
          title: 'Dredger black box',
          prompt: 'The Mk-III core stores supply records alongside unresolved leads on Vela’s squad.',
          options: [
            {
              label: 'Sell to Salvagers Union',
              consequence: '+25 Salvagers Union · -10 The Remnants · exclusive log',
            },
            {
              label: 'Entrust to The Remnants',
              consequence: '+25 The Remnants · -10 Salvagers Union · exclusive log',
            },
          ],
        },
        dilemma_sovereign_ledger: {
          title: 'Foundry ledger',
          prompt: 'The filter lists can open evacuation routes or speed up dismantling secondary valves.',
          options: [
            {
              label: 'Share with Iron Nomads',
              consequence: '+22 Iron Nomads · -8 Directorate · exclusive log',
            },
            {
              label: 'Pass to Salvagers Union',
              consequence: '+22 Salvagers Union · -8 The Remnants · exclusive log',
            },
          ],
        },
        dilemma_salt_truth: {
          title: 'Evacuation ledger',
          prompt: 'With access to the line open, two factions want to manage evacuation corridors outside the Salt.',
          options: [
            {
              label: 'Grant control to Directorate',
              consequence: '+28 Directorate · -10 Iron Nomads · exclusive log',
            },
            {
              label: 'Preserve with The Remnants',
              consequence: '+28 The Remnants · -10 Salvagers Union · exclusive log',
            },
          ],
        },
      },
      bosses: {
        dredger_mk3: {
          speaker: 'Dredger Core Mk-III',
          preTitle: 'Quarantine directive · Ochre Yard',
          preLine: '“Perimeter under internal protocol. Nobody crosses toward the Foundry without clearance.”',
          postTitle: 'Black box recovered',
          postLine: '“Trail located: the last filter crates moved toward the furnaces before closure.”',
        },
        slag_sovereign: {
          speaker: 'Slag Sovereign Mk-V',
          preTitle: 'Foundry watch · Ash Foundry',
          preLine: '“This line does not stop. Someone has been pulling rations and filters here for a year.”',
          postTitle: 'Furnace tape',
          postLine: '“It was never for war. If you trigger a discharge, keep it off the valley towns.”',
        },
        voltaic_guardian: {
          speaker: 'Voltaic Warden K-9',
          preTitle: 'Line custodian · Salt Basin',
          preLine: '“Prior keyless closure logged. The line remains active. Present clearance.”',
          postTitle: 'Key released',
          postLine: '“You now hold the sealing key. You may open the gate or destroy the line.”',
        },
      },
      biomes: {
        fundicion_ceniza: {
          radioTitle: 'Foundry line',
          radioLine: '“The smelters are still hot. Not for weapons—filters and rations.”',
        },
        salar_industrial: {
          radioTitle: 'Salt carrier wave',
          radioLine: '“The carrier repeats Vela’s name. That is not a machine echo.”',
        },
      },
      event: {
        radioTitle: 'Route intercept',
        convoyIntercepted: '“Convoy secured. The factions shift corridors after your latest decision.”',
        convoyInterceptedAllied: '“Maren clears the lane. Iron Nomads hold the corridor open for evacuation.”',
        ambushCleared: '“Ambush cleared. Static still rides the sector repeaters.”',
        signalLost: '“The signal faded after the convoy passed, leaving a trace in the archive.”',
      },
      ending: {
        title: 'After the shift · Vela',
        awaitingTurn: 'You reached the gate with K-9’s key. Open Scenes in the Archive to take your turn.',
        directorate: 'Directorate reinforces the outer perimeter. Vela and Ilan’s fate is decided at the gate.',
        iron_nomads: 'Iron Nomads keep corridors open to evacuate part of the valley.',
        salvagers_union: 'Salvagers Union keeps the route furnaces and filters running.',
        remnants: 'The Remnants hold the full closure log.',
      },
      cast: {
        vela: { name: 'Vela', role: 'Salvager' },
        sora: { name: 'Sora', role: 'Radio operator' },
        brask: { name: 'Brask', role: 'Workshop chief' },
        maren: { name: 'Maren', role: 'Nomad contact' },
        kael: { name: 'Kael', role: 'Former pilot' },
        ilan: { name: 'Ilan', role: 'Voice behind the door' },
        k9: { name: 'K-9', role: 'Line custodian' },
        custodian: { name: 'K-9', role: 'Line custodian' },
      },
      opLabels: {
        heading: 'Narrative operations',
        active: 'Active',
        completed: 'Completed',
        select: 'Select',
        deselect: 'Clear',
        lockedPlaying: 'Locked during expedition',
        reward: '+{scrap} scrap · relic',
        noneActive: 'No active operation.',
      },
      operations: {
        op_last_convoy: {
          title: 'The Last Convoy',
          summary: 'Maren tracked a missing filter shipment across Ochre Yard right before its signal dropped.',
          steps: [
            'Resolve a sector event',
            'Scan or destroy a wreck/cache',
            'Clear the opening wave',
          ],
        },
        op_unsigned_fire: {
          title: 'Unsigned Fire',
          summary: 'Brask traced live relays keeping the filter furnaces lit with no official directive.',
          steps: [
            'Enter Ash Foundry',
            'Scan or destroy 2 relays or wrecks',
            'Face or defeat Slag Sovereign',
          ],
        },
        op_salt_echo: {
          title: 'Echoes Under Salt',
          summary: 'Kael recognizes that Salt Basin frequency. He still does not say why he stayed quiet.',
          steps: [
            'Enter Salt Basin',
            'Scan or destroy a warning beacon',
            'Resolve an event or face K-9',
          ],
        },
        op_dir_lockdown: {
          title: 'Sealed Dossier',
          summary: 'The Directorate grants priority clearance if you lock down the Ochre Yard logs.',
          steps: [
            'Resolve a sector event',
            'Inspect a wreck or black-box cache',
          ],
        },
        op_nom_convoy_corridor: {
          title: 'Basin Corridor',
          summary: 'Iron Nomads open evacuation transports when you protect the route convoy.',
          steps: [
            'Complete an evacuation convoy',
            'Clear an active wave',
          ],
        },
        op_sal_bypass_rig: {
          title: 'Filter Bridge',
          summary: 'Salvagers Union tunes valves and plating to soften core discharge surges.',
          steps: [
            'Enter Ash Foundry',
            'Weather a core discharge surge',
          ],
        },
        op_rem_signal_ledger: {
          title: 'Squad Frequency',
          summary: 'The Remnants recover old beacons to piece Vela’s transponder back together.',
          steps: [
            'Recover 2 transponder fragments',
            'Scan a beacon in Salt Basin',
          ],
        },
      },
      relicLabels: {
        radioTitle: 'Relic recovered',
        recovered: 'Recovered',
        locked: 'Missing',
        claim: 'Claim +{scrap}',
        claimed: 'Claimed',
        saveFailed: 'Could not claim relic reward.',
        propsCount: '{count} sites examined',
      },
      relics: {
        black_box: {
          name: 'Black box',
          lore: 'Cockpit tape logging filter and ration shipments heading deeper into the valley.',
          radioLine: '“Black box secured. Someone has been sending supplies inside for a year.”',
        },
        military_log: {
          name: 'Evacuation log',
          lore: 'Official order declaring the Fracture an evacuation while covering up the quarantine.',
          radioLine: '“Log extracted. The closure was announced as an evacuation before anyone warned the valley.”',
        },
        industrial_blueprint: {
          name: 'Valve schematic',
          lore: 'Wiring diagram for the secondary valve routing line rebounds away from the water pump.',
          radioLine: '“This circuit isn’t weapons tech. It protects the outer water pumps.”',
        },
        experimental_core: {
          name: 'Life-support core',
          lore: 'Stabilizer that kept K-9’s ventilation and air filters running inside.',
          radioLine: '“That core has been powering life support under Salt Basin.”',
        },
        unknown_tech: {
          name: 'Resonant module',
          lore: 'Unmarked radio assembly forwarding the clean carrier wave up to the surface.',
          radioLine: '“No faction stamped this. It only carries the voice from inside.”',
        },
      },
      flagLabels: {
        heading: 'Persistent consequences',
        noneActive: 'No permanent footprint recorded in the valley yet.',
        activeTag: 'Active',
        inactiveTag: 'Pending',
      },
      worldFlags: {
        convoy_disrupted: {
          title: 'Disrupted route',
          desc: 'Local convoys shift frequencies after your interception.',
        },
        foundry_sabotaged: {
          title: 'Tapped furnace',
          desc: 'Brask monitors the altered relays to trace filter and ration output.',
        },
        salt_beacon_decoded: {
          title: 'Decoded beacon',
          desc: 'The Salt Basin carrier lets more of the voice through the noise.',
        },
        dredger_cleared: {
          title: 'Yard cleared',
          desc: 'Dredger Mk-III no longer blocks the lane toward the furnaces.',
        },
        sovereign_fallen: {
          title: 'Furnace open',
          desc: 'Foundry filter and ration shipments are now exposed.',
        },
        warden_opened: {
          title: 'Gate opened',
          desc: 'Vela opened the gate to pull Ilan out. The full discharge hit the Lower Basin.',
        },
        line_sealed: {
          title: 'Line sealed',
          desc: 'Vela used K-9’s key to irreversibly destroy the discharge line.',
        },
        trusted_contact: {
          title: 'Trusted contact',
          desc: 'Maren relays direct warnings when corridor status changes.',
        },
      },
      props: {
        abandoned_wreck: {
          label: 'Abandoned wreck',
          scanLine: '“Chassis from an earlier escort. Fate of the rest of the squad remains unconfirmed.”',
          destroyLine: '“Loose scrap in the rust. Part of the log was lost.”',
        },
        signal_relay: {
          label: 'Signal relay',
          scanLine: '“Relay synced. The noise over the voice drops a little.”',
          destroyLine: '“Relay dropped. That corridor loses radio coverage.”',
        },
        warning_beacon: {
          label: 'Warning beacon',
          scanLine: '“Beacon read. It marks the boundary of the internal quarantine.”',
          destroyLine: '“Beacon silenced. Someone on the route will cross unwarned.”',
        },
        black_box_cache: {
          label: 'Black box cache',
          scanLine: '“Cache opened clean. Logs routed straight to the archive.”',
          destroyLine: '“Latch blown open. Part of the tape survived the hit.”',
        },
        valve_pump: {
          label: 'Water pump & secondary valve',
          scanLine: '“The valve keeps the Basin water pump shielded from surge rebound.”',
          destroyLine: '“Reinforced housing. It can only be dismantled by hand.”',
        },
      },
      episode: {
        heading: 'Episode {num}',
        intrigueTitle: 'Before launch',
        anticipationTitle: 'New lead on return',
        openQuestionLabel: 'Open question',
        openArchiveAction: 'Open Scenes',
        pendingDecisionHint: 'Decision waiting in Scenes',
        beats: {
          intrigue: 'Intrigue',
          discovery: 'Discovery',
          revelation: 'Revelation',
          anticipation: 'Anticipation',
        },
        outcomeVictory: 'You returned with the line open.',
        outcomeDefeat: 'You fell on the route, but the investigation moves forward.',
        openQuestions: {
          q_who_is_calling: {
            title: 'Who kept transmitting?',
            intrigueLine: 'The recording repeats “Vela… [noise]… the door.” Sora asks if you recognize the voice.',
            anticipationLine: 'The manifest logs a shipment dated after evacuation. Who is still inside?',
          },
          q_valve_price: {
            title: 'What does a faster route cost?',
            intrigueLine: 'Maren offers to strip the secondary valve to save time. The water pump relies on it.',
            anticipationLine: 'The fast route leaves the pump exposed. The detour costs time with Ilan.',
          },
          q_foundry_supplies: {
            title: 'Who is the Foundry feeding?',
            intrigueLine: 'The furnaces keep turning out filters and rations, not weapons. Someone picks them up.',
            anticipationLine: 'Kael knew Ilan was alive, yet refuses to say why he kept it hidden.',
          },
          q_who_closed_gate: {
            title: 'What does K-9’s log show?',
            intrigueLine: 'The gate did not fail on its own a year ago: someone closed it by hand.',
            anticipationLine: 'The log never used K-9’s key. The line stayed intact behind it.',
          },
          q_full_signal: {
            title: 'What does Ilan ask without static?',
            intrigueLine: 'The Salt Basin carrier is nearly clear. The full message still awaits.',
            anticipationLine: 'Ilan wants to come home and still begs not to open the door.',
          },
          q_after_the_turn: {
            title: 'And now, without lies?',
            intrigueLine: 'The shift is over. One broken radio sits on the bench.',
            anticipationLine: 'Things with Sora and the valley cannot go back to the start.',
          },
        },
      },
      evacuation: {
        heading: 'Valley status',
        levels: {
          minimal: 'Minimal',
          partial: 'Partial',
          broad: 'Broad',
        },
        valveLabel: 'Secondary valve',
        valveStates: {
          pending: 'Undecided',
          intact: 'Intact (detour)',
          dismantled: 'Dismantled',
        },
        pumpLabel: 'Water pump',
        pumpStates: {
          pendingIntact: 'Protected if the valve stays intact',
          pendingDismantled: 'Exposed if the valve is dismantled',
          openIntact: 'Mitigates part of the impact (cannot stop full discharge)',
          openDismantled: 'Exposed to full discharge',
          sealIntact: 'Absorbs the final rebound when sealing the line',
          sealDismantled: 'Exposed to the final rebound when sealing the line',
        },
        routeSupportLabel: 'Route support',
        routeSupport: {
          full: 'Open corridor',
          limited: 'Limited passage',
          none: 'No support',
        },
        convoyLabel: 'Convoys',
        convoyStates: {
          allied: 'Allied',
          neutral: 'Neutral',
          hostile: 'Hostile',
        },
        neverAllSavedNote: 'Opening the gate never saves everyone.',
      },
      scenes: {
        heading: 'Canon scenes',
        lockedHint: 'Progress through chapters to unlock this scene.',
        markRead: 'Mark as read',
        seenTag: 'Read',
        ch1: {
          title: 'Chapter 1 · The Voice',
          fragmentLine: '“Vela… [noise]… the door.”',
          soraPrompt: 'Sora: “Do you recognize that voice?”',
          velaLie: 'Vela: “No. Static.”',
          note: 'The broken fragment never asks unambiguously to open. Vela hides the truth from the very first minute.',
        },
        ch2: {
          title: 'Chapter 2 · The Route — The Price',
          marenOffer: 'Maren offers a fast shortcut through the secondary valve. It stabilizes the water pump where Sora’s mother works.',
          soraContext: 'Sora does not know her mother’s pump may be left exposed if the valve falls.',
          dismantleCostNote: 'Dismantle: keeps full personal time with Ilan; the pump is exposed in both endings.',
          detourCostNote: 'Detour: valve stays intact; costs personal memory time with Ilan (technical instructions arrive complete).',
          holdToDismantle: 'Hold to dismantle valve',
          holdingLabel: 'Dismantling…',
          holdHint: 'Hold the button or Space / Enter to confirm.',
          detourBtn: 'Refuse and take the detour',
          resolvedDismantled: 'Valve dismantled. The water pump is exposed in both endings.',
          resolvedDetour: 'Detour taken. Valve stays intact; personal memories with Ilan will be shorter.',
          valveDismantledTitle: 'Secondary valve dismantled',
          valveDismantledRadio: '“Done. The Basin pump just lost its secondary shield. Taking the fast route.”',
        },
        ch3: {
          title: 'Chapter 3 · The Furnace',
          summary: 'Ash Foundry makes filters and rations to keep Ilan alive. K-9 sustained him inside all year.',
          kaelNote: 'Kael knew Ilan was alive. Why he kept it hidden remains unanswered.',
        },
        ch4: {
          title: 'Chapter 4 · The Log',
          logLine: 'K-9 log: manual gate closure one year ago. K-9’s key was never used. The line stayed intact.',
          soraLieFound: 'Sora catches the first lie: “You said it was static.”',
          soraIfIntact: 'Sora checks the intact valve, looks up at Vela, and closes the log without adding another word.',
          soraIfDismantled: 'Sora reads the order for the dismantled valve. She does not shout; she picks up her helmet and walks outside.',
        },
        ch5: {
          title: 'Chapter 5 · The Key',
          fullMessage: '“Vela, no matter what happens, don’t let anyone open the door.”',
          ilanReason: '“I thought you were on the other side, trying to open it.”',
          memoryFull: 'Ilan is scared and wants to come home. He speaks slowly, recalling the years before the closure with you.',
          memoryFaded: 'Ilan is scared and wants to come home. The personal talk cuts short before goodbye.',
          techCompleteNote: 'Technical instructions for the shift arrive complete either way.',
        },
        ch6: {
          title: 'Chapter 6 · The Turn',
          rulesHeading: 'Physical rules before you choose',
          ruleDischarge: 'The line carries a periodic discharge and a manual cut requiring K-9’s key.',
          ruleManualCut: 'The manual cut only destroys the line with K-9’s key. A year ago Vela did not have it: she only shut the gate.',
          ruleValve: 'Valve intact: absorbs the weaker final rebound when sealing and mitigates part of opening. Dismantled: the pump is exposed in both endings.',
          ruleOpenVsSeal: 'Opening saves Ilan but releases the full discharge (never saves everyone). Sealing uses K-9’s key to destroy the line: kills Ilan with a weaker final rebound.',
          step1Label: '1 · Relationship with Ilan (zero gameplay penalty)',
          zeroPenaltyNote: 'Confessing or staying silent never changes scrap, time, evacuation, or survival.',
          confessBtn: 'Confess you closed the gate',
          silentBtn: 'Stay silent',
          confessedState: 'You confessed the truth before taking physical action.',
          silentState: 'You kept silent before taking physical action.',
          step2Label: '2 · Physical action (only two options)',
          step2Locked: 'Choose first whether to confess or stay silent.',
          openGateBtn: 'Open the door',
          sealLineBtn: 'Seal the line',
        },
      },
      endings: {
        open_confess: {
          title: 'Open + Confess',
          line: 'Ilan steps out knowing Vela locked him in. He does not hug her: he goes looking for Sora’s mother first.',
          summary: 'The door opened with Ilan knowing the full truth.',
          pumpNoteIntact: 'The intact valve mitigates part of the discharge, without stopping the full blast.',
          pumpNoteDismantled: 'With the valve dismantled, the water pump takes the full discharge.',
        },
        open_silent: {
          title: 'Open + Silent',
          line: 'Ilan hugs Vela believing she never stopped trying to get him out. Sora watches them and looks away.',
          summary: 'The door opened while keeping silent about the manual closure.',
          pumpNoteIntact: 'The intact valve mitigates part of the discharge, without stopping the full blast.',
          pumpNoteDismantled: 'With the valve dismantled, the water pump takes the full discharge.',
        },
        seal_confess: {
          title: 'Seal + Confess',
          line: '“Then you already know what it costs. Don’t make me ask you again.”',
          summary: 'The line was sealed with K-9’s key after the confession.',
          pumpNoteIntact: 'The intact valve absorbs the weaker final rebound.',
          pumpNoteDismantled: 'With the valve dismantled, the water pump takes the final rebound.',
        },
        seal_silent: {
          title: 'Seal + Silent',
          line: '“Thank you for coming back.” Vela does not answer.',
          summary: 'The line was sealed with K-9’s key in silence.',
          pumpNoteIntact: 'The intact valve absorbs the weaker final rebound.',
          pumpNoteDismantled: 'With the valve dismantled, the water pump takes the final rebound.',
        },
      },
      commonEpilogue: {
        title: 'Common epilogue · The Radio',
        setting: 'In the workshop, Sora and Vela repair a broken radio together in silence.',
        confessedLine: 'Sora sets down the soldering iron and asks Vela to tell her about Ilan.',
        silentLine: 'Sora keeps working without asking a single question.',
        markSeen: 'Close epilogue',
      },
      transponder: {
        label: 'Transponder',
        radioTitle: 'Transponder signal',
        signalTag: 'SIGNAL {pct}%',
        delayedTag: 'DEGRADED',
        fragmentsTag: '{count}/{total} FRAG',
        holdValveHint: 'Hold [E] or the button beside the pump to dismantle the valve',
        holdValveBtn: 'Dismantle valve',
        holdingValveBtn: 'Dismantling {pct}%',
        valveRemovedTag: 'VALVE DISMANTLED',
        valveIntactTag: 'VALVE INTACT',
        previewLines: [
          '“…[noise]…”',
          '“Vela… [noise]… the door.”',
          '“Vela… don’t let anyone… [noise]…”',
          '“Vela, no matter what happens… don’t let it open…”',
          '“Vela, no matter what happens, don’t let anyone open the door.”',
        ],
        fragments: {
          frag_static_echo: {
            label: 'Static echo',
            line: '“Vela… [noise]… the door.”',
            delayedLine: '“Vela… [long pause]… door…”',
          },
          frag_squad_callsign: {
            label: 'Faded callsign',
            line: '“…don’t… [breathing]… anyone…”',
            delayedLine: '“…the name… can’t place the… the door.”',
          },
          frag_foundry_stamp: {
            label: 'Supply stamp',
            line: '“…filter shipment to the Salt Basin… no matter what…”',
            delayedLine: '“…filters… [cough]… still holding the cut…”',
          },
          frag_full_warning: {
            label: 'Full message',
            line: '“Vela, no matter what happens, don’t let anyone open the door.”',
            delayedLine: '“Don’t let… the door. [silence] I can’t remember the rest of the photo.”',
          },
        },
      },
      discharge: {
        heading: 'Salt Core',
        warning: 'Charge pulse building',
        surge: 'Pipe discharge active',
        interrupted: 'Manual cut detected',
        interruptedTitle: 'Manual interruption',
        interruptedLine: '“Cut the return line… you have a few seconds.”',
        interruptedDelayedLine: '“[breathing] …cut it. Don’t know how many more.”',
      },
      k9Terminal: {
        heading: 'Diagnostic terminal · K-9',
        unitLine: 'Custody unit · Salt–Basin line',
        uptimeLabel: 'Operating hours',
        uptimeVal: '8,764 h',
        filtersLabel: 'Filters shipped to Salt Basin',
        filtersVal: '312 cartridges',
        priorCloseLabel: 'Prior closure (1 year ago)',
        priorCloseVal: 'KEYLESS · reversible',
        currentSealLabel: 'Seal with K-9 key',
        currentSealVal: 'IRREVERSIBLE · dead line',
        statusLabel: 'Gate status',
        statusOpen: 'OPEN',
        statusSealed: 'SEALED',
      },
      factionOpsHeading: 'Exclusive faction operations',
      endingsCanvas: {
        openCaptionIntact: 'Discharge runs down the Salt Basin. The secondary valve absorbs part of the shock on the pump.',
        openCaptionDismantled: 'Without the secondary valve, the Basin water pump takes the full discharge.',
        sealCaptionIntact: 'Contained blast. Ilan’s signal fades out while the valve absorbs the final rebound.',
        sealCaptionDismantled: 'Silence across the Salt Basin. Ilan’s signal dies and the final rebound hits the unprotected pump.',
        epilogueCaption: 'Early dawn workshop · Local radio repair',
        signalLostLabel: 'ILAN SIGNAL · LOST',
        pipePressureLabel: 'MAIN LINE · DISCHARGE',
        radioRepairLabel: 'LOCAL FREQUENCY · STABLE',
      },
      finale: {
        stageLabels: {
          K9_DEFEATED: 'K-9 neutralized',
          FINAL_CONVERSATION: 'Final conversation',
          CONFESS_OR_REMAIN_SILENT: 'Confession',
          OPEN_OR_SEAL: 'Gate',
          ENDING_SCENE: 'Outcome',
          EPILOGUE: 'Epilogue',
        },
        k9DefeatedTitle: 'K-9 stopped responding',
        k9DefeatedBody: 'The gate chamber is silent. The diagnostic terminal stays powered and the local radio still holds a weak carrier. Before touching the key, review what remains on record.',
        k9DefeatedCta: 'Open final conversation',
        finalConvTitle: 'The full record',
        finalConvBody: 'Last year’s closure was keyless and reversible. The seal requested now is permanent. On the same tape sits the full pre-evacuation message, and K-9’s real motive still does not appear in the logs.',
        finalConvCta: 'Continue to Ilan decision',
        confessTitle: 'Tell Ilan the truth',
        confessBody: 'This choice only changes your relationship and the epilogue. It never alters resources, time, faction reputation, or evacuation progress.',
        confessCta: 'Confess what happened',
        silentCta: 'Remain silent',
        confessZeroPenaltyNote: 'Zero penalty to simulation, resources, or factions.',
        gateTitle: 'The final gate',
        gateBody: 'Only two physical actions exist on the Salt–Basin line. Each leaves a different kind of damage and silence.',
        gateNoThirdWayNote: 'There is no third way and no consequence-free closure.',
        openCta: 'Open the gate',
        sealCta: 'Seal the line',
        endingTitle: 'Outcome recorded',
        endingContinueCta: 'Continue to epilogue',
        endingOutcomeLabels: {
          open_confess: 'Open · Confessed',
          open_silent: 'Open · Silent',
          seal_confess: 'Sealed · Confessed',
          seal_silent: 'Sealed · Silent',
        },
        evacuationSummaryLabel: 'Evacuation',
        pumpSummaryLabel: 'Secondary pump',
        pumpIntactLabel: 'Valve intact · shock buffered',
        pumpDismantledLabel: 'Valve dismantled · direct hit',
        epilogueTitle: 'Epilogue · Early dawn workshop',
        epilogueConfessText: 'Sora and Vela repair a local radio before sunrise. What was said about Ilan stays between them: there is no automatic forgiveness, only a weak new signal coming into tune.',
        epilogueSilentText: 'Sora and Vela repair a local radio before sunrise. They talk only about solder and frequencies; the silence about Ilan remains untouched between them.',
        epilogueCompleteCta: 'Finish campaign',
        commonEpilogueNote: 'Common epilogue: varies only by confession, never by dominant faction.',
        valveSourcePendingNote: 'The exact faction behind the valve order remains open in the record.',
      },
    },
  },
};

export function getMessages(locale: FractureLocale = activeLocale): FractureMessages {
  return MESSAGES[sanitizeLocale(locale)];
}

export function getLocalizedChassis(
  id: ChassisId,
  locale: FractureLocale = activeLocale,
): LocalizedChassisText {
  return getMessages(locale).chassis[id] ?? getMessages(locale).chassis.interceptor;
}

export function getLocalizedWeapon(
  id: WeaponId,
  locale: FractureLocale = activeLocale,
): LocalizedWeaponText {
  return getMessages(locale).weapons[id] ?? getMessages(locale).weapons.cannon;
}

export function getLocalizedBiome(
  id: BiomeId,
  locale: FractureLocale = activeLocale,
): LocalizedBiomeText {
  return getMessages(locale).biomes[id] ?? getMessages(locale).biomes.patio_ocre;
}

export function getLocalizedModule(
  id: SectorModuleId,
  locale: FractureLocale = activeLocale,
): LocalizedModuleText {
  return getMessages(locale).modules[id];
}

export function getLocalizedMutator(
  id: string,
  locale: FractureLocale = activeLocale,
): LocalizedMutatorText | undefined {
  return getMessages(locale).mutators[id];
}

export function getLocalizedAchievement(
  id: string,
  locale: FractureLocale = activeLocale,
): LocalizedAchievementText | undefined {
  return getMessages(locale).achievements[id];
}

export function getLocalizedBossName(
  kind: BossKind,
  locale: FractureLocale = activeLocale,
): string {
  return getMessages(locale).bossNames[kind];
}

export function getLocalizedBossPhaseLabel(
  kind: BossKind,
  phase: 1 | 2 | 3,
  locale: FractureLocale = activeLocale,
): string {
  return getMessages(locale).bossPhases[kind][phase - 1];
}

export function getLocalizedRiskTier(
  tier: RouteChoiceOption['riskTier'],
  locale: FractureLocale = activeLocale,
): string {
  return getMessages(locale).riskTiers[tier] ?? tier;
}

export function getLocalizedHpLabel(
  label: FractureHudSnapshot['hpLabel'],
  locale: FractureLocale = activeLocale,
): string {
  return getMessages(locale).hpLabels[label] ?? label;
}

export function getLocalizedContractText(
  id: string,
  locale: FractureLocale = activeLocale,
): LocalizedContractText | undefined {
  return getMessages(locale).contractTexts[id];
}

export function getLocalizedEceText(
  id: string,
  locale: FractureLocale = activeLocale,
): LocalizedEceText | undefined {
  return getMessages(locale).eceTexts[id];
}
