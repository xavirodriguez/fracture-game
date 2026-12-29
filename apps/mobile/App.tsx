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
import { ErrorBoundary } from './src/components/ErrorBoundary';
import {
  DEFAULT_PROGRESS,
  FIXED_SIM_DT,
  FractureLoopCoordinator,
  FractureReplaySession,
  FractureSimulation,
  buildSeedShareUrl,
  createEmptyInput,
  createEmptyTouchState,
  createReplayPlayer,
  deleteSavedReplayAsync,
  encodeReplayCode,
  fuseControlInput,
  generateRandomSeed,
  importReplayCode,
  loadProgressAsync,
  loadSavedReplaysAsync,
  mapEventToHaptic,
  reduceProgressForEvent,
  resetTouchState,
  sanitizeSeed,
  saveProgressAsync,
  saveReplayEntryAsync,
  type AppView,
  type ChassisId,
  type ExpeditionMode,
  type FractureHudSnapshot,
  type FractureInput,
  type FractureStoredProgress,
  type ReplayPlaybackBinding,
  type SavedReplayEntry,
  type TouchControlState,
  type WeaponId,
} from './src/fractureCore';
import { FractureSkiaRenderer } from './src/render/skiaRenderer';
import { ContractsScreen } from './src/screens/ContractsScreen';
import { GarageScreen } from './src/screens/GarageScreen';
import { GuideScreen } from './src/screens/GuideScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { MOBILE_COLORS } from './src/theme';

const NAV_TABS: Array<{ id: AppView; label: string }> = [
  { id: 'play', label: 'Jugar' },
  { id: 'garage', label: 'Garaje' },
  { id: 'contracts', label: 'Core' },
  { id: 'guide', label: 'Guía' },
];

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

  const viewportRef = useRef({ width: 960, height: 540 });
  const simRef = useRef<FractureSimulation | null>(null);
  const rendererRef = useRef<FractureSkiaRenderer | null>(null);
  const audioRef = useRef<FractureNativeAudioEngine | null>(null);
  const replaySessionRef = useRef(new FractureReplaySession());
  const replayBindingRef = useRef<ReplayPlaybackBinding | null>(null);
  const activeGhostRef = useRef<SavedReplayEntry | null>(null);
  const progressRef = useRef<FractureStoredProgress>(DEFAULT_PROGRESS);
  progressRef.current = progress;

  const touchStateRef = useRef<TouchControlState>(createEmptyTouchState());
  const inputRef = useRef<FractureInput>(createEmptyInput());

  if (!simRef.current) {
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
      const haptic = mapEventToHaptic(event);
      if (haptic) {
        runtime.haptics.trigger(haptic);
      }
      persistProgress((prev) => reduceProgressForEvent(prev, event, sim));
      if (event.type === 'gameOver' || event.type === 'campaignVictory') {
        setCanSaveReplay(sim.expeditionMode !== 'tutorial' && sim.simulationTick > 10);
      }
    });
    return unsub;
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
            audioRef.current?.updateEngine(speedRatio, isDrifting, isTurbo, active);
          },
        },
      },
      {
        getInput: () =>
          fuseControlInput(inputRef.current, {
            touch: touchStateRef.current,
            playerX: sim.player.x,
            playerY: sim.player.y,
          }),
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
      });
      sim.setPhase('PLAYING');

      if (mode !== 'tutorial') {
        replaySessionRef.current.start(sim, {
          seed: cleanSeed,
          chassisId: p.selectedChassis,
          weaponId: p.selectedWeapon,
          expeditionMode: mode,
          activeMutators: p.activeMutators,
          reducedMotion: p.reducedMotion,
          muted: p.muted,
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
    else if (sim.phase === 'PAUSED') sim.setPhase('PLAYING');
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

  const handleSaveReplay = useCallback(async () => {
    const sim = simRef.current!;
    const compiled = replaySessionRef.current.compileAndVerify(sim);
    if (!compiled || !compiled.result.verified) {
      setStatusMessage({
        ok: false,
        text: 'No se pudo verificar el replay determinista de esta partida.',
      });
      return;
    }
    const saved = await saveReplayEntryAsync(compiled.entry, runtime.storage);
    setSavedReplays(saved.entries);
    setCanSaveReplay(false);
    setStatusMessage({
      ok: saved.outcome !== 'failed',
      text:
        saved.outcome === 'failed'
          ? 'Error al guardar replay en almacenamiento local.'
          : 'Replay FR5 verificado y guardado.',
    });
    setActiveView('garage');
  }, [runtime]);

  const handleImportReplay = useCallback(
    async (rawCode: string) => {
      const res = importReplayCode(rawCode);
      if (!res.ok) {
        setStatusMessage({ ok: false, text: res.error });
        return;
      }
      const saved = await saveReplayEntryAsync(res.entry, runtime.storage);
      setSavedReplays(saved.entries);
      activeGhostRef.current = res.entry;
      setStatusMessage({
        ok: true,
        text: `Replay ${res.entry.seed} importado (${res.verified ? '0 divergencias' : 'sin verificar'}).`,
      });
    },
    [runtime],
  );

  const handlePlayReplay = useCallback((entry: SavedReplayEntry) => {
    if ((entry.version ?? 1) < 5) {
      setStatusMessage({
        ok: false,
        text: `Replay v${entry.version ?? 1} incompatible con la física e IA v5.`,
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
      if ((entry.version ?? 1) < 5) {
        setStatusMessage({
          ok: false,
          text: `Replay v${entry.version ?? 1} incompatible con exportación FR5.`,
        });
        return;
      }
      const code = encodeReplayCode(entry);
      const ok = await runtime.clipboard.writeText(code);
      setStatusMessage({
        ok,
        text: ok ? 'Código FR5-... copiado al portapapeles.' : 'No se pudo copiar el código.',
      });
    },
    [runtime],
  );

  const handleCopySeedLink = useCallback(async () => {
    const clean = sanitizeSeed(seedInput || progressRef.current.lastSeed);
    const url = buildSeedShareUrl(clean, runtime.lifecycle.getBaseShareUrl());
    const ok = await runtime.clipboard.writeText(url);
    setStatusMessage({
      ok,
      text: ok ? `Enlace de semilla ${clean} copiado.` : 'No se pudo copiar el enlace.',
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

  const showTopNav = activeView !== 'play' || hud.phase === 'TITLE_MENU';

  return (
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
          <View style={styles.navTabs}>
            {NAV_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveView(tab.id)}
                  style={styles.navTab}
                >
                  <Text style={[styles.navTabText, active && styles.navTabTextActive]}>
                    {tab.label}
                  </Text>
                  {active ? <View style={styles.navTabIndicator} /> : null}
                </Pressable>
              );
            })}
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
            onLaunchRun={() => startRun('campaign')}
            onImportReplayCode={(code) => void handleImportReplay(code)}
            onCopyReplayCode={(entry) => void handleCopyReplayCode(entry)}
            onPlayReplay={handlePlayReplay}
            onDeleteReplay={(id) =>
              void deleteSavedReplayAsync(id, runtime.storage).then(setSavedReplays)
            }
            onCopySeedLink={() => void handleCopySeedLink()}
          />
        ) : activeView === 'contracts' ? (
          <ContractsScreen replayCount={savedReplays.length} />
        ) : (
          <GuideScreen />
        )}
      </View>
    </View>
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
  navTabs: {
    flexDirection: 'row',
    gap: 16,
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
