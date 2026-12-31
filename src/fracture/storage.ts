import { BIOME_ORDER, type BiomeId } from './biomes';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  DEFAULT_UNLOCKED_COSMETICS,
  sanitizeEquippedCosmetics,
  sanitizeUnlockedCosmetics,
} from './cosmetics';
import { DEFAULT_LOCALE, sanitizeLocale } from './i18n';
import { sanitizeMutatorIds } from './mutators';
import { createDefaultNarrativeState, sanitizeNarrativeState } from './narrative';
import {
  createWebLocalStorageAdapter,
  type AsyncKeyValueStorage,
  type SyncKeyValueStorage,
} from './platform';
import { DEFAULT_SEED, hashSeedToUint32, sanitizeSeed } from './seed';
import type {
  BossKind,
  ChassisId,
  FractureStoredProgress,
  StorageReadError,
  StorageResult,
  StorageWriteError,
  TouchControlsMode,
  WeaponId,
} from './types';

export { hashSeedToUint32, sanitizeSeed };

export const PROGRESS_STORAGE_KEY = 'fracture_arcadekernel_progress_v1';
export const PROGRESS_SCHEMA_VERSION = 1;

const VALID_CHASSIS: ReadonlySet<ChassisId> = new Set(['interceptor', 'siege', 'harpoon']);
const VALID_WEAPONS: ReadonlySet<WeaponId> = new Set(['cannon', 'rail', 'mortar', 'scatter', 'tesla']);
const VALID_TOUCH_MODES: ReadonlySet<TouchControlsMode> = new Set(['auto', 'on', 'off']);
const VALID_BIOMES: ReadonlySet<BiomeId> = new Set(BIOME_ORDER);
const VALID_BOSS_KINDS: ReadonlySet<BossKind> = new Set(['dredger_mk3', 'slag_sovereign', 'voltaic_guardian']);

let defaultSyncStorage: SyncKeyValueStorage | null = null;

function getDefaultStorage(): SyncKeyValueStorage {
  if (!defaultSyncStorage) {
    defaultSyncStorage = createWebLocalStorageAdapter();
  }
  return defaultSyncStorage;
}

function systemPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function classifyStorageWriteError(err: unknown): StorageWriteError {
  if (err && typeof err === 'object') {
    const name = (err as { name?: unknown }).name;
    const code = (err as { code?: unknown }).code;
    const message = String((err as { message?: unknown }).message ?? '');
    if (
      name === 'QuotaExceededError' ||
      name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      code === 22 ||
      code === 1014 ||
      /quota/i.test(message)
    ) {
      return 'quota-exceeded';
    }
  }
  return 'storage-unavailable';
}

export const DEFAULT_PROGRESS: FractureStoredProgress = {
  bestScore: 0,
  bestTimeSec: 0,
  bestWave: 0,
  totalScrap: 0,
  runsCompleted: 0,
  campaignWins: 0,
  bossesDefeated: 0,
  bossKindsDefeated: [],
  biomesVisited: ['patio_ocre'],
  newWeaponsUsed: [],
  importedReplaysCount: 0,
  tutorialCompleted: false,
  maxChainSeen: 0,
  verifiedReplaysCount: 0,
  selectedChassis: 'interceptor',
  selectedWeapon: 'cannon',
  activeMutators: [],
  activeGhostId: null,
  lastSeed: DEFAULT_SEED,
  muted: false,
  touchMode: 'auto',
  reducedMotion: false,
  locale: DEFAULT_LOCALE,
  steerSensitivity: 1.0,
  touchCountersteerAssist: false,
  unlockedCosmetics: [...DEFAULT_UNLOCKED_COSMETICS],
  equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  narrative: createDefaultNarrativeState(),
};

function sanitizeSetArray<T extends string>(raw: unknown, allowed: ReadonlySet<T>, fallback: T[] = []): T[] {
  if (!Array.isArray(raw)) return fallback;
  const out: T[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item as T) && !out.includes(item as T)) {
      out.push(item as T);
    }
  }
  return out;
}

/** Valida y normaliza un objeto de progreso leído de cualquier backend (localStorage, AsyncStorage, MMKV). */
export function sanitizeProgress(
  raw: unknown,
  defaultReduced = false,
): FractureStoredProgress {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
  }
  const parsed = raw as Partial<FractureStoredProgress>;
  const visited = sanitizeSetArray(parsed.biomesVisited, VALID_BIOMES, ['patio_ocre']);
  if (visited.length === 0) visited.push('patio_ocre');
    const unlockedCosmetics = sanitizeUnlockedCosmetics(parsed.unlockedCosmetics);
  return {
    bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
    bestTimeSec: typeof parsed.bestTimeSec === 'number' && Number.isFinite(parsed.bestTimeSec) ? Math.max(0, parsed.bestTimeSec) : 0,
    bestWave: typeof parsed.bestWave === 'number' && Number.isFinite(parsed.bestWave) ? Math.max(0, Math.floor(parsed.bestWave)) : 0,
    totalScrap: typeof parsed.totalScrap === 'number' && Number.isFinite(parsed.totalScrap) ? Math.max(0, Math.floor(parsed.totalScrap)) : 0,
    runsCompleted: typeof parsed.runsCompleted === 'number' && Number.isFinite(parsed.runsCompleted) ? Math.max(0, Math.floor(parsed.runsCompleted)) : 0,
    campaignWins: typeof parsed.campaignWins === 'number' && Number.isFinite(parsed.campaignWins) ? Math.max(0, Math.floor(parsed.campaignWins)) : 0,
    bossesDefeated: typeof parsed.bossesDefeated === 'number' && Number.isFinite(parsed.bossesDefeated) ? Math.max(0, Math.floor(parsed.bossesDefeated)) : 0,
    bossKindsDefeated: sanitizeSetArray(parsed.bossKindsDefeated, VALID_BOSS_KINDS),
    biomesVisited: visited,
    newWeaponsUsed: sanitizeSetArray(parsed.newWeaponsUsed, VALID_WEAPONS),
    importedReplaysCount: typeof parsed.importedReplaysCount === 'number' && Number.isFinite(parsed.importedReplaysCount) ? Math.max(0, Math.floor(parsed.importedReplaysCount)) : 0,
    tutorialCompleted: Boolean(parsed.tutorialCompleted),
    maxChainSeen: typeof parsed.maxChainSeen === 'number' && Number.isFinite(parsed.maxChainSeen) ? Math.max(0, Math.floor(parsed.maxChainSeen)) : 0,
    verifiedReplaysCount: typeof parsed.verifiedReplaysCount === 'number' && Number.isFinite(parsed.verifiedReplaysCount) ? Math.max(0, Math.floor(parsed.verifiedReplaysCount)) : 0,
    selectedChassis: parsed.selectedChassis && VALID_CHASSIS.has(parsed.selectedChassis) ? parsed.selectedChassis : 'interceptor',
    selectedWeapon: parsed.selectedWeapon && VALID_WEAPONS.has(parsed.selectedWeapon) ? parsed.selectedWeapon : 'cannon',
    activeMutators: sanitizeMutatorIds(parsed.activeMutators),
    activeGhostId: typeof parsed.activeGhostId === 'string' && parsed.activeGhostId.length > 0 ? parsed.activeGhostId : null,
    lastSeed: typeof parsed.lastSeed === 'string' ? sanitizeSeed(parsed.lastSeed) : DEFAULT_PROGRESS.lastSeed,
    muted: Boolean(parsed.muted),
    touchMode: parsed.touchMode && VALID_TOUCH_MODES.has(parsed.touchMode) ? parsed.touchMode : 'auto',
    reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaultReduced,
    locale: sanitizeLocale(parsed.locale),
    steerSensitivity:
      typeof parsed.steerSensitivity === 'number' && Number.isFinite(parsed.steerSensitivity)
        ? Math.max(0.7, Math.min(1.4, Math.round(parsed.steerSensitivity * 100) / 100))
        : 1.0,
    touchCountersteerAssist: Boolean(parsed.touchCountersteerAssist),
    unlockedCosmetics,
    equippedCosmetics: sanitizeEquippedCosmetics(parsed.equippedCosmetics, unlockedCosmetics),
    narrative: sanitizeNarrativeState(parsed.narrative),
  };
}

function parseProgressPayload(
  raw: string | null,
  defaultReduced: boolean,
): StorageResult<FractureStoredProgress, StorageReadError> {
  if (raw === null) {
    return { ok: false, error: 'missing' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: 'corrupt',
      detail: err instanceof Error ? err.message : 'JSON inválido',
    };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'corrupt', detail: 'Estructura de progreso no es un objeto' };
  }
  const versionField = (parsed as { schemaVersion?: unknown }).schemaVersion;
  if (versionField !== undefined && versionField !== PROGRESS_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'unsupported-version',
      detail: `schemaVersion=${String(versionField)} no soportada`,
    };
  }
  return { ok: true, value: sanitizeProgress(parsed, defaultReduced) };
}

function serializeProgress(progress: FractureStoredProgress): string {
  return JSON.stringify({
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    ...progress,
  });
}

/** Lectura explícita tipada (F-08): distingue missing, corrupt, unsupported-version y storage-unavailable. */
export function loadProgressResult(
  storage: SyncKeyValueStorage = getDefaultStorage(),
  defaultReduced = systemPrefersReducedMotion(),
): StorageResult<FractureStoredProgress, StorageReadError> {
  let raw: string | null;
  try {
    raw = storage.getItem(PROGRESS_STORAGE_KEY);
  } catch (err) {
    return {
      ok: false,
      error: 'storage-unavailable',
      detail: err instanceof Error ? err.message : 'Error leyendo almacenamiento',
    };
  }
  return parseProgressPayload(raw, defaultReduced);
}

/** Escritura explícita tipada (F-08): distingue quota-exceeded y storage-unavailable. */
export function saveProgressResult(
  next: FractureStoredProgress,
  storage: SyncKeyValueStorage = getDefaultStorage(),
): StorageResult<FractureStoredProgress, StorageWriteError> {
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, serializeProgress(next));
    return { ok: true, value: next };
  } catch (err) {
    return {
      ok: false,
      error: classifyStorageWriteError(err),
      detail: err instanceof Error ? err.message : 'Error escribiendo almacenamiento',
    };
  }
}

export function loadProgress(
  storage: SyncKeyValueStorage = getDefaultStorage(),
  defaultReduced = systemPrefersReducedMotion(),
): FractureStoredProgress {
  const res = loadProgressResult(storage, defaultReduced);
  if (res.ok) return res.value;
  if (res.error !== 'missing') {
    console.warn(`[FRACTURE][storage] loadProgress fallback (${res.error})`, res.detail ?? '');
  }
  return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
}

export function saveProgress(
  next: FractureStoredProgress,
  storage: SyncKeyValueStorage = getDefaultStorage(),
): StorageResult<FractureStoredProgress, StorageWriteError> {
  const res = saveProgressResult(next, storage);
  if (!res.ok) {
    console.warn(`[FRACTURE][storage] saveProgress failed (${res.error})`, res.detail ?? '');
  }
  return res;
}

/** Variantes asíncronas tipadas listas para AsyncStorage de Expo / React Native. */
export async function loadProgressAsyncResult(
  storage: AsyncKeyValueStorage,
  defaultReduced = false,
): Promise<StorageResult<FractureStoredProgress, StorageReadError>> {
  let raw: string | null;
  try {
    raw = await storage.getItem(PROGRESS_STORAGE_KEY);
  } catch (err) {
    return {
      ok: false,
      error: 'storage-unavailable',
      detail: err instanceof Error ? err.message : 'Error leyendo almacenamiento async',
    };
  }
  return parseProgressPayload(raw, defaultReduced);
}

export async function saveProgressAsyncResult(
  next: FractureStoredProgress,
  storage: AsyncKeyValueStorage,
): Promise<StorageResult<FractureStoredProgress, StorageWriteError>> {
  try {
    await storage.setItem(PROGRESS_STORAGE_KEY, serializeProgress(next));
    return { ok: true, value: next };
  } catch (err) {
    return {
      ok: false,
      error: classifyStorageWriteError(err),
      detail: err instanceof Error ? err.message : 'Error escribiendo almacenamiento async',
    };
  }
}

export async function loadProgressAsync(
  storage: AsyncKeyValueStorage,
  defaultReduced = false,
): Promise<FractureStoredProgress> {
  const res = await loadProgressAsyncResult(storage, defaultReduced);
  if (res.ok) return res.value;
  if (res.error !== 'missing') {
    console.warn(`[FRACTURE][storage] loadProgressAsync fallback (${res.error})`, res.detail ?? '');
  }
  return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
}

export async function saveProgressAsync(
  next: FractureStoredProgress,
  storage: AsyncKeyValueStorage,
): Promise<StorageResult<FractureStoredProgress, StorageWriteError>> {
  const res = await saveProgressAsyncResult(next, storage);
  if (!res.ok) {
    console.warn(`[FRACTURE][storage] saveProgressAsync failed (${res.error})`, res.detail ?? '');
  }
  return res;
}
