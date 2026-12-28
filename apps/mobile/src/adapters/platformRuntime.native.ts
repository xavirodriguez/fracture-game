import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { AccessibilityInfo, AppState } from 'react-native';
import {
  createDefaultClock,
  type AppLifecycleAdapter,
  type AsyncKeyValueStorage,
  type ClipboardAdapter,
  type FrameScheduler,
  type HapticEvent,
  type HapticsAdapter,
} from '../fractureCore';

export interface NativePlatformRuntime {
  storage: AsyncKeyValueStorage;
  clock: ReturnType<typeof createDefaultClock>;
  scheduler: FrameScheduler;
  clipboard: ClipboardAdapter;
  haptics: HapticsAdapter;
  lifecycle: AppLifecycleAdapter;
  setReducedMotionCache(enabled: boolean): void;
  readInitialSeedParamAsync(): Promise<string | null>;
}

function createAsyncStorageAdapter(): AsyncKeyValueStorage {
  return {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => AsyncStorage.setItem(key, value),
    removeItem: (key) => AsyncStorage.removeItem(key),
  };
}

function createExpoHapticsAdapter(): HapticsAdapter {
  const triggerImpact = (style: Haptics.ImpactFeedbackStyle) => {
    void Haptics.impactAsync(style).catch(() => undefined);
  };
  const triggerNotification = (type: Haptics.NotificationFeedbackType) => {
    void Haptics.notificationAsync(type).catch(() => undefined);
  };

  return {
    trigger: (event: HapticEvent) => {
      switch (event) {
        case 'fire_light':
        case 'pickup':
        case 'ui_select':
        case 'impact_light':
          triggerImpact(Haptics.ImpactFeedbackStyle.Light);
          break;
        case 'fire_heavy':
        case 'graze':
        case 'turbo':
        case 'impact_medium':
          triggerImpact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case 'impact_heavy':
          triggerImpact(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case 'victory':
          triggerNotification(Haptics.NotificationFeedbackType.Success);
          break;
      }
    },
  };
}

export function createNativePlatformRuntime(): NativePlatformRuntime {
  const storage = createAsyncStorageAdapter();
  const clock = createDefaultClock();
  let reducedMotion = false;
  let initialSeedCache: string | null = null;

  const scheduler: FrameScheduler = {
    requestFrame: (cb) => requestAnimationFrame(cb),
    cancelFrame: (id) => cancelAnimationFrame(id),
  };

  const clipboard: ClipboardAdapter = {
    writeText: async (text) => {
      try {
        await Clipboard.setStringAsync(text);
        return true;
      } catch {
        return false;
      }
    },
  };

  const lifecycle: AppLifecycleAdapter = {
    onBackground: (listener) => {
      const sub = AppState.addEventListener('change', (nextState) => {
        if (nextState !== 'active') {
          listener();
        }
      });
      return () => sub.remove();
    },
    prefersReducedMotion: () => reducedMotion,
    getInitialSeedParam: () => initialSeedCache,
    getBaseShareUrl: () => {
      try {
        return Linking.createURL('play');
      } catch {
        return 'fracture://play';
      }
    },
  };

  // Seed initial reduced-motion preference asynchronously on boot
  void AccessibilityInfo.isReduceMotionEnabled()
    .then((enabled) => {
      reducedMotion = Boolean(enabled);
    })
    .catch(() => undefined);

  return {
    storage,
    clock,
    scheduler,
    clipboard,
    haptics: createExpoHapticsAdapter(),
    lifecycle,
    setReducedMotionCache: (enabled: boolean) => {
      reducedMotion = enabled;
    },
    readInitialSeedParamAsync: async () => {
      try {
        const url = await Linking.getInitialURL();
        if (!url) return null;
        const parsed = Linking.parse(url);
        const raw = parsed.queryParams?.seed;
        const val = Array.isArray(raw) ? raw[0] : raw;
        if (typeof val === 'string' && val.trim().length > 0) {
          initialSeedCache = val.trim();
          return initialSeedCache;
        }
      } catch {
        // Ignore malformed deep links
      }
      return null;
    },
  };
}
