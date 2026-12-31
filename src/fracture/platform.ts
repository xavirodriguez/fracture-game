import type { FractureEventPayload } from './types';

/**
 * Interfaces de plataforma para desacoplar completamente el núcleo de FRACTURE
 * de APIs exclusivas del navegador (localStorage, window, performance, clipboard, rAF).
 * Permite conectar adaptadores nativos de Expo / React Native (AsyncStorage, MMKV,
 * expo-haptics, expo-clipboard, AppState, Linking) sin tocar la simulación.
 */

export interface SyncKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AsyncKeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface ClockAdapter {
  now(): number;
}

export interface FrameScheduler {
  requestFrame(callback: (timeMs: number) => void): number;
  cancelFrame(id: number): void;
}

export interface ClipboardAdapter {
  writeText(text: string): Promise<boolean>;
}

export type HapticEvent =
  | 'fire_light'
  | 'fire_heavy'
  | 'impact_light'
  | 'impact_medium'
  | 'impact_heavy'
  | 'graze'
  | 'turbo'
  | 'pickup'
  | 'ui_select'
  | 'victory';

export interface HapticsAdapter {
  trigger(event: HapticEvent): void;
}

export interface AppLifecycleAdapter {
  onBackground(listener: () => void): () => void;
  prefersReducedMotion(): boolean;
  getInitialSeedParam(): string | null;
  getBaseShareUrl(): string | null;
}

export interface PlatformRuntime {
  storage: SyncKeyValueStorage;
  clock: ClockAdapter;
  scheduler: FrameScheduler;
  clipboard: ClipboardAdapter;
  haptics: HapticsAdapter;
  lifecycle: AppLifecycleAdapter;
}

/** Almacén en memoria (ideal para pruebas headless y como fallback seguro en SSR/Hermes). */
export function createMemoryStorageAdapter(): SyncKeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

/** Adaptador síncrono de localStorage seguro cuando window no existe. */
export function createWebLocalStorageAdapter(): SyncKeyValueStorage {
  const fallback = createMemoryStorageAdapter();
  return {
    getItem: (key) => {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(key);
        }
      } catch {
        // Ignorar bloqueo de almacenamiento
      }
      return fallback.getItem(key);
    },
    setItem: (key, value) => {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
          return;
        }
      } catch (err) {
        throw err;
      }
      fallback.setItem(key, value);
    },
    removeItem: (key) => {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
          return;
        }
      } catch {
        // Ignorar fallo
      }
      fallback.removeItem(key);
    },
  };
}

/** Convierte un almacenamiento síncrono (MMKV / localStorage / memoria) en interfaz asíncrona. */
export function toAsyncStorageAdapter(sync: SyncKeyValueStorage): AsyncKeyValueStorage {
  return {
    getItem: async (key) => sync.getItem(key),
    setItem: async (key, value) => {
      sync.setItem(key, value);
    },
    removeItem: async (key) => {
      sync.removeItem(key);
    },
  };
}

/** Reloj monotónico compatible con navegadores, Node y Hermes. */
export function createDefaultClock(): ClockAdapter {
  return {
    now: () => {
      if (typeof globalThis !== 'undefined' && typeof globalThis.performance?.now === 'function') {
        return globalThis.performance.now();
      }
      return Date.now();
    },
  };
}

/** Mapeo puro de eventos de simulación a pulsos hápticos (Web Vibration o expo-haptics en Android). */
export function mapEventToHaptic(event: FractureEventPayload): HapticEvent | null {
  switch (event.type) {
    case 'playerFired':
      return event.weapon === 'mortar' || event.weapon === 'rail' || event.weapon === 'scatter'
        ? 'fire_heavy'
        : 'fire_light';
    case 'driftGraze':
    case 'nearMiss':
      return 'graze';
    case 'driftExit':
    case 'turboStart':
      return 'turbo';
    case 'maneuver':
    case 'tractionRecovered':
      return 'ui_select';
    case 'collisionImpact':
      if ((event.severity ?? 0) >= 0.72 && !event.tangential) return 'impact_heavy';
      if ((event.severity ?? 0) >= 0.36) return 'impact_medium';
      return 'impact_light';
    case 'barricadeDamaged':
      return 'impact_light';
    case 'barricadeDestroyed':
      return 'impact_medium';
    case 'impactSeverity':
      if (event.impactTier === 'boss_phase' || event.impactTier === 'chain') return 'impact_medium';
      if (event.impactTier === 'weak_point' || event.impactTier === 'critical') return 'impact_light';
      return null;
    case 'chainReaction':
      return 'impact_medium';
    case 'sectorEventStarted':
      return 'impact_medium';
    case 'sectorEventResolved':
      return event.sectorEventOutcome === 'intercepted' || event.sectorEventOutcome === 'cleared'
        ? 'victory'
        : 'ui_select';
    case 'challengeGatePassed':
      return 'pickup';
    case 'playerHit':
      return 'impact_heavy';
    case 'barrelExploded':
    case 'chainBlast':
    case 'bossPhase':
      return 'impact_medium';
    case 'enemyKilled':
      return 'impact_light';
    case 'bossDefeated':
    case 'campaignVictory':
    case 'challengeCompleted':
    case 'tutorialCompleted':
      return 'victory';
    case 'pickupCollected':
      return 'pickup';
    case 'routeSelected':
      return 'ui_select';
    case 'weatherChanged':
      return event.weatherPhase === 'warning' ? 'impact_light' : null;
    case 'synergyUnlocked':
      return 'victory';
    case 'synergyTriggered':
      return event.synergyId === 'overcharged_ram' ? 'impact_medium' : 'graze';
    case 'storyPropScanned':
      return 'pickup';
    case 'storyPropDestroyed':
      return 'impact_medium';
    case 'relicRecovered':
      return 'victory';
    default:
      return null;
  }
}

const HAPTIC_DURATION_MS: Record<HapticEvent, number> = {
  fire_light: 8,
  fire_heavy: 18,
  impact_light: 12,
  impact_medium: 24,
  impact_heavy: 40,
  graze: 14,
  turbo: 20,
  pickup: 10,
  ui_select: 10,
  victory: 55,
};

/** Háptica de navegador con navigator.vibrate (Android Chrome / WebView); no-op silencioso en otros. */
export function createWebHapticsAdapter(): HapticsAdapter {
  return {
    trigger: (event) => {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(HAPTIC_DURATION_MS[event]);
        }
      } catch {
        // Algunos dispositivos bloquean vibración sin interacción previa
      }
    },
  };
}

export function createNoopHapticsAdapter(): HapticsAdapter {
  return {
    trigger: () => undefined,
  };
}

/** Adaptador de plataforma completo para entorno Web (React + Vite). */
export function createWebPlatformRuntime(): PlatformRuntime {
  const storage = createWebLocalStorageAdapter();
  const clock = createDefaultClock();

  const scheduler: FrameScheduler = {
    requestFrame: (cb) => {
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        return window.requestAnimationFrame(cb);
      }
      return setTimeout(() => cb(clock.now()), 16) as unknown as number;
    },
    cancelFrame: (id) => {
      if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(id);
      } else {
        clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
      }
    },
  };

  const clipboard: ClipboardAdapter = {
    writeText: async (text) => {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    },
  };

  const lifecycle: AppLifecycleAdapter = {
    onBackground: (listener) => {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return () => undefined;
      }
      const onVisibility = () => {
        if (document.hidden) listener();
      };
      window.addEventListener('blur', listener);
      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        window.removeEventListener('blur', listener);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    },
    prefersReducedMotion: () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    getInitialSeedParam: () => {
      if (typeof window === 'undefined') return null;
      try {
        const param = new URLSearchParams(window.location.search).get('seed');
        return param && param.trim().length > 0 ? param : null;
      } catch {
        return null;
      }
    },
    getBaseShareUrl: () => (typeof window !== 'undefined' ? window.location.href : null),
  };

  return {
    storage,
    clock,
    scheduler,
    clipboard,
    haptics: createWebHapticsAdapter(),
    lifecycle,
  };
}

/** Adaptador headless sin APIs de DOM (útil para tests, Node y bootstrap inicial en Expo). */
export function createHeadlessPlatformRuntime(): PlatformRuntime {
  const storage = createMemoryStorageAdapter();
  const clock = createDefaultClock();
  return {
    storage,
    clock,
    scheduler: {
      requestFrame: (cb) => setTimeout(() => cb(clock.now()), 16) as unknown as number,
      cancelFrame: (id) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>),
    },
    clipboard: {
      writeText: async () => false,
    },
    haptics: createNoopHapticsAdapter(),
    lifecycle: {
      onBackground: () => () => undefined,
      prefersReducedMotion: () => false,
      getInitialSeedParam: () => null,
      getBaseShareUrl: () => null,
    },
  };
}
