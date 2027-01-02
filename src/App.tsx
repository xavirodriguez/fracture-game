import { useCallback, useEffect, useRef, useState } from 'react';
import { CampaignFinaleOverlay } from './components/CampaignFinaleOverlay';
import { ContractsView } from './components/ContractsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageView } from './components/GarageView';
import { GuideView } from './components/GuideView';
import { PlayView } from './components/PlayView';
import { TopBar } from './components/TopBar';
import type { DeterministicReplayPlayer } from '@arcadekernel/core';
import { FractureAudioEngine } from './fracture/audio';
import { screenToWorldPoint } from './fracture/cameraMath';
import { equipCosmetic, getEquippedCosmetics, purchaseCosmetic } from './fracture/cosmetics';
import { FIXED_SIM_DT } from './fracture/gameLoop';
import {
  formatText,
  getIntlLocale,
  getMessages,
  sanitizeLocale,
  setCurrentLocale,
  type FractureLocale,
} from './fracture/i18n';
import { FractureLoopCoordinator } from './fracture/loopCoordinator';
import { I18nProvider } from './i18n/I18nContext';
import {
  createEmptyInput,
  createEmptyTouchState,
  fuseControlInput,
  resetTouchState,
  type TouchControlState,
} from './fracture/inputFusion';
import {
  createWebPlatformRuntime,
  mapEventToHaptic,
  type PlatformRuntime,
} from './fracture/platform';
import { reduceProgressForEvent } from './fracture/progressReducer';
import {
  FractureReplaySession,
  REPLAY_FORMAT_VERSION,
  buildSeedShareUrl,
  createReplayPlayer,
  deleteSavedReplay,
  encodeReplayCode,
  importReplayCode,
  loadSavedReplays,
  saveReplayEntry,
  type FractureReplayAdapter,
} from './fracture/replay';
import { FractureCanvasRenderer } from './fracture/renderer';
import { generateRandomSeed, sanitizeSeed } from './fracture/seed';
import { FractureSimulation } from './fracture/simulation';
import { FractureWebGL2Lighting } from './fracture/webglLighting';
import {
  advanceToConfessionChoice,
  advanceToEpilogue,
  beginFinalConversation,
  buildReplayFactionTerritory,
  claimRelicReward,
  completeCampaignFinaleState,
  computeEvacuationLevel,
  getNarrativeState,
  markCanonSceneSeen,
  markIntrigueShown,
  resolveConfessionChoice,
  resolveFinalGateChoice,
  resolveNarrativeDilemma,
  resolveTransmissionForEvent,
  resolveValveChoice,
  selectNarrativeOperation,
} from './fracture/narrative';
import { loadProgress, saveProgress } from './fracture/storage';
import type {
  AppView,
  ChassisId,
  ExpeditionMode,
  FinalGateChoice,
  FractureHudSnapshot,
  FractureInput,
  FractureStoredProgress,
  NarrativeTransmission,
  OperationId,
  RelicId,
  ReplayVerificationResult,
  SavedReplayEntry,
  TouchControlsMode,
  WeaponId,
} from './fracture/types';

function getInitialSeed(runtime: PlatformRuntime, fallbackSeed: string): string {
  const param = runtime.lifecycle.getInitialSeedParam();
  return param ? sanitizeSeed(param) : fallbackSeed;
}

export default function App() {
  const runtimeRef = useRef<PlatformRuntime | null>(null);
  if (!runtimeRef.current) {
    runtimeRef.current = createWebPlatformRuntime();
  }
  const runtime = runtimeRef.current;

  const [progress, setProgress] = useState<FractureStoredProgress>(() =>
    loadProgress(runtime.storage, runtime.lifecycle.prefersReducedMotion()),
  );
  const [savedReplays, setSavedReplays] = useState<SavedReplayEntry[]>(() =>
    loadSavedReplays(runtime.storage),
  );
  const [replayVerification, setReplayVerification] = useState<ReplayVerificationResult | null>(null);
  const [canSaveReplay, setCanSaveReplay] = useState<boolean>(false);
  const [exportedCode, setExportedCode] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [activeTransmission, setActiveTransmission] = useState<NarrativeTransmission | null>(null);
  const transmissionTimerRef = useRef<number | null>(null);
  const [activeView, setActiveView] = useState<AppView>('play');
  const [seedInput, setSeedInput] = useState<string>(() =>
    getInitialSeed(runtime, loadProgress(runtime.storage).lastSeed),
  );
  const [pbrEnabled, setPbrEnabled] = useState<boolean>(true);
  const [isTouchOrNarrow, setIsTouchOrNarrow] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches) || window.innerWidth < 900;
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<FractureSimulation | null>(null);
  const rendererRef = useRef<FractureCanvasRenderer | null>(null);
  const glLightingRef = useRef<FractureWebGL2Lighting | null>(null);
  const audioRef = useRef<FractureAudioEngine | null>(null);
  const replaySessionRef = useRef<FractureReplaySession>(new FractureReplaySession());
  const replayPlayerRef = useRef<DeterministicReplayPlayer | null>(null);
  const replayAdapterRef = useRef<FractureReplayAdapter | null>(null);
  const activeGhostRef = useRef<SavedReplayEntry | null>(null);
  const lastSavedReplayRef = useRef<SavedReplayEntry | null>(null);

  const activeLocale = sanitizeLocale(progress.locale);
  const progressRef = useRef<FractureStoredProgress>(progress);
  progressRef.current = progress;
  const localeRef = useRef<FractureLocale>(activeLocale);
  localeRef.current = activeLocale;
  setCurrentLocale(activeLocale);

  const steerErgonomicsRef = useRef({
    steerSensitivity: progress.steerSensitivity ?? 1.0,
    countersteerAssist: Boolean(progress.touchCountersteerAssist),
  });
  steerErgonomicsRef.current.steerSensitivity = progress.steerSensitivity ?? 1.0;
  steerErgonomicsRef.current.countersteerAssist = Boolean(progress.touchCountersteerAssist);

  if (!simRef.current) {
    const initialNarrative = getNarrativeState(progress);
    simRef.current = new FractureSimulation({
      seed: seedInput,
      chassisId: progress.selectedChassis,
      weaponId: progress.selectedWeapon,
      expeditionMode: 'campaign',
      activeMutators: progress.activeMutators,
      reducedMotion: progress.reducedMotion,
      bestScore: progress.bestScore,
      bestWave: progress.bestWave,
      muted: progress.muted,
      factionTerritory: buildReplayFactionTerritory(initialNarrative),
      transponderFragments: initialNarrative.transponderFragments,
    });
  }
  if (!rendererRef.current) {
    rendererRef.current = new FractureCanvasRenderer(() => runtime.clock.now());
  }
  if (!glLightingRef.current) {
    glLightingRef.current = new FractureWebGL2Lighting();
  }
  if (!audioRef.current) {
    audioRef.current = new FractureAudioEngine(progress.muted);
  }

  const [hud, setHud] = useState<FractureHudSnapshot>(() => simRef.current!.getHudSnapshot());

  const inputRef = useRef<FractureInput>(createEmptyInput());
  const keysRef = useRef<Set<string>>(new Set());
  const interactHeldRef = useRef<boolean>(false);
  const pointerScreenRef = useRef<{ x: number; y: number; down: boolean }>({ x: 640, y: 360, down: false });
  const touchInputRef = useRef<TouchControlState>(createEmptyTouchState());

  const showTouchControls =
    progress.touchMode === 'on' || (progress.touchMode === 'auto' && isTouchOrNarrow);

  const syncProgress = useCallback(
    (updater: (prev: FractureStoredProgress) => FractureStoredProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next, runtime.storage);
        return next;
      });
    },
    [runtime],
  );

  useEffect(() => {
    rendererRef.current?.setEquippedCosmetics(getEquippedCosmetics(progress));
  }, [progress.equippedCosmetics, progress.unlockedCosmetics]);

  const handlePurchaseCosmetic = useCallback(
    (id: string) => {
      const m = getMessages(localeRef.current).cosmetics;
      setProgress((prev) => {
        const res = purchaseCosmetic(prev, id);
        if (!res.ok) {
          if (res.reason === 'insufficient-scrap') {
            setShareFeedback({ ok: false, text: m.needScrap.replace('{missing}', '') });
          }
          return prev;
        }
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.saveFailed });
          return prev;
        }
        return res.progress;
      });
    },
    [runtime],
  );

  const handleEquipCosmetic = useCallback(
    (id: string) => {
      const m = getMessages(localeRef.current).cosmetics;
      setProgress((prev) => {
        const res = equipCosmetic(prev, id);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.saveFailed });
          return prev;
        }
        return res.progress;
      });
    },
    [runtime],
  );

  const activeTransmissionRef = useRef<NarrativeTransmission | null>(null);

  const dismissTransmission = useCallback(() => {
    if (transmissionTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(transmissionTimerRef.current);
      transmissionTimerRef.current = null;
    }
    activeTransmissionRef.current = null;
    setActiveTransmission(null);
  }, []);

  const showTransmission = useCallback((tx: NarrativeTransmission) => {
    const cur = activeTransmissionRef.current;
    if (cur && (cur.priority ?? 2) > (tx.priority ?? 2)) {
      return;
    }
    if (transmissionTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(transmissionTimerRef.current);
      transmissionTimerRef.current = null;
    }
    activeTransmissionRef.current = tx;
    setActiveTransmission(tx);
    if (typeof window !== 'undefined') {
      transmissionTimerRef.current = window.setTimeout(() => {
        activeTransmissionRef.current = null;
        setActiveTransmission(null);
        transmissionTimerRef.current = null;
      }, tx.durationMs);
    }
  }, []);

  const handleResolveDilemma = useCallback(
    (dilemmaId: string, optionIndex: 0 | 1) => {
      const m = getMessages(localeRef.current).narrative;
      setProgress((prev) => {
        const res = resolveNarrativeDilemma(prev, dilemmaId, optionIndex);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.dilemmaSaveFailed });
          return prev;
        }
        progressRef.current = res.progress;
        setShareFeedback({ ok: true, text: m.dilemmaResolvedNote });
        return res.progress;
      });
    },
    [runtime],
  );

  const handleSelectOperation = useCallback(
    (opId: OperationId | null) => {
      if (simRef.current?.phase === 'PLAYING') return;
      const m = getMessages(localeRef.current).narrative;
      setProgress((prev) => {
        const res = selectNarrativeOperation(prev, opId);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.dilemmaSaveFailed });
          return prev;
        }
        progressRef.current = res.progress;
        return res.progress;
      });
    },
    [runtime],
  );

  const handleClaimRelic = useCallback(
    (relicId: RelicId) => {
      const m = getMessages(localeRef.current).narrative;
      setProgress((prev) => {
        const res = claimRelicReward(prev, relicId);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.relicLabels.saveFailed });
          return prev;
        }
        progressRef.current = res.progress;
        setShareFeedback({ ok: true, text: `+${res.scrapAwarded}` });
        return res.progress;
      });
    },
    [runtime],
  );

  const handleResolveValveChoice = useCallback(
    (choice: 'dismantle' | 'detour') => {
      const m = getMessages(localeRef.current).narrative;
      setProgress((prev) => {
        const res = resolveValveChoice(prev, choice);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) {
          setShareFeedback({ ok: false, text: m.dilemmaSaveFailed });
          return prev;
        }
        progressRef.current = res.progress;
        return res.progress;
      });
    },
    [runtime],
  );

  const handleMarkSceneSeen = useCallback(
    (scene: 'chapter_4' | 'chapter_5' | 'common_epilogue') => {
      setProgress((prev) => {
        const next = markCanonSceneSeen(prev, scene);
        if (next === prev) return prev;
        const saved = saveProgress(next, runtime.storage);
        if (!saved.ok) return prev;
        progressRef.current = next;
        return next;
      });
    },
    [runtime],
  );

  const handleResolveConfession = useCallback(
    (confessed: boolean) => {
      setProgress((prev) => {
        const res = resolveConfessionChoice(prev, confessed);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) return prev;
        progressRef.current = res.progress;
        return res.progress;
      });
    },
    [runtime],
  );

  const handleResolveFinalGate = useCallback(
    (choice: FinalGateChoice) => {
      setProgress((prev) => {
        const res = resolveFinalGateChoice(prev, choice);
        if (!res.ok) return prev;
        const saved = saveProgress(res.progress, runtime.storage);
        if (!saved.ok) return prev;
        progressRef.current = res.progress;
        return res.progress;
      });
    },
    [runtime],
  );

  const handlePlayEndingAudio = useCallback((kind: 'open' | 'seal' | 'epilogue') => {
    void audioRef.current?.unlock().then(() => {
      audioRef.current?.playEndingSequence(kind);
    });
  }, []);

  const handleBeginFinalConversation = useCallback(() => {
    setProgress((prev) => {
      const res = beginFinalConversation(prev);
      if (!res.ok) return prev;
      const saved = saveProgress(res.progress, runtime.storage);
      if (!saved.ok) return prev;
      progressRef.current = res.progress;
      return res.progress;
    });
  }, [runtime]);

  const handleAdvanceToConfession = useCallback(() => {
    setProgress((prev) => {
      const res = advanceToConfessionChoice(prev);
      if (!res.ok) return prev;
      const saved = saveProgress(res.progress, runtime.storage);
      if (!saved.ok) return prev;
      progressRef.current = res.progress;
      return res.progress;
    });
  }, [runtime]);

  const handleAdvanceToEpilogue = useCallback(() => {
    setProgress((prev) => {
      const res = advanceToEpilogue(prev);
      if (!res.ok) return prev;
      const saved = saveProgress(res.progress, runtime.storage);
      if (!saved.ok) return prev;
      progressRef.current = res.progress;
      return res.progress;
    });
  }, [runtime]);

  const handleCompleteFinale = useCallback(() => {
    const res = completeCampaignFinaleState(progressRef.current);
    if (!res.ok) return;
    const saved = saveProgress(res.progress, runtime.storage);
    if (!saved.ok) return;
    progressRef.current = res.progress;
    setProgress(res.progress);
    const sim = simRef.current!;
    if (sim.completeCampaignFinale()) {
      setCanSaveReplay(sim.expeditionMode !== 'tutorial' && sim.simulationTick > 10);
      setHud(sim.getHudSnapshot());
    }
  }, [runtime]);

  const clearInputs = useCallback(() => {
    keysRef.current.clear();
    interactHeldRef.current = false;
    pointerScreenRef.current.down = false;
    resetTouchState(touchInputRef.current);
    inputRef.current.throttle = 0;
    inputRef.current.steer = 0;
    inputRef.current.drift = false;
    inputRef.current.turbo = false;
    inputRef.current.fire = false;
    inputRef.current.interact = false;
  }, []);

  const copyTextWithFallback = useCallback(
    (text: string, label: string) => {
      const m = getMessages(localeRef.current).replay;
      setExportedCode(text);
      const showFallback = () => {
        const msg = formatText(m.manualFieldReady, { label });
        setShareNotice(msg);
        setShareFeedback({ ok: true, text: msg });
      };
      void runtime.clipboard.writeText(text).then((ok) => {
        if (ok) {
          const msg = formatText(m.copiedToClipboard, { label });
          setShareNotice(msg);
          setShareFeedback({ ok: true, text: msg });
        } else {
          showFallback();
        }
      });
    },
    [runtime],
  );

  const startExpedition = useCallback((mode: ExpeditionMode = 'campaign') => {
    const sim = simRef.current!;
    const audio = audioRef.current!;
    const cleanSeed = sanitizeSeed(seedInput);
    setSeedInput(cleanSeed);
    syncProgress((p) => {
      const isNewWeapon = p.selectedWeapon === 'scatter' || p.selectedWeapon === 'tesla';
      const nextWeapons = isNewWeapon && !p.newWeaponsUsed.includes(p.selectedWeapon)
        ? [...p.newWeaponsUsed, p.selectedWeapon]
        : p.newWeaponsUsed;
      const nextBiomes = p.biomesVisited.includes('patio_ocre')
        ? p.biomesVisited
        : [...p.biomesVisited, 'patio_ocre' as const];
      const next = {
        ...p,
        lastSeed: cleanSeed,
        newWeaponsUsed: nextWeapons,
        biomesVisited: nextBiomes,
      };
      return mode === 'tutorial' ? next : markIntrigueShown(next);
    });

    replayPlayerRef.current = null;
    replayAdapterRef.current = null;
    lastSavedReplayRef.current = null;
    setReplayVerification(null);
    setExportedCode(null);
    setShareNotice(null);

    const matchingGhost =
      savedReplays.find((r) => r.id === progress.activeGhostId && r.seed === cleanSeed) ?? null;
    activeGhostRef.current = matchingGhost;

    void audio.unlock();
    clearInputs();
    const runNarrative = getNarrativeState(progress);
    const runOpts = {
      seed: cleanSeed,
      chassisId: progress.selectedChassis,
      weaponId: progress.selectedWeapon,
      expeditionMode: mode,
      activeMutators: progress.activeMutators,
      reducedMotion: progress.reducedMotion,
      bestScore: progress.bestScore,
      bestWave: progress.bestWave,
      muted: progress.muted,
      factionTerritory:
        mode === 'tutorial' ? undefined : buildReplayFactionTerritory(runNarrative),
      transponderFragments: mode === 'tutorial' ? [] : runNarrative.transponderFragments,
    };
    sim.resetRun(runOpts);
    sim.ghostActive = Boolean(matchingGhost);
    replaySessionRef.current.start(sim, runOpts);
    setCanSaveReplay(true);
    setActiveView('play');
    setHud(sim.getHudSnapshot());
    canvasRef.current?.focus();
  }, [clearInputs, progress, savedReplays, seedInput, syncProgress]);

  const startTutorial = useCallback(() => {
    const sim = simRef.current!;
    const audio = audioRef.current!;
    replayPlayerRef.current = null;
    replayAdapterRef.current = null;
    activeGhostRef.current = null;
    lastSavedReplayRef.current = null;
    setReplayVerification(null);
    setExportedCode(null);
    setShareNotice(null);
    setCanSaveReplay(false);
    void audio.unlock();
    clearInputs();
    sim.resetRun({
      seed: 'FR-TUTOR',
      chassisId: progress.selectedChassis,
      weaponId: progress.selectedWeapon,
      expeditionMode: 'tutorial',
      activeMutators: [],
      reducedMotion: progress.reducedMotion,
      bestScore: progress.bestScore,
      bestWave: progress.bestWave,
      muted: progress.muted,
    });
    sim.ghostActive = false;
    setActiveView('play');
    setHud(sim.getHudSnapshot());
    canvasRef.current?.focus();
  }, [clearInputs, progress]);

  const skipTutorial = useCallback(() => {
    startExpedition();
  }, [startExpedition]);

  const continueEndless = useCallback(() => {
    const sim = simRef.current!;
    if (sim.phase !== 'VICTORY') return;
    void audioRef.current?.unlock();
    clearInputs();
    sim.continueEndless();
    setReplayVerification(null);
    setExportedCode(null);
    setShareNotice(null);
    setCanSaveReplay(true);
    setHud(sim.getHudSnapshot());
    canvasRef.current?.focus();
  }, [clearInputs]);

  const togglePause = useCallback(() => {
    const sim = simRef.current!;
    if (sim.phase === 'PLAYING') {
      clearInputs();
      sim.setPhase('PAUSED');
      setHud(sim.getHudSnapshot());
    } else if (sim.phase === 'PAUSED' && !sim.campaignFinalePending) {
      void audioRef.current?.unlock();
      sim.setPhase('PLAYING');
      setHud(sim.getHudSnapshot());
      canvasRef.current?.focus();
    }
  }, [clearInputs]);

  const toggleMute = useCallback(() => {
    const nextMuted = !simRef.current!.muted;
    simRef.current!.muted = nextMuted;
    audioRef.current?.setMuted(nextMuted);
    syncProgress((p) => ({ ...p, muted: nextMuted }));
    setHud(simRef.current!.getHudSnapshot());
  }, [syncProgress]);

  const handleExitReplay = useCallback(() => {
    const sim = simRef.current!;
    replayPlayerRef.current = null;
    replayAdapterRef.current = null;
    sim.replayProgress = 0;
    sim.replayLabel = '';
    sim.replaySpeed = 1;
    sim.resetRun({
      seed: sanitizeSeed(seedInput),
      chassisId: progress.selectedChassis,
      weaponId: progress.selectedWeapon,
      activeMutators: progress.activeMutators,
      reducedMotion: progress.reducedMotion,
      bestScore: progress.bestScore,
      bestWave: progress.bestWave,
      muted: progress.muted,
    });
    sim.setPhase('TITLE_MENU');
    sim.ghostActive = Boolean(
      savedReplays.find((r) => r.id === progress.activeGhostId && r.seed === sanitizeSeed(seedInput)),
    );
    setCanSaveReplay(false);
    setReplayVerification(null);
    setHud(sim.getHudSnapshot());
  }, [progress, savedReplays, seedInput]);

  const handleSelectView = useCallback((view: AppView) => {
    const sim = simRef.current!;
    if (view !== 'play' && sim.phase === 'PLAYING') {
      clearInputs();
      sim.setPhase('PAUSED');
    } else if (view !== 'play' && sim.phase === 'REPLAY') {
      handleExitReplay();
    }
    setActiveView(view);
    setHud(sim.getHudSnapshot());
  }, [clearInputs, handleExitReplay]);

  const handlePrimaryAction = useCallback(() => {
    const sim = simRef.current!;
    if (activeView === 'play' && sim.phase === 'CHOICE') {
      return;
    }
    if (activeView === 'play' && sim.phase === 'REPLAY') {
      handleExitReplay();
      return;
    }
    if (activeView === 'play' && (sim.phase === 'PLAYING' || sim.phase === 'PAUSED')) {
      togglePause();
    } else {
      startExpedition();
    }
  }, [activeView, handleExitReplay, startExpedition, togglePause]);

  const handleSelectRoute = useCallback((choiceId: string) => {
    const sim = simRef.current!;
    const idx = sim.routeChoices.findIndex((c) => c.id === choiceId);
    if (idx >= 0) {
      replaySessionRef.current.recordRouteChoice(sim.simulationTick, idx);
    }
    void audioRef.current?.unlock();
    clearInputs();
    sim.selectRoute(choiceId);
    setHud(sim.getHudSnapshot());
    canvasRef.current?.focus();
  }, [clearInputs]);

  const handleSaveReplay = useCallback(() => {
    const sim = simRef.current!;
    if (!replaySessionRef.current.hasData() || sim.expeditionMode === 'tutorial') return;
    const compiled = replaySessionRef.current.compileAndVerify(sim);
    if (!compiled) return;
    const saved = saveReplayEntry(compiled.entry, runtime.storage);
    setSavedReplays(saved.entries);
    if (saved.outcome === 'failed') {
      console.warn('[fracture:app] Replay could not be persisted.', saved.error, saved.detail);
      return;
    }
    lastSavedReplayRef.current = compiled.entry;
    setReplayVerification(compiled.result);
    setCanSaveReplay(false);
    const code = encodeReplayCode(compiled.entry);
    setExportedCode(code);
    const m = getMessages(localeRef.current).replay;
    setShareNotice(
      saved.outcome === 'saved-compact'
        ? m.savedCompactNotice
        : m.savedNotice,
    );
    if (compiled.result.verified) {
      syncProgress((p) => ({
        ...p,
        verifiedReplaysCount: p.verifiedReplaysCount + 1,
        activeGhostId: p.activeGhostId ?? compiled.entry.id,
      }));
    }
  }, [runtime, syncProgress]);

  const handleExportLastReplayCode = useCallback(() => {
    const target =
      lastSavedReplayRef.current ?? savedReplays.find((r) => r.version === REPLAY_FORMAT_VERSION);
    if (!target || target.version !== REPLAY_FORMAT_VERSION) return;
    const code = encodeReplayCode(target);
    copyTextWithFallback(code, getMessages(localeRef.current).replay.codeLabel);
  }, [copyTextWithFallback, savedReplays]);

  const handleExportReplayCode = useCallback((id: string) => {
    const target = savedReplays.find((r) => r.id === id);
    if (!target || target.version !== REPLAY_FORMAT_VERSION) return;
    const code = encodeReplayCode(target);
    copyTextWithFallback(code, getMessages(localeRef.current).replay.codeLabel);
  }, [copyTextWithFallback, savedReplays]);

  const handleImportReplayCode = useCallback((raw: string): boolean => {
    const m = getMessages(localeRef.current).replay;
    const result = importReplayCode(raw);
    if (!result.ok) {
      setShareFeedback({ ok: false, text: result.error });
      return false;
    }
    const saved = saveReplayEntry(result.entry, runtime.storage);
    setSavedReplays(saved.entries);
    if (saved.outcome === 'failed') {
      console.warn('[fracture:app] Imported replay could not be persisted.', saved.error, saved.detail);
      setShareFeedback({ ok: false, text: m.saveStorageFail });
      return false;
    }
    setSeedInput(result.entry.seed);
    syncProgress((p) => ({
      ...p,
      lastSeed: result.entry.seed,
      activeGhostId: result.entry.id,
      importedReplaysCount: result.verified ? p.importedReplaysCount + 1 : p.importedReplaysCount,
      verifiedReplaysCount: result.verified ? p.verifiedReplaysCount + 1 : p.verifiedReplaysCount,
    }));
    const text = result.verified
      ? formatText(m.importedVerified, { seed: result.entry.seed })
      : formatText(m.importedDivergence, { tick: result.divergenceTick });
    setShareFeedback({ ok: result.verified, text });
    return true;
  }, [runtime, syncProgress]);

  const handleCopySeedLink = useCallback(() => {
    const m = getMessages(localeRef.current).replay;
    const cleanSeed = sanitizeSeed(seedInput);
    const url = buildSeedShareUrl(cleanSeed, runtime.lifecycle.getBaseShareUrl());
    void runtime.clipboard.writeText(url).then((ok) => {
      const msg = ok
        ? formatText(m.seedLinkCopied, { seed: cleanSeed })
        : formatText(m.seedLinkReady, { url });
      setShareNotice(msg);
      setShareFeedback({ ok: true, text: msg });
    });
  }, [runtime, seedInput]);

  const handlePlayReplay = useCallback((id: string) => {
    const entry = savedReplays.find((r) => r.id === id);
    if (!entry || (entry.version ?? 1) < REPLAY_FORMAT_VERSION) return;
    const sim = simRef.current!;
    clearInputs();
    activeGhostRef.current = null;
    sim.ghostActive = false;
    sim.ghostState = null;
    const { player, adapter } = createReplayPlayer(entry, sim);
    replayPlayerRef.current = player;
    replayAdapterRef.current = adapter;
    sim.replaySpeed = 1;
    sim.replayProgress = 0;
    const cur = localeRef.current;
    sim.replayLabel = formatText(getMessages(cur).replay.replayLabelWeb, {
      seed: entry.seed,
      score: entry.score.toLocaleString(getIntlLocale(cur)),
      hash: entry.finalHash,
    });
    sim.setPhase('REPLAY');
    setReplayVerification(null);
    setCanSaveReplay(false);
    setActiveView('play');
    setHud(sim.getHudSnapshot());
  }, [clearInputs, savedReplays]);

  const handleToggleGhost = useCallback((id: string) => {
    syncProgress((p) => ({
      ...p,
      activeGhostId: p.activeGhostId === id ? null : id,
    }));
  }, [syncProgress]);

  const handleDeleteReplay = useCallback((id: string) => {
    const next = deleteSavedReplay(id, runtime.storage);
    setSavedReplays(next);
    syncProgress((p) => ({
      ...p,
      activeGhostId: p.activeGhostId === id ? null : p.activeGhostId,
    }));
  }, [runtime, syncProgress]);

  const handleToggleReplaySpeed = useCallback(() => {
    const sim = simRef.current!;
    sim.replaySpeed = sim.replaySpeed === 1 ? 2 : 1;
    setHud(sim.getHudSnapshot());
  }, []);

  const handleToggleMutator = useCallback((id: string) => {
    syncProgress((p) => {
      const exists = p.activeMutators.includes(id);
      const next = exists ? p.activeMutators.filter((m) => m !== id) : [...p.activeMutators, id];
      return { ...p, activeMutators: next };
    });
  }, [syncProgress]);

  const handleChangeTouchMode = useCallback((mode: TouchControlsMode) => {
    syncProgress((p) => ({ ...p, touchMode: mode }));
  }, [syncProgress]);

  const handleToggleTouchControls = useCallback(() => {
    syncProgress((p) => {
      const currentlyShown = p.touchMode === 'on' || (p.touchMode === 'auto' && isTouchOrNarrow);
      return { ...p, touchMode: currentlyShown ? 'off' : 'on' };
    });
  }, [isTouchOrNarrow, syncProgress]);

  const handleToggleReducedMotion = useCallback(() => {
    syncProgress((p) => ({ ...p, reducedMotion: !p.reducedMotion }));
  }, [syncProgress]);

  const handleChangeSteerSensitivity = useCallback((value: number) => {
    const safe = Math.max(0.7, Math.min(1.4, Math.round(value * 100) / 100));
    syncProgress((p) => ({ ...p, steerSensitivity: safe }));
  }, [syncProgress]);

  const handleToggleCountersteerAssist = useCallback(() => {
    syncProgress((p) => ({ ...p, touchCountersteerAssist: !p.touchCountersteerAssist }));
  }, [syncProgress]);

  const handleChangeLocale = useCallback((nextLocale: FractureLocale) => {
    const safe = sanitizeLocale(nextLocale);
    localeRef.current = safe;
    setCurrentLocale(safe);
    syncProgress((p) => ({ ...p, locale: safe }));
    setShareNotice(null);
    setShareFeedback(null);
    if (simRef.current) {
      setHud(simRef.current.getHudSnapshot());
    }
  }, [syncProgress]);

  const handleMoveStick = useCallback((steer: number, throttle: number, active: boolean) => {
    if (active) void audioRef.current?.unlock();
    touchInputRef.current.activeMove = active;
    touchInputRef.current.steer = steer;
    touchInputRef.current.throttle = throttle;
  }, []);

  const handleAimStick = useCallback((aimDx: number, aimDy: number, firing: boolean, active: boolean) => {
    if (active) void audioRef.current?.unlock();
    touchInputRef.current.activeAim = active;
    touchInputRef.current.aimDx = aimDx;
    touchInputRef.current.aimDy = aimDy;
    touchInputRef.current.fire = firing;
  }, []);

  const handleDriftChange = useCallback((active: boolean) => {
    if (active) void audioRef.current?.unlock();
    touchInputRef.current.drift = active;
  }, []);

  const handleTurboChange = useCallback((active: boolean) => {
    if (active) void audioRef.current?.unlock();
    touchInputRef.current.turbo = active;
  }, []);

  const handleInteractHoldChange = useCallback((active: boolean) => {
    if (active) void audioRef.current?.unlock();
    interactHeldRef.current = active;
  }, []);

  // Sincronización en vivo del modo de movimiento reducido (NFR-003)
  useEffect(() => {
    if (simRef.current) {
      simRef.current.reducedMotion = progress.reducedMotion;
    }
  }, [progress.reducedMotion]);

  // Detección dinámica de pantalla táctil o viewport estrecho (FR-012)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(pointer: coarse)');
    const update = () => {
      setIsTouchOrNarrow(Boolean(mq?.matches) || window.innerWidth < 900);
    };
    update();
    window.addEventListener('resize', update);
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  // Suscripción única al EventBus real de @arcadekernel/core
  useEffect(() => {
    const sim = simRef.current!;
    const audio = audioRef.current!;
    const unsub = sim.subscribe((payload) => {
      audio.handleEvent(payload);
      rendererRef.current?.notifyEvent(payload);
      if (sim.phase === 'PLAYING' && !sim.reducedMotion) {
        const haptic = mapEventToHaptic(payload);
        if (haptic) runtime.haptics.trigger(haptic);
      }
      if (sim.phase === 'REPLAY') return;

      const runMetrics = {
        score: sim.score,
        elapsedSec: sim.elapsedSec,
        wave: sim.wave,
        scrap: sim.scrap,
        chainDetonations: sim.chainDetonations,
        expeditionMode: sim.expeditionMode,
      };
      const predicted = reduceProgressForEvent(progressRef.current, payload, runMetrics);
      progressRef.current = predicted;
      syncProgress((prev) => {
        const next = reduceProgressForEvent(prev, payload, runMetrics);
        progressRef.current = next;
        return next;
      });

      if (sim.expeditionMode !== 'tutorial') {
        const tx = resolveTransmissionForEvent(payload, getNarrativeState(predicted));
        if (tx) showTransmission(tx);
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [runtime, syncProgress, showTransmission]);

  // Limpieza final de audio y contexto WebGL2 al desmontar la aplicación
  useEffect(() => {
    const audio = audioRef.current;
    const glLight = glLightingRef.current;
    return () => {
      audio?.dispose();
      glLight?.dispose();
      if (transmissionTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(transmissionTimerRef.current);
      }
    };
  }, []);

  // Gestión de teclado, ratón y pérdida de foco
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      if (code === 'KeyP' || code === 'Escape') {
        if (activeView === 'play') togglePause();
        return;
      }
      if (code === 'KeyM') {
        toggleMute();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (activeView === 'play') e.preventDefault();
      }
      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onPointerMove = (e: PointerEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pointerScreenRef.current.x = e.clientX - rect.left;
      pointerScreenRef.current.y = e.clientY - rect.top;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const canvas = canvasRef.current;
      if (!canvas || e.target !== canvas) return;
      void audioRef.current?.unlock();
      pointerScreenRef.current.down = true;
    };

    const onPointerUp = () => {
      pointerScreenRef.current.down = false;
    };

    const onBlur = () => {
      const sim = simRef.current!;
      clearInputs();
      if (sim.phase === 'PLAYING') {
        sim.setPhase('PAUSED');
        setHud(sim.getHudSnapshot());
      }
    };

    const unsubBackground = runtime.lifecycle.onBackground(onBlur);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      unsubBackground();
    };
  }, [activeView, clearInputs, runtime, toggleMute, togglePause]);

  // F-11: Coordinador de bucle fijo 60 Hz independiente del montaje de Canvas/WebGL2
  useEffect(() => {
    if (activeView !== 'play') return;

    const sim = simRef.current!;
    const renderer = rendererRef.current!;
    const audio = audioRef.current!;

    const syncCurrentInput = (): FractureInput => {
      const canvas = canvasRef.current;
      const cssW = canvas ? canvas.clientWidth : 1280;
      const cssH = canvas ? canvas.clientHeight : 720;
      const keys = keysRef.current;
      const kbThrottle =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const kbSteer =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const pointerWorld = screenToWorldPoint(
        sim.camera,
        pointerScreenRef.current.x,
        pointerScreenRef.current.y,
        cssW,
        cssH,
      );

      fuseControlInput(inputRef.current, {
        keyboard: {
          throttle: kbThrottle,
          steer: kbSteer,
          drift: keys.has('Space'),
          turbo: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        },
        touch: touchInputRef.current,
        pointerAim: {
          worldX: pointerWorld.x,
          worldY: pointerWorld.y,
          down: pointerScreenRef.current.down,
        },
        playerX: sim.player.x,
        playerY: sim.player.y,
        steerSensitivity: steerErgonomicsRef.current.steerSensitivity,
        countersteerAssist: steerErgonomicsRef.current.countersteerAssist,
        isDrifting: sim.player.isDrifting,
        slipAngle: sim.player.slipAngle,
      });
      inputRef.current.interact =
        keys.has('KeyE') || keys.has('KeyF') || interactHeldRef.current;

      return inputRef.current;
    };

    const coordinator = new FractureLoopCoordinator(
      {
        sim,
        clock: runtime.clock,
        scheduler: runtime.scheduler,
        fixedDt: FIXED_SIM_DT,
        renderer: {
          onEngineUpdate: (speedRatio, isDrifting, isTurbo, active) => {
            audio.updateEngine(speedRatio, isDrifting, isTurbo, active, {
              throttleLoad: Math.max(0, inputRef.current.throttle),
              isHeavyBraking: sim.isHeavyBraking,
              slipRatio: Math.min(1, Math.abs(sim.player.slipAngle) / 0.9),
              surface: sim.currentSurface,
            });
          },
          render: (_rawDt, currentInput) => {
            const canvas = canvasRef.current;
            if (!canvas) return;

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const cssW = canvas.clientWidth;
            const cssH = canvas.clientHeight;
            if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
              canvas.width = Math.round(cssW * dpr);
              canvas.height = Math.round(cssH * dpr);
            }

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              renderer.render(ctx, sim, cssW, cssH, currentInput);
            }

            // Pasada WebGL2 PBR (normal map + roughness map + 12 luces dinámicas)
            const glCanvas = glCanvasRef.current;
            const glLight = glLightingRef.current;
            if (pbrEnabled && glCanvas && glLight && glLight.isAvailable()) {
              const assets = renderer.getBakedAssets(sim);
              glLight.render(glCanvas, sim, assets, cssW, cssH, Math.min(dpr, 1.5));
            }
          },
          onStop: () => {
            audioRef.current?.updateEngine(0, false, false, false);
          },
        },
      },
      {
        getInput: syncCurrentInput,
        getReplayBinding: () =>
          replayPlayerRef.current && replayAdapterRef.current
            ? { player: replayPlayerRef.current, adapter: replayAdapterRef.current }
            : null,
        onRecordStep: (s, inp) => {
          replaySessionRef.current.recordStep(s, inp);
        },
        getActiveGhost: () => activeGhostRef.current?.ghost ?? null,
        onHudTick: (s) => {
          setHud(s.getHudSnapshot());
        },
      },
    );

    coordinator.start();
    return () => {
      coordinator.stop();
      coordinator.detachRenderer();
    };
  }, [activeView, pbrEnabled, runtime]);

  const handleSelectChassis = useCallback((id: ChassisId) => {
    syncProgress((p) => ({ ...p, selectedChassis: id }));
    if (simRef.current && simRef.current.phase === 'TITLE_MENU') {
      simRef.current.resetRun({
        seed: sanitizeSeed(seedInput),
        chassisId: id,
        weaponId: progress.selectedWeapon,
        bestScore: progress.bestScore,
        bestWave: progress.bestWave,
        muted: progress.muted,
      });
      simRef.current.setPhase('TITLE_MENU');
      setHud(simRef.current.getHudSnapshot());
    }
  }, [progress, seedInput, syncProgress]);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    syncProgress((p) => ({ ...p, selectedWeapon: id }));
    if (simRef.current && simRef.current.phase === 'TITLE_MENU') {
      simRef.current.resetRun({
        seed: sanitizeSeed(seedInput),
        chassisId: progress.selectedChassis,
        weaponId: id,
        bestScore: progress.bestScore,
        bestWave: progress.bestWave,
        muted: progress.muted,
      });
      simRef.current.setPhase('TITLE_MENU');
      setHud(simRef.current.getHudSnapshot());
    }
  }, [progress, seedInput, syncProgress]);

  return (
    <I18nProvider locale={activeLocale} onChangeLocale={handleChangeLocale}>
      <ErrorBoundary>
        <div
          data-reduced-motion={progress.reducedMotion ? 'true' : 'false'}
          className="h-screen flex flex-col bg-[#0B0C0F] text-[#F4F3EF] overflow-hidden"
        >
        <TopBar
          activeView={activeView}
          phase={hud.phase}
          onSelectView={handleSelectView}
          onPrimaryAction={handlePrimaryAction}
        />

        {activeView === 'play' && (
          <PlayView
            canvasRef={canvasRef}
            glCanvasRef={glCanvasRef}
            hud={hud}
            pbrEnabled={pbrEnabled}
            showTouchControls={showTouchControls}
            replayVerification={replayVerification}
            canSaveReplay={canSaveReplay}
            exportedCode={exportedCode}
            shareNotice={shareNotice}
            onTogglePbr={() => setPbrEnabled((v) => !v)}
            onToggleTouchControls={handleToggleTouchControls}
            onMoveStick={handleMoveStick}
            onAimStick={handleAimStick}
            onDriftChange={handleDriftChange}
            onTurboChange={handleTurboChange}
            onStart={() => startExpedition('campaign')}
            onStartTutorial={startTutorial}
            onSkipTutorial={skipTutorial}
            onContinueEndless={continueEndless}
            onResume={togglePause}
            onOpenGarage={() => handleSelectView('garage')}
            onToggleMute={toggleMute}
            onTogglePause={togglePause}
            onSelectRoute={handleSelectRoute}
            onSaveReplay={handleSaveReplay}
            onExportLastReplayCode={handleExportLastReplayCode}
            onCopySeedLink={handleCopySeedLink}
            onToggleReplaySpeed={handleToggleReplaySpeed}
            onExitReplay={handleExitReplay}
            activeTransmission={activeTransmission}
            onDismissTransmission={dismissTransmission}
            reducedMotion={progress.reducedMotion}
            episodeNumber={getNarrativeState(progress).episode.episodeNumber}
            openQuestionId={getNarrativeState(progress).episode.openQuestionId}
            evacuationLevel={computeEvacuationLevel(getNarrativeState(progress))}
            valveStatus={getNarrativeState(progress).valveStatus}
            onInteractHoldChange={handleInteractHoldChange}
          />
        )}

        {activeView === 'garage' && (
          <GarageView
            selectedChassis={progress.selectedChassis}
            selectedWeapon={progress.selectedWeapon}
            activeMutators={progress.activeMutators}
            activeGhostId={progress.activeGhostId}
            savedReplays={savedReplays}
            seed={seedInput}
            progress={progress}
            exportedCode={exportedCode}
            shareFeedback={shareFeedback}
            onSelectChassis={handleSelectChassis}
            onSelectWeapon={handleSelectWeapon}
            onPurchaseCosmetic={handlePurchaseCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onToggleMutator={handleToggleMutator}
            onChangeTouchMode={handleChangeTouchMode}
            onToggleReducedMotion={handleToggleReducedMotion}
            onChangeSteerSensitivity={handleChangeSteerSensitivity}
            onToggleCountersteerAssist={handleToggleCountersteerAssist}
            onChangeSeed={(v) => setSeedInput(v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))}
            onRandomSeed={() => setSeedInput(generateRandomSeed())}
            onCopySeedLink={handleCopySeedLink}
            onPlayReplay={handlePlayReplay}
            onExportReplayCode={handleExportReplayCode}
            onImportReplayCode={handleImportReplayCode}
            onToggleGhost={handleToggleGhost}
            onDeleteReplay={handleDeleteReplay}
            onStartExpedition={(mode) => startExpedition(mode)}
            onStartTutorial={startTutorial}
            onResolveDilemma={handleResolveDilemma}
            onSelectOperation={handleSelectOperation}
            onClaimRelic={handleClaimRelic}
            onResolveValveChoice={handleResolveValveChoice}
            onMarkSceneSeen={handleMarkSceneSeen}
            onResolveConfession={handleResolveConfession}
            onResolveFinalGate={handleResolveFinalGate}
            onPlayEndingAudio={handlePlayEndingAudio}
            isOperationLocked={hud.phase === 'PLAYING'}
          />
        )}

        {activeView === 'contracts' && (
          <ContractsView recipeSummaries={audioRef.current!.recipeSummaries} />
        )}

        {activeView === 'guide' && <GuideView />}

        <CampaignFinaleOverlay
          narrative={getNarrativeState(progress)}
          locale={activeLocale}
          reducedMotion={progress.reducedMotion}
          onBeginFinalConversation={handleBeginFinalConversation}
          onAdvanceToConfession={handleAdvanceToConfession}
          onResolveConfession={handleResolveConfession}
          onResolveFinalGate={handleResolveFinalGate}
          onAdvanceToEpilogue={handleAdvanceToEpilogue}
          onCompleteFinale={handleCompleteFinale}
          onPlayEndingAudio={handlePlayEndingAudio}
        />
        </div>
      </ErrorBoundary>
    </I18nProvider>
  );
}
