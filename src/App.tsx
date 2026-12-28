import { useCallback, useEffect, useRef, useState } from 'react';
import { ContractsView } from './components/ContractsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageView } from './components/GarageView';
import { GuideView } from './components/GuideView';
import { PlayView } from './components/PlayView';
import { TopBar } from './components/TopBar';
import type { DeterministicReplayPlayer } from '@arcadekernel/core';
import { FractureAudioEngine } from './fracture/audio';
import {
  FractureReplaySession,
  buildSeedShareUrl,
  createReplayPlayer,
  deleteSavedReplay,
  encodeReplayCode,
  importReplayCode,
  loadSavedReplays,
  sampleGhostAtTick,
  saveReplayEntry,
  type FractureReplayAdapter,
} from './fracture/replay';
import { FractureCanvasRenderer } from './fracture/renderer';
import { FractureSimulation } from './fracture/simulation';
import { FractureWebGL2Lighting } from './fracture/webglLighting';
import { loadProgress, sanitizeSeed, saveProgress } from './fracture/storage';
import type {
  AppView,
  ChassisId,
  FractureHudSnapshot,
  FractureInput,
  FractureStoredProgress,
  ReplayVerificationResult,
  SavedReplayEntry,
  TouchControlsMode,
  WeaponId,
} from './fracture/types';

const FIXED_DT = 1 / 60;

function generateRandomSeed(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FR-${suffix}`;
}

function getInitialSeed(fallbackSeed: string): string {
  if (typeof window === 'undefined') return fallbackSeed;
  try {
    const param = new URLSearchParams(window.location.search).get('seed');
    if (param && param.trim().length > 0) {
      return sanitizeSeed(param);
    }
  } catch {
    // Ignorar fallo de lectura de query string
  }
  return fallbackSeed;
}

export default function App() {
  const [progress, setProgress] = useState<FractureStoredProgress>(() => loadProgress());
  const [savedReplays, setSavedReplays] = useState<SavedReplayEntry[]>(() => loadSavedReplays());
  const [replayVerification, setReplayVerification] = useState<ReplayVerificationResult | null>(null);
  const [canSaveReplay, setCanSaveReplay] = useState<boolean>(false);
  const [exportedCode, setExportedCode] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [activeView, setActiveView] = useState<AppView>('play');
  const [seedInput, setSeedInput] = useState<string>(() => getInitialSeed(loadProgress().lastSeed));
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
    rendererRef.current = new FractureCanvasRenderer();
  }
  if (!glLightingRef.current) {
    glLightingRef.current = new FractureWebGL2Lighting();
  }
  if (!audioRef.current) {
    audioRef.current = new FractureAudioEngine(progress.muted);
  }

  const [hud, setHud] = useState<FractureHudSnapshot>(() => simRef.current!.getHudSnapshot());

  const inputRef = useRef<FractureInput>({
    throttle: 0,
    steer: 0,
    drift: false,
    turbo: false,
    fire: false,
    aimWorldX: 960,
    aimWorldY: 540,
  });
  const keysRef = useRef<Set<string>>(new Set());
  const pointerScreenRef = useRef<{ x: number; y: number; down: boolean }>({ x: 640, y: 360, down: false });
  const touchInputRef = useRef<{
    activeMove: boolean;
    activeAim: boolean;
    throttle: number;
    steer: number;
    aimDx: number;
    aimDy: number;
    fire: boolean;
    drift: boolean;
    turbo: boolean;
  }>({
    activeMove: false,
    activeAim: false,
    throttle: 0,
    steer: 0,
    aimDx: 0,
    aimDy: 0,
    fire: false,
    drift: false,
    turbo: false,
  });

  const showTouchControls =
    progress.touchMode === 'on' || (progress.touchMode === 'auto' && isTouchOrNarrow);

  const syncProgress = useCallback((updater: (prev: FractureStoredProgress) => FractureStoredProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const clearInputs = useCallback(() => {
    keysRef.current.clear();
    pointerScreenRef.current.down = false;
    touchInputRef.current.activeMove = false;
    touchInputRef.current.activeAim = false;
    touchInputRef.current.throttle = 0;
    touchInputRef.current.steer = 0;
    touchInputRef.current.aimDx = 0;
    touchInputRef.current.aimDy = 0;
    touchInputRef.current.fire = false;
    touchInputRef.current.drift = false;
    touchInputRef.current.turbo = false;
    inputRef.current.throttle = 0;
    inputRef.current.steer = 0;
    inputRef.current.drift = false;
    inputRef.current.turbo = false;
    inputRef.current.fire = false;
  }, []);

  const copyTextWithFallback = useCallback((text: string, label: string) => {
    setExportedCode(text);
    const showFallback = () => {
      const msg = `${label} listo en el campo de selección manual.`;
      setShareNotice(msg);
      setShareFeedback({ ok: true, text: msg });
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          const msg = `${label} copiado al portapapeles.`;
          setShareNotice(msg);
          setShareFeedback({ ok: true, text: msg });
        },
        showFallback,
      );
    } else {
      showFallback();
    }
  }, []);

  const startExpedition = useCallback(() => {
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
      return {
        ...p,
        lastSeed: cleanSeed,
        newWeaponsUsed: nextWeapons,
        biomesVisited: nextBiomes,
      };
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
    const runOpts = {
      seed: cleanSeed,
      chassisId: progress.selectedChassis,
      weaponId: progress.selectedWeapon,
      expeditionMode: 'campaign' as const,
      activeMutators: progress.activeMutators,
      reducedMotion: progress.reducedMotion,
      bestScore: progress.bestScore,
      bestWave: progress.bestWave,
      muted: progress.muted,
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
    } else if (sim.phase === 'PAUSED') {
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
      replaySessionRef.current.recordRouteChoice(sim.simTick, idx);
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
    const updated = saveReplayEntry(compiled.entry);
    lastSavedReplayRef.current = compiled.entry;
    setSavedReplays(updated);
    setReplayVerification(compiled.result);
    setCanSaveReplay(false);
    const code = encodeReplayCode(compiled.entry);
    setExportedCode(code);
    setShareNotice('Replay guardado y código FR1 generado.');
    if (compiled.result.verified) {
      syncProgress((p) => ({
        ...p,
        verifiedReplaysCount: p.verifiedReplaysCount + 1,
        activeGhostId: p.activeGhostId ?? compiled.entry.id,
      }));
    }
  }, [syncProgress]);

  const handleExportLastReplayCode = useCallback(() => {
    const target = lastSavedReplayRef.current ?? savedReplays[0];
    if (!target) return;
    const code = encodeReplayCode(target);
    copyTextWithFallback(code, 'Código de replay');
  }, [copyTextWithFallback, savedReplays]);

  const handleExportReplayCode = useCallback((id: string) => {
    const target = savedReplays.find((r) => r.id === id);
    if (!target) return;
    const code = encodeReplayCode(target);
    copyTextWithFallback(code, 'Código de replay');
  }, [copyTextWithFallback, savedReplays]);

  const handleImportReplayCode = useCallback((raw: string): boolean => {
    const result = importReplayCode(raw);
    if (!result.ok) {
      setShareFeedback({ ok: false, text: result.error });
      return false;
    }
    const updated = saveReplayEntry(result.entry);
    setSavedReplays(updated);
    setSeedInput(result.entry.seed);
    syncProgress((p) => ({
      ...p,
      lastSeed: result.entry.seed,
      activeGhostId: result.entry.id,
      importedReplaysCount: result.verified ? p.importedReplaysCount + 1 : p.importedReplaysCount,
      verifiedReplaysCount: result.verified ? p.verifiedReplaysCount + 1 : p.verifiedReplaysCount,
    }));
    const text = result.verified
      ? `Replay importado y verificado (0 divergencias) · Semilla ${result.entry.seed} · Fantasma activado.`
      : `Replay importado con aviso de divergencia en tick ${result.divergenceTick}.`;
    setShareFeedback({ ok: result.verified, text });
    return true;
  }, [syncProgress]);

  const handleCopySeedLink = useCallback(() => {
    const url = buildSeedShareUrl(sanitizeSeed(seedInput));
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => {
          const msg = `Enlace de semilla ${sanitizeSeed(seedInput)} copiado.`;
          setShareNotice(msg);
          setShareFeedback({ ok: true, text: msg });
        },
        () => {
          const msg = `Enlace listo: ${url}`;
          setShareNotice(msg);
          setShareFeedback({ ok: true, text: msg });
        },
      );
    } else {
      const msg = `Enlace listo: ${url}`;
      setShareNotice(msg);
      setShareFeedback({ ok: true, text: msg });
    }
  }, [seedInput]);

  const handlePlayReplay = useCallback((id: string) => {
    const entry = savedReplays.find((r) => r.id === id);
    if (!entry) return;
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
    sim.replayLabel = `Semilla ${entry.seed} · ${entry.score.toLocaleString('es-ES')} pts · Hash ${entry.finalHash}`;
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
    const next = deleteSavedReplay(id);
    setSavedReplays(next);
    syncProgress((p) => ({
      ...p,
      activeGhostId: p.activeGhostId === id ? null : p.activeGhostId,
    }));
  }, [syncProgress]);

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
    const unsub = sim.eventBus.on('fracture', (payload) => {
      audio.handleEvent(payload);
      if (sim.phase === 'REPLAY') return;

      if (payload.type === 'bossDefeated') {
        syncProgress((prev) => {
          const nextKinds =
            payload.bossKind && !prev.bossKindsDefeated.includes(payload.bossKind)
              ? [...prev.bossKindsDefeated, payload.bossKind]
              : prev.bossKindsDefeated;
          return {
            ...prev,
            bossesDefeated: prev.bossesDefeated + 1,
            bossKindsDefeated: nextKinds,
          };
        });
      } else if (payload.type === 'biomeChanged' && payload.biomeId) {
        const biomeId = payload.biomeId;
        syncProgress((prev) => ({
          ...prev,
          biomesVisited: prev.biomesVisited.includes(biomeId)
            ? prev.biomesVisited
            : [...prev.biomesVisited, biomeId],
        }));
      } else if (payload.type === 'tutorialCompleted') {
        syncProgress((prev) => ({
          ...prev,
          tutorialCompleted: true,
        }));
      } else if (payload.type === 'chainBlast' && typeof payload.count === 'number') {
        syncProgress((prev) => ({
          ...prev,
          maxChainSeen: Math.max(prev.maxChainSeen, payload.count ?? 0),
        }));
      } else if (payload.type === 'campaignVictory') {
        syncProgress((prev) => ({
          ...prev,
          campaignWins: prev.campaignWins + 1,
          bestScore: Math.max(prev.bestScore, sim.score),
          bestTimeSec: Math.max(prev.bestTimeSec, sim.elapsedSec),
          bestWave: Math.max(prev.bestWave, sim.wave),
          totalScrap: prev.totalScrap + sim.scrap,
          runsCompleted: prev.runsCompleted + 1,
          maxChainSeen: Math.max(prev.maxChainSeen, sim.chainDetonations),
        }));
      } else if (payload.type === 'gameOver' && sim.expeditionMode !== 'tutorial') {
        syncProgress((prev) => ({
          ...prev,
          bestScore: Math.max(prev.bestScore, sim.score),
          bestTimeSec: Math.max(prev.bestTimeSec, sim.elapsedSec),
          bestWave: Math.max(prev.bestWave, sim.wave),
          totalScrap: prev.totalScrap + sim.scrap,
          runsCompleted: prev.runsCompleted + 1,
          maxChainSeen: Math.max(prev.maxChainSeen, sim.chainDetonations),
        }));
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [syncProgress]);

  // Limpieza final de audio y contexto WebGL2 al desmontar la aplicación
  useEffect(() => {
    const audio = audioRef.current;
    const glLight = glLightingRef.current;
    return () => {
      audio?.dispose();
      glLight?.dispose();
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

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeView, clearInputs, toggleMute, togglePause]);

  // Bucle principal de simulación fija a 60 Hz y renderizado Canvas
  useEffect(() => {
    if (activeView !== 'play') return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudTimer = 0;

    const frame = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      accumulator += rawDt;

      const sim = simRef.current!;
      const renderer = rendererRef.current!;
      const audio = audioRef.current!;
      const canvas = canvasRef.current;

      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth;
        const cssH = canvas.clientHeight;
        if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
          canvas.width = Math.round(cssW * dpr);
          canvas.height = Math.round(cssH * dpr);
        }

        // Construir input frame combinando teclado/ratón y sticks táctiles (cuantizado para determinismo de replay)
        const keys = keysRef.current;
        const touch = touchInputRef.current;
        const kbThrottle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const kbSteer = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const throttle = touch.activeMove
          ? (Math.abs(touch.throttle) > 0.25 ? Math.sign(touch.throttle) : 0)
          : kbThrottle;
        const steer = touch.activeMove
          ? (Math.abs(touch.steer) > 0.25 ? Math.sign(touch.steer) : 0)
          : kbSteer;
        const worldAim = touch.activeAim && Math.hypot(touch.aimDx, touch.aimDy) > 0.08
          ? { x: sim.player.x + touch.aimDx * 260, y: sim.player.y + touch.aimDy * 260 }
          : renderer.screenToWorld(sim, pointerScreenRef.current.x, pointerScreenRef.current.y, cssW, cssH);

        inputRef.current.throttle = throttle;
        inputRef.current.steer = steer;
        inputRef.current.drift = keys.has('Space') || touch.drift;
        inputRef.current.turbo = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.turbo;
        inputRef.current.fire = touch.activeAim ? touch.fire : pointerScreenRef.current.down;
        inputRef.current.aimWorldX = Math.round(worldAim.x);
        inputRef.current.aimWorldY = Math.round(worldAim.y);

        while (accumulator >= FIXED_DT) {
          if (sim.phase === 'REPLAY' && replayPlayerRef.current && replayAdapterRef.current) {
            const steps = sim.replaySpeed;
            for (let s = 0; s < steps; s++) {
              const advanced = replayPlayerRef.current.playNextTick(replayAdapterRef.current);
              if (!advanced) break;
            }
            sim.replayProgress = replayPlayerRef.current.getProgress();
            sim.ghostState = null;
          } else {
            const wasPlaying = sim.phase === 'PLAYING';
            sim.step(FIXED_DT, inputRef.current);
            if (wasPlaying && sim.expeditionMode !== 'tutorial') {
              replaySessionRef.current.recordStep(sim, inputRef.current);
              sim.ghostState = activeGhostRef.current
                ? sampleGhostAtTick(activeGhostRef.current.ghost, sim.simTick)
                : null;
            }
          }
          accumulator -= FIXED_DT;
        }

        const speedRatio = Math.min(1, Math.hypot(sim.player.vx, sim.player.vy) / Math.max(1, sim.player.chassis.maxSpeed));
        audio.updateEngine(
          speedRatio,
          sim.player.isDrifting,
          sim.player.isTurbo,
          sim.phase === 'PLAYING' || sim.phase === 'REPLAY',
        );

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderer.render(ctx, sim, cssW, cssH, inputRef.current);
        }

        // Pasada WebGL2 PBR (normal map + roughness map + 12 luces dinámicas)
        const glCanvas = glCanvasRef.current;
        const glLight = glLightingRef.current;
        if (pbrEnabled && glCanvas && glLight && glLight.isAvailable()) {
          const assets = renderer.getBakedAssets(sim);
          glLight.render(glCanvas, sim, assets, cssW, cssH, Math.min(dpr, 1.5));
        }
      }

      hudTimer += rawDt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        setHud(sim.getHudSnapshot());
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      audioRef.current?.updateEngine(0, false, false, false);
    };
  }, [activeView, pbrEnabled]);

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
    <ErrorBoundary>
      <div className="h-screen flex flex-col bg-[#141619] text-[#eaecef] overflow-hidden">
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
            onStart={startExpedition}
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
            onToggleMutator={handleToggleMutator}
            onChangeTouchMode={handleChangeTouchMode}
            onToggleReducedMotion={handleToggleReducedMotion}
            onChangeSeed={(v) => setSeedInput(v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))}
            onRandomSeed={() => setSeedInput(generateRandomSeed())}
            onCopySeedLink={handleCopySeedLink}
            onPlayReplay={handlePlayReplay}
            onExportReplayCode={handleExportReplayCode}
            onImportReplayCode={handleImportReplayCode}
            onToggleGhost={handleToggleGhost}
            onDeleteReplay={handleDeleteReplay}
            onStartExpedition={startExpedition}
            onStartTutorial={startTutorial}
          />
        )}

        {activeView === 'contracts' && (
          <ContractsView recipeSummaries={audioRef.current!.recipeSummaries} />
        )}

        {activeView === 'guide' && <GuideView />}
      </div>
    </ErrorBoundary>
  );
}
