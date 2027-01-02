import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import type { SkPicture } from '@shopify/react-native-skia';
import { FractureNativeAudioEngine } from './src/adapters/audio.native';
import {
  createNativePlatformRuntime,
  type NativePlatformRuntime,
} from './src/adapters/platformRuntime.native';
import { CampaignFinaleModal } from './src/components/CampaignFinaleModal';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import {
  DEFAULT_PROGRESS,
  FIXED_SIM_DT,
  FractureLoopCoordinator,
  FractureReplaySession,
  FractureSimulation,
  REPLAY_FORMAT_VERSION,
  SUPPORTED_LOCALES,
  advanceToConfessionChoice,
  advanceToEpilogue,
  beginFinalConversation,
  completeCampaignFinaleState,
  buildReplayFactionTerritory,
  buildSeedShareUrl,
  createEmptyInput,
  createEmptyTouchState,
  createReplayPlayer,
  deleteSavedReplayAsync,
  encodeReplayCode,
  equipCosmetic,
  formatText,
  fuseControlInput,
  generateRandomSeed,
  getEquippedCosmetics,
  getMessages,
  claimRelicReward,
  getNarrativeState,
  importReplayCode,
  loadProgressAsync,
  loadSavedReplaysAsync,
  mapEventToHaptic,
  markCanonSceneSeen,
  markIntrigueShown,
  purchaseCosmetic,
  reduceProgressForEvent,
  resetTouchState,
  resolveConfessionChoice,
  resolveFinalGateChoice,
  resolveNarrativeDilemma,
  resolveTransmissionForEvent,
  resolveValveChoice,
  sanitizeLocale,
  sanitizeSeed,
  saveProgressAsync,
  saveReplayEntryAsync,
  selectNarrativeOperation,
  setCurrentLocale,
  type AppView,
  type ChassisId,
  type ExpeditionMode,
  type FinalGateChoice,
  type FractureHudSnapshot,
  type FractureInput,
  type FractureLocale,
  type FractureStoredProgress,
  type NarrativeTransmission,
  type OperationId,
  type RelicId,
  type ReplayPlaybackBinding,
  type SavedReplayEntry,
  type TouchControlState,
  type WeaponId,
} from './src/fractureCore';
import { MobileI18nProvider } from './src/i18n';
import { FractureSkiaRenderer } from './src/render/skiaRenderer';
import { ContractsScreen } from './src/screens/ContractsScreen';
import { GarageScreen } from './src/screens/GarageScreen';
import { GuideScreen } from './src/screens/GuideScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { MOBILE_COLORS } from './src/theme';

const NAV_TAB_IDS: AppView[] = ['play', 'garage', 'contracts', 'guide'];

function FractureMobileApp() {
  const insets = useSafeAreaInsets();
  const runtimeRef = useRef<NativePlatformRuntime | null>(null);
  if (!runtimeRef.current) {
    runtimeRef.current = createNativePlatformRuntime();
  }
  const runtime = runtimeRef.current;

  const [progress, setProgress] = useState<FractureStoredProgress>(DEFAULT_PROGRESS);
  const [savedReplays, setSavedReplays] = useState<SavedReplayEntry[]>([]);
  const [activeView, setActiveView] = useState<AppView>('play');
  const [seedInput, setSeedInput] = useState<string>(DEFAULT_PROGRESS.lastSeed);
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [canSaveReplay, setCanSaveReplay] = useState(false);
  const [picture, setPicture] = useState<SkPicture | null>(null);
  const [activeTransmission, setActiveTransmission] = useState<NarrativeTransmission | null>(null);
  const transmissionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const viewportRef = useRef({ width: 960, height: 540 });
  const simRef = useRef<FractureSimulation | null>(null);
  const rendererRef = useRef<FractureSkiaRenderer | null>(null);
  const audioRef = useRef<FractureNativeAudioEngine | null>(null);
  const replaySessionRef = useRef(new FractureReplaySession());
  const replayBindingRef = useRef<ReplayPlaybackBinding | null>(null);
  const activeGhostRef = useRef<SavedReplayEntry | null>(null);
  const progressRef = useRef<FractureStoredProgress>(DEFAULT_PROGRESS);
  progressRef.current = progress;
  const activeLocale = sanitizeLocale(progress.locale);
  const localeRef = useRef<FractureLocale>(activeLocale);
  localeRef.current = activeLocale;
  setCurrentLocale(activeLocale);

  const touchStateRef = useRef<TouchControlState>(createEmptyTouchState());
  const interactHeldRef = useRef(false);
  const inputRef = useRef<FractureInput>(createEmptyInput());

  if (!simRef.current) {
    const initialNarr = getNarrativeState(progress);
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
      factionTerritory: buildReplayFactionTerritory(initialNarr),
      transponderFragments: initialNarr.transponderFragments,
    });
  }
  if (!rendererRef.current) {
    rendererRef.current = new FractureSkiaRenderer();
  }
  if (!audioRef.current) {
    audioRef.current = new FractureNativeAudioEngine(progress.muted);
  }

  const [hud, setHud] = useState<FractureHudSnapshot>(() => simRef.current!.getHudSnapshot());

  const persistProgress = useCallback(
    (updater: (prev: FractureStoredProgress) => FractureStoredProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        progressRef.current = next;
        void saveProgressAsync(next, runtime.storage);
        return next;
      });
    },
    [runtime],
  );

  // Attach initial simulation event listener (with cleanup for StrictMode)
  useEffect(() => {
    const sim = simRef.current!;
    const unsub = sim.subscribe((event) => {
      audioRef.current?.handleEvent(event);
      rendererRef.current?.notifyEvent(event);
      const haptic = mapEventToHaptic(event);
      if (haptic) {
        runtime.haptics.trigger(haptic);
      }
      if (sim.phase === 'REPLAY') return;
      const predicted = reduceProgressForEvent(progressRef.current, event, sim);
      progressRef.current = predicted;
      persistProgress((prev) => reduceProgressForEvent(prev, event, sim));
      if (sim.expeditionMode !== 'tutorial') {
        const tx = resolveTransmissionForEvent(event, getNarrativeState(predicted));
        if (tx) {
          setActiveTransmission((cur) => {
            if (cur && (cur.priority ?? 2) > (tx.priority ?? 2)) return cur;
            if (transmissionTimerRef.current) clearTimeout(transmissionTimerRef.current);
            transmissionTimerRef.current = setTimeout(() => {
              setActiveTransmission(null);
              transmissionTimerRef.current = null;
            }, tx.durationMs);
            return tx;
          });
        }
      }
      if (event.type === 'gameOver' || event.type === 'campaignVictory') {
        setCanSaveReplay(sim.expeditionMode !== 'tutorial' && sim.simulationTick > 10);
      }
    });
    return () => {
      unsub();
      if (transmissionTimerRef.current) clearTimeout(transmissionTimerRef.current);
    };
  }, [persistProgress, runtime]);

  // Lock landscape orientation & hydrate async storage + deep links on startup
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(
      () => undefined,
    );

    let cancelled = false;
    void (async () => {
      const [loadedProgress, loadedReplays, deepSeed] = await Promise.all([
        loadProgressAsync(runtime.storage, runtime.lifecycle.prefersReducedMotion()),
        loadSavedReplaysAsync(runtime.storage),
        runtime.readInitialSeedParamAsync(),
      ]);
      if (cancelled) return;

      const resolvedSeed = deepSeed ? sanitizeSeed(deepSeed) : loadedProgress.lastSeed;
      const loadedLocale = sanitizeLocale(loadedProgress.locale);
      localeRef.current = loadedLocale;
      setCurrentLocale(loadedLocale);
      setProgress(loadedProgress);
      progressRef.current = loadedProgress;
      setSavedReplays(loadedReplays);
      setSeedInput(resolvedSeed);
      audioRef.current?.setMuted(loadedProgress.muted);

      const sim = simRef.current!;
      sim.muted = loadedProgress.muted;
      sim.reducedMotion = loadedProgress.reducedMotion;
      sim.bestScore = loadedProgress.bestScore;
      sim.bestWave = loadedProgress.bestWave;
      const hydratedNarr = getNarrativeState(loadedProgress);
      sim.resetRun({
        seed: resolvedSeed,
        chassisId: loadedProgress.selectedChassis,
        weaponId: loadedProgress.selectedWeapon,
        expeditionMode: 'campaign',
        activeMutators: loadedProgress.activeMutators,
        reducedMotion: loadedProgress.reducedMotion,
        bestScore: loadedProgress.bestScore,
        bestWave: loadedProgress.bestWave,
        muted: loadedProgress.muted,
        factionTerritory: buildReplayFactionTerritory(hydratedNarr),
        transponderFragments: hydratedNarr.transponderFragments,
      });
      setHud(sim.getHudSnapshot());
    })();

    return () => {
      cancelled = true;
      audioRef.current?.dispose();
    };
  }, [runtime]);

  // Main headless 60 Hz coordinator loop (independent from React HUD rate)
  useEffect(() => {
    const sim = simRef.current!;
    const renderer = rendererRef.current!;

    const coordinator = new FractureLoopCoordinator(
      {
        sim,
        clock: runtime.clock,
        scheduler: runtime.scheduler,
        fixedDt: FIXED_SIM_DT,
        hudIntervalSec: 0.08,
        renderer: {
          render: (_rawDt, input) => {
            if (activeView !== 'play') return;
            const { width, height } = viewportRef.current;
            if (width <= 0 || height <= 0) return;
            const nextPic = renderer.recordFrame(sim, width, height, input);
            setPicture(nextPic);
          },
          onEngineUpdate: (speedRatio, isDrifting, isTurbo, active) => {
            audioRef.current?.updateEngine(speedRatio, isDrifting, isTurbo, active, {
              throttleLoad: Math.max(0, inputRef.current.throttle),
              isHeavyBraking: sim.isHeavyBraking,
              slipRatio: Math.min(1, Math.abs(sim.player.slipAngle) / 0.9),
              surface: sim.currentSurface,
            });
          },
        },
      },
      {
        getInput: () => {
          const fused = fuseControlInput(inputRef.current, {
            touch: touchStateRef.current,
            playerX: sim.player.x,
            playerY: sim.player.y,
            steerSensitivity: progressRef.current.steerSensitivity ?? 1.0,
            countersteerAssist: Boolean(progressRef.current.touchCountersteerAssist),
            isDrifting: sim.player.isDrifting,
            slipAngle: sim.player.slipAngle,
          });
          fused.interact = interactHeldRef.current;
          return fused;
        },
        getReplayBinding: () => replayBindingRef.current,
        onRecordStep: (s, inp) => replaySessionRef.current.recordStep(s, inp),
        getActiveGhost: () => activeGhostRef.current?.ghost ?? null,
        onHudTick: (s) => setHud(s.getHudSnapshot()),
        onError: (stage, error) => {
          console.warn(`[fracture:mobile:${stage}]`, error);
        },
      },
    );

    coordinator.start();
    return () => coordinator.stop();
  }, [activeView, runtime]);

  // Pause & clear sticks when app moves to background
  useEffect(() => {
    const unsub = runtime.lifecycle.onBackground(() => {
      resetTouchState(touchStateRef.current);
      const sim = simRef.current;
      if (sim && sim.phase === 'PLAYING') {
        sim.setPhase('PAUSED');
        setHud(sim.getHudSnapshot());
      }
    });
    return unsub;
  }, [runtime]);

  // Android hardware back button: toggle PLAYING <-> PAUSED or return to play view
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const sim = simRef.current;
      if (activeView !== 'play') {
        setActiveView('play');
        return true;
      }
      if (sim && sim.phase === 'PLAYING') {
        resetTouchState(touchStateRef.current);
        sim.setPhase('PAUSED');
        setHud(sim.getHudSnapshot());
        return true;
      }
      if (sim && sim.phase === 'PAUSED') {
        sim.setPhase('PLAYING');
        setHud(sim.getHudSnapshot());
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeView]);

  const startRun = useCallback(
    (mode: ExpeditionMode) => {
      void audioRef.current?.unlock();
      const sim = simRef.current!;
      const p = progressRef.current;
      const cleanSeed = sanitizeSeed(seedInput || p.lastSeed);
      setSeedInput(cleanSeed);
      replayBindingRef.current = null;
      resetTouchState(touchStateRef.current);
      setCanSaveReplay(false);

      const runNarr = getNarrativeState(p);
      const territory = mode === 'tutorial' ? undefined : buildReplayFactionTerritory(runNarr);
      const fragments = mode === 'tutorial' ? [] : runNarr.transponderFragments;
      sim.resetRun({
        seed: cleanSeed,
        chassisId: p.selectedChassis,
        weaponId: p.selectedWeapon,
        expeditionMode: mode,
        activeMutators: p.activeMutators,
        reducedMotion: p.reducedMotion,
        bestScore: p.bestScore,
        bestWave: p.bestWave,
        muted: p.muted,
        factionTerritory: territory,
        transponderFragments: fragments,
      });
      sim.setPhase('PLAYING');

      if (mode !== 'tutorial') {
        persistProgress((prev) => markIntrigueShown(prev));
        replaySessionRef.current.start(sim, {
          seed: cleanSeed,
          chassisId: p.selectedChassis,
          weaponId: p.selectedWeapon,
          expeditionMode: mode,
          activeMutators: p.activeMutators,
          reducedMotion: p.reducedMotion,
          muted: p.muted,
          factionTerritory: territory,
          transponderFragments: fragments,
        });
      }

      persistProgress((prev) => ({ ...prev, lastSeed: cleanSeed }));
      setActiveView('play');
      setHud(sim.getHudSnapshot());
    },
    [persistProgress, seedInput],
  );

  const handleTogglePause = useCallback(() => {
    const sim = simRef.current!;
    resetTouchState(touchStateRef.current);
    if (sim.phase === 'PLAYING') sim.setPhase('PAUSED');
    else if (sim.phase === 'PAUSED' && !sim.campaignFinalePending) sim.setPhase('PLAYING');
    setHud(sim.getHudSnapshot());
  }, []);

  const handleToggleMute = useCallback(() => {
    persistProgress((prev) => {
      const muted = !prev.muted;
      audioRef.current?.setMuted(muted);
      if (simRef.current) simRef.current.muted = muted;
      return { ...prev, muted };
    });
    setHud(simRef.current!.getHudSnapshot());
  }, [persistProgress]);

  const handleChangeLocale = useCallback(
    (nextLocale: FractureLocale) => {
      const safe = sanitizeLocale(nextLocale);
      localeRef.current = safe;
      setCurrentLocale(safe);
      persistProgress((prev) => ({ ...prev, locale: safe }));
      setStatusMessage(null);
      if (simRef.current) {
        setHud(simRef.current.getHudSnapshot());
      }
    },
    [persistProgress],
  );

  const handleSaveReplay = useCallback(async () => {
    const m = getMessages(localeRef.current).replay;
    const sim = simRef.current!;
    const compiled = replaySessionRef.current.compileAndVerify(sim);
    if (!compiled || !compiled.result.verified) {
      setStatusMessage({
        ok: false,
        text: m.saveVerifyFail,
      });
      return;
    }
    const saved = await saveReplayEntryAsync(compiled.entry, runtime.storage);
    setSavedReplays(saved.entries);
    setCanSaveReplay(false);
    setStatusMessage({
      ok: saved.outcome !== 'failed',
      text: saved.outcome === 'failed' ? m.saveStorageFail : m.saveOkMobile,
    });
    setActiveView('garage');
  }, [runtime]);

  const handleImportReplay = useCallback(
    async (rawCode: string) => {
      const m = getMessages(localeRef.current).replay;
      const res = importReplayCode(rawCode);
      if (!res.ok) {
        setStatusMessage({ ok: false, text: res.error });
        return;
      }
      const saved = await saveReplayEntryAsync(res.entry, runtime.storage);
      setSavedReplays(saved.entries);
      if (saved.outcome === 'failed') {
        setStatusMessage({ ok: false, text: m.saveStorageFail });
        return;
      }
      activeGhostRef.current = res.entry;
      setStatusMessage({
        ok: res.verified,
        text: formatText(m.importedMobile, {
          seed: res.entry.seed,
          status: res.verified ? m.verifiedOk : m.importedUnverified,
        }),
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
        if (!res.ok) return prev;
        void saveProgressAsync(res.progress, runtime.storage).then((saved) => {
          if (!saved.ok) {
            setProgress(prev);
            setStatusMessage({ ok: false, text: m.saveFailed });
          }
        });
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
        void saveProgressAsync(res.progress, runtime.storage).then((saved) => {
          if (!saved.ok) {
            setProgress(prev);
            setStatusMessage({ ok: false, text: m.saveFailed });
          }
        });
        return res.progress;
      });
    },
    [runtime],
  );

  const handlePlayReplay = useCallback((entry: SavedReplayEntry) => {
    const m = getMessages(localeRef.current).replay;
    if ((entry.version ?? 1) < REPLAY_FORMAT_VERSION) {
      setStatusMessage({
        ok: false,
        text: formatText(m.incompatiblePlay, { version: entry.version ?? 1 }),
      });
      return;
    }
    void audioRef.current?.unlock();
    const sim = simRef.current!;
    resetTouchState(touchStateRef.current);
    replayBindingRef.current = createReplayPlayer(entry, sim);
    sim.replayLabel = `${entry.seed} · S${entry.sector}`;
    sim.replaySpeed = 1;
    sim.setPhase('REPLAY');
    setActiveView('play');
    setHud(sim.getHudSnapshot());
  }, []);

  const handleCopyReplayCode = useCallback(
    async (entry: SavedReplayEntry) => {
      const m = getMessages(localeRef.current).replay;
      if ((entry.version ?? 1) < REPLAY_FORMAT_VERSION) {
        setStatusMessage({
          ok: false,
          text: formatText(m.incompatibleExport, { version: entry.version ?? 1 }),
        });
        return;
      }
      const code = encodeReplayCode(entry);
      const ok = await runtime.clipboard.writeText(code);
      setStatusMessage({
        ok,
        text: ok
          ? formatText(m.copiedToClipboard, { label: m.codeLabel })
          : m.codeCopyFail,
      });
    },
    [runtime],
  );

  const handleCopySeedLink = useCallback(async () => {
    const m = getMessages(localeRef.current).replay;
    const clean = sanitizeSeed(seedInput || progressRef.current.lastSeed);
    const url = buildSeedShareUrl(clean, runtime.lifecycle.getBaseShareUrl());
    const ok = await runtime.clipboard.writeText(url);
    setStatusMessage({
      ok,
      text: ok ? formatText(m.seedLinkCopied, { seed: clean }) : m.seedLinkCopyFail,
    });
  }, [runtime, seedInput]);

  const handleMoveStick = useCallback((steer: number, throttle: number, active: boolean) => {
    touchStateRef.current.steer = steer;
    touchStateRef.current.throttle = throttle;
    touchStateRef.current.activeMove = active;
  }, []);

  const handleAimStick = useCallback(
    (aimDx: number, aimDy: number, firing: boolean, active: boolean) => {
      touchStateRef.current.aimDx = aimDx;
      touchStateRef.current.aimDy = aimDy;
      touchStateRef.current.fire = firing;
      touchStateRef.current.activeAim = active;
    },
    [],
  );

  const handleDriftChange = useCallback((active: boolean) => {
    touchStateRef.current.drift = active;
  }, []);

  const handleTurboChange = useCallback((active: boolean) => {
    touchStateRef.current.turbo = active;
  }, []);

  const handleInteractHoldChange = useCallback((active: boolean) => {
    interactHeldRef.current = active;
  }, []);

  const showTopNav = activeView !== 'play' || hud.phase === 'TITLE_MENU';
  const curMessages = getMessages(activeLocale);
  const navLabels: Record<AppView, string> = {
    play: curMessages.nav.play,
    garage: curMessages.nav.garage,
    contracts: curMessages.nav.contractsMobile,
    guide: curMessages.nav.guide,
  };

  return (
    <MobileI18nProvider locale={activeLocale} onChangeLocale={handleChangeLocale}>
      <View style={styles.root}>
        <StatusBar style="light" hidden={activeView === 'play' && hud.phase === 'PLAYING'} />

        {showTopNav ? (
          <View
            style={[
              styles.navBar,
              {
                paddingTop: Math.max(6, insets.top),
                paddingLeft: Math.max(14, insets.left + 8),
                paddingRight: Math.max(14, insets.right + 8),
              },
            ]}
          >
            <View style={styles.brandWrap}>
              <View style={styles.brandMark} />
              <Text style={styles.brand}>FRACTURE</Text>
            </View>
            <View style={styles.navRight}>
              <View style={styles.navTabs}>
                {NAV_TAB_IDS.map((tabId) => {
                  const active = activeView === tabId;
                  return (
                    <Pressable
                      key={tabId}
                      onPress={() => setActiveView(tabId)}
                      style={styles.navTab}
                    >
                      <Text style={[styles.navTabText, active && styles.navTabTextActive]}>
                        {navLabels[tabId]}
                      </Text>
                      {active ? <View style={styles.navTabIndicator} /> : null}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.langSwitch}>
                {SUPPORTED_LOCALES.map((code) => {
                  const active = activeLocale === code;
                  return (
                    <Pressable
                      key={code}
                      onPress={() => handleChangeLocale(code)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        code === 'gl' ? curMessages.meta.glName : curMessages.meta.enName
                      }
                      style={[styles.langBtn, active && styles.langBtnActive]}
                    >
                      <Text style={[styles.langBtnText, active && styles.langBtnTextActive]}>
                        {code === 'gl' ? curMessages.meta.glShort : curMessages.meta.enShort}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

      <View style={styles.body}>
        {activeView === 'play' ? (
          <PlayScreen
            hud={hud}
            picture={picture}
            topInset={showTopNav ? 0 : insets.top}
            bottomInset={insets.bottom}
            leftInset={insets.left}
            rightInset={insets.right}
            canSaveReplay={canSaveReplay}
            onViewportLayout={(w, h) => {
              viewportRef.current = { width: w, height: h };
            }}
            onStartCampaign={() => startRun('campaign')}
            onStartEndless={() => startRun('endless')}
            onStartTutorial={() => startRun('tutorial')}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onRestart={() => startRun(simRef.current!.expeditionMode)}
            onOpenGarage={() => setActiveView('garage')}
            onSelectRoute={(choiceId) => {
              const sim = simRef.current!;
              const idx = sim.routeChoices.findIndex((c) => c.id === choiceId);
              sim.selectRoute(choiceId);
              if (sim.expeditionMode !== 'tutorial' && idx >= 0) {
                replaySessionRef.current.recordRouteChoice(sim.simulationTick, idx);
              }
              setHud(sim.getHudSnapshot());
            }}
            onSaveReplay={() => void handleSaveReplay()}
            onToggleReplaySpeed={() => {
              const sim = simRef.current!;
              sim.replaySpeed = sim.replaySpeed === 1 ? 2 : 1;
              setHud(sim.getHudSnapshot());
            }}
            onExitReplay={() => {
              replayBindingRef.current = null;
              simRef.current?.setPhase('TITLE_MENU');
              setHud(simRef.current!.getHudSnapshot());
            }}
            onMoveStick={handleMoveStick}
            onAimStick={handleAimStick}
            onDriftChange={handleDriftChange}
            onTurboChange={handleTurboChange}
            onInteractHoldChange={handleInteractHoldChange}
            activeTransmission={activeTransmission}
            onDismissTransmission={() => {
              if (transmissionTimerRef.current) {
                clearTimeout(transmissionTimerRef.current);
                transmissionTimerRef.current = null;
              }
              setActiveTransmission(null);
            }}
          />
        ) : activeView === 'garage' ? (
          <GarageScreen
            progress={progress}
            seedInput={seedInput}
            savedReplays={savedReplays}
            statusMessage={statusMessage}
            onSelectChassis={(id: ChassisId) =>
              persistProgress((prev) => ({ ...prev, selectedChassis: id }))
            }
            onSelectWeapon={(id: WeaponId) =>
              persistProgress((prev) => ({ ...prev, selectedWeapon: id }))
            }
            onPurchaseCosmetic={handlePurchaseCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onToggleMutator={(id: string) =>
              persistProgress((prev) => ({
                ...prev,
                activeMutators: prev.activeMutators.includes(id)
                  ? prev.activeMutators.filter((m) => m !== id)
                  : [...prev.activeMutators, id],
              }))
            }
            onSeedChange={setSeedInput}
            onRandomSeed={() => setSeedInput(generateRandomSeed())}
            onToggleMuted={handleToggleMute}
            onToggleReducedMotion={() =>
              persistProgress((prev) => {
                const reducedMotion = !prev.reducedMotion;
                runtime.setReducedMotionCache(reducedMotion);
                if (simRef.current) simRef.current.reducedMotion = reducedMotion;
                return { ...prev, reducedMotion };
              })
            }
            onChangeSteerSensitivity={(value: number) =>
              persistProgress((prev) => ({
                ...prev,
                steerSensitivity: Math.max(0.7, Math.min(1.4, Math.round(value * 100) / 100)),
              }))
            }
            onToggleCountersteerAssist={() =>
              persistProgress((prev) => ({
                ...prev,
                touchCountersteerAssist: !prev.touchCountersteerAssist,
              }))
            }
            onLaunchRun={(mode) => startRun(mode ?? 'campaign')}
            onImportReplayCode={(code) => void handleImportReplay(code)}
            onCopyReplayCode={(entry) => void handleCopyReplayCode(entry)}
            onPlayReplay={handlePlayReplay}
            onDeleteReplay={(id) =>
              void deleteSavedReplayAsync(id, runtime.storage).then(setSavedReplays)
            }
            onCopySeedLink={() => void handleCopySeedLink()}
            onChangeLocale={handleChangeLocale}
            onResolveDilemma={(dilemmaId, optionIndex) => {
              const res = resolveNarrativeDilemma(progressRef.current, dilemmaId, optionIndex);
              if (!res.ok) return;
              const nm = getMessages(localeRef.current).narrative;
              persistProgress(() => res.progress);
              setStatusMessage({ ok: true, text: nm.dilemmaResolvedNote });
            }}
            onSelectOperation={(opId: OperationId | null) => {
              if (simRef.current?.phase === 'PLAYING') return;
              const res = selectNarrativeOperation(progressRef.current, opId);
              if (!res.ok) return;
              persistProgress(() => res.progress);
            }}
            onClaimRelic={(relicId: RelicId) => {
              const res = claimRelicReward(progressRef.current, relicId);
              if (!res.ok) return;
              persistProgress(() => res.progress);
              setStatusMessage({ ok: true, text: `+${res.scrapAwarded}` });
            }}
            onResolveValveChoice={(choice: 'dismantle' | 'detour') => {
              const res = resolveValveChoice(progressRef.current, choice);
              if (!res.ok) return;
              persistProgress(() => res.progress);
            }}
            onMarkSceneSeen={(scene: 'chapter_4' | 'chapter_5' | 'common_epilogue') => {
              const next = markCanonSceneSeen(progressRef.current, scene);
              if (next === progressRef.current) return;
              persistProgress(() => next);
            }}
            onResolveConfession={(confessed: boolean) => {
              const res = resolveConfessionChoice(progressRef.current, confessed);
              if (!res.ok) return;
              persistProgress(() => res.progress);
            }}
            onResolveFinalGate={(choice: FinalGateChoice) => {
              const res = resolveFinalGateChoice(progressRef.current, choice);
              if (!res.ok) return;
              persistProgress(() => res.progress);
            }}
            isOperationLocked={hud.phase === 'PLAYING'}
          />
        ) : activeView === 'contracts' ? (
          <ContractsScreen replayCount={savedReplays.length} />
        ) : (
          <GuideScreen />
        )}
      </View>
      <CampaignFinaleModal
        narrative={getNarrativeState(progress)}
        onBeginFinalConversation={() => {
          const res = beginFinalConversation(progressRef.current);
          if (!res.ok) return;
          persistProgress(() => res.progress);
        }}
        onAdvanceToConfession={() => {
          const res = advanceToConfessionChoice(progressRef.current);
          if (!res.ok) return;
          persistProgress(() => res.progress);
        }}
        onResolveConfession={(confessed: boolean) => {
          const res = resolveConfessionChoice(progressRef.current, confessed);
          if (!res.ok) return;
          persistProgress(() => res.progress);
        }}
        onResolveFinalGate={(choice: FinalGateChoice) => {
          const res = resolveFinalGateChoice(progressRef.current, choice);
          if (!res.ok) return;
          persistProgress(() => res.progress);
        }}
        onAdvanceToEpilogue={() => {
          const res = advanceToEpilogue(progressRef.current);
          if (!res.ok) return;
          persistProgress(() => res.progress);
        }}
        onCompleteFinale={() => {
          const res = completeCampaignFinaleState(progressRef.current);
          if (!res.ok) return;
          persistProgress(() => res.progress);
          const sim = simRef.current;
          if (sim && sim.completeCampaignFinale()) {
            setCanSaveReplay(sim.expeditionMode !== 'tutorial' && sim.simulationTick > 10);
            setHud(sim.getHudSnapshot());
          }
        }}
      />
      </View>
    </MobileI18nProvider>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <FractureMobileApp />
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.bg,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 0,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    backgroundColor: MOBILE_COLORS.bg,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
  },
  brandMark: {
    width: 3,
    height: 14,
    backgroundColor: MOBILE_COLORS.accent,
    transform: [{ skewX: '-16deg' }],
  },
  brand: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  navTabs: {
    flexDirection: 'row',
    gap: 14,
  },
  langSwitch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    marginBottom: 8,
  },
  langBtn: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    backgroundColor: 'transparent',
  },
  langBtnActive: {
    backgroundColor: MOBILE_COLORS.accent,
  },
  langBtnText: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  langBtnTextActive: {
    color: MOBILE_COLORS.accentInk,
  },
  navTab: {
    position: 'relative',
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 11,
  },
  navTabText: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  navTabTextActive: {
    color: MOBILE_COLORS.textPrimary,
    fontWeight: '600',
  },
  navTabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: MOBILE_COLORS.accent,
  },
  body: {
    flex: 1,
  },
});
