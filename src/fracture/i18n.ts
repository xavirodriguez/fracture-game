import type { BiomeId } from './biomes';
import type { BossKind, ChassisId, FractureHudSnapshot, RouteChoiceOption, SectorModuleId, WeaponId } from './types';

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
      saveCompactBtn: 'Gardar FR8',
      verifiedOk: 'Replay verificado · 0 diverxencias',
      divergenceAt: 'Diverxencia no tick {tick}',
      portableCodeLabel: 'Código portable de replay',
      savedCompactNotice: 'Replay gardado (modo compacto) e código FR8 xerado.',
      savedNotice: 'Replay gardado e código FR8 xerado.',
      codeLabel: 'Código de replay',
      copiedToClipboard: '{label} copiado ao portapapeis.',
      manualFieldReady: '{label} listo no campo de selección manual.',
      seedLinkCopied: 'Ligazón de semente {seed} copiada.',
      seedLinkReady: 'Ligazón lista: {url}',
      seedLinkCopyFail: 'Non se puido copiar a ligazón.',
      codeCopyFail: 'Non se puido copiar o código.',
      saveVerifyFail: 'Non se puido verificar o replay determinista desta partida.',
      saveStorageFail: 'Erro ao gardar o replay no almacenamento local.',
      saveOkMobile: 'Replay FR8 verificado e gardado.',
      importedVerified: 'Replay importado e verificado (0 diverxencias) · Semente {seed} · Pantasma activada.',
      importedDivergence: 'Replay importado con aviso de diverxencia no tick {tick}.',
      importedMobile: 'Replay {seed} importado ({status}).',
      importedUnverified: 'sen verificar',
      incompatiblePlay: 'Replay v{version} incompatible coa física e condución v8.',
      incompatibleExport: 'Replay v{version} incompatible coa exportación FR8.',
      replayLabelWeb: 'Semente {seed} · {score} pts · Hash {hash}',
      errEmpty: 'Introduce un código de replay válido.',
      errTooLarge: 'O código supera o tamaño máximo permitido.',
      errLegacyVersion: 'Este código pertence á versión {version} e non é compatible coa física e condución v8.',
      errBadFormat: 'Formato non válido. O código debe ser FR8-<datos>-<checksum>.',
      errBadChecksum: 'Código alterado ou corrupto: o checksum non coincide.',
      errDecodeFail: 'Non se puido decodificar a carga útil do replay.',
      errSchemaFail: 'O replay non cumpre o esquema de validación v8.',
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
      noReplaysMobile: 'Aínda non hai replays gardados. Remata unha expedición ou importa un código FR8-.',
      legacyIncompatible: 'Legado v{version} · Incompatible',
      verifiedTag: 'v8 · 0 diverxencias',
      divergenceTag: 'v8 · Div. tick {tick}',
      play: 'Reproducir',
      view: 'Ver',
      ghostActive: 'Pantasma activa',
      enableGhost: 'Activar pantasma',
      deleteReplayAria: 'Eliminar replay',
      lastExportedLabel: 'Último código portable exportado (selección manual dispoñible)',
      importHeading: 'Importar código de replay (FR8-...)',
      importDesc: 'Valida o formato v8, o checksum e volve simular a partida antes de gardala e activar a súa pantasma.',
      importPlaceholder: 'Pega aquí un código FR8-...',
      importPlaceholderMobile: 'Pega código FR8-...',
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
          id: 'REPLAY-FR8',
          title: 'Replays deterministas v8',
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
        'Cada replay verificado pode exportarse como código portable FR8-... con checksum e validación estrita, ou compartir a semente mediante ?seed=.',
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
          title: 'Paridade e replays FR8',
          items: [
            'Toda partida usa paso fixo de 60 Hz e entradas cuantizadas compatibles coa versión Web.',
            'Comparte códigos FR8-... desde o Garaxe para verificar 0 diverxencias entre móbil e escritorio.',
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
      saveCompactBtn: 'Save FR8',
      verifiedOk: 'Replay verified · 0 divergences',
      divergenceAt: 'Divergence at tick {tick}',
      portableCodeLabel: 'Portable replay code',
      savedCompactNotice: 'Replay saved (compact mode) and FR8 code generated.',
      savedNotice: 'Replay saved and FR8 code generated.',
      codeLabel: 'Replay code',
      copiedToClipboard: '{label} copied to clipboard.',
      manualFieldReady: '{label} ready in the manual selection field.',
      seedLinkCopied: 'Seed link {seed} copied.',
      seedLinkReady: 'Link ready: {url}',
      seedLinkCopyFail: 'Could not copy link.',
      codeCopyFail: 'Could not copy code.',
      saveVerifyFail: 'Could not verify the deterministic replay for this run.',
      saveStorageFail: 'Failed to save replay to local storage.',
      saveOkMobile: 'FR8 replay verified and saved.',
      importedVerified: 'Replay imported and verified (0 divergences) · Seed {seed} · Ghost enabled.',
      importedDivergence: 'Replay imported with divergence warning at tick {tick}.',
      importedMobile: 'Replay {seed} imported ({status}).',
      importedUnverified: 'unverified',
      incompatiblePlay: 'Replay v{version} is incompatible with v8 physics and driving.',
      incompatibleExport: 'Replay v{version} is incompatible with FR8 export.',
      replayLabelWeb: 'Seed {seed} · {score} pts · Hash {hash}',
      errEmpty: 'Enter a valid replay code.',
      errTooLarge: 'The code exceeds the maximum allowed length.',
      errLegacyVersion: 'This code belongs to version {version} and is incompatible with v8 physics and driving.',
      errBadFormat: 'Invalid format. Code must be FR8-<data>-<checksum>.',
      errBadChecksum: 'Tampered or corrupt code: checksum mismatch.',
      errDecodeFail: 'Could not decode replay payload.',
      errSchemaFail: 'Replay does not match the v8 validation schema.',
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
      noReplaysMobile: 'No saved replays yet. Finish a run or import an FR8- code.',
      legacyIncompatible: 'Legacy v{version} · Incompatible',
      verifiedTag: 'v8 · 0 divergences',
      divergenceTag: 'v8 · Div. tick {tick}',
      play: 'Play',
      view: 'Watch',
      ghostActive: 'Ghost active',
      enableGhost: 'Enable ghost',
      deleteReplayAria: 'Delete replay',
      lastExportedLabel: 'Last exported portable code (manual selection available)',
      importHeading: 'Import replay code (FR8-...)',
      importDesc: 'Validates v8 format, checksum, and re-simulates the run before saving it and activating its ghost.',
      importPlaceholder: 'Paste an FR8-... code here',
      importPlaceholderMobile: 'Paste FR8-... code',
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
          id: 'REPLAY-FR8',
          title: 'Deterministic v8 replays',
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
        'Every verified replay can be exported as a portable FR8-... code with strict checksum validation, or share seeds via ?seed=.',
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
          title: 'Parity & FR8 replays',
          items: [
            'Every run uses a fixed 60 Hz step and quantized inputs compatible with the Web build.',
            'Share FR8-... codes from the Garage to verify 0 divergences between mobile and desktop.',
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
