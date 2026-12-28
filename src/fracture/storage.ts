import { BIOME_ORDER, type BiomeId } from './biomes';
import { sanitizeMutatorIds } from './mutators';
import {
  createWebLocalStorageAdapter,
  type AsyncKeyValueStorage,
  type SyncKeyValueStorage,
} from './platform';
import { DEFAULT_SEED, hashSeedToUint32, sanitizeSeed } from './seed';
import {
  type BossKind,
  type ChassisId,
  type FractureStoredProgress,
  type TouchControlsMode,
  type WeaponId,
} from './types';

export { hashSeedToUint32, sanitizeSeed };

export const PROGRESS_STORAGE_KEY = 'fracture_arcadekernel_progress_v1';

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
  };
}

export function loadProgress(
  storage: SyncKeyValueStorage = getDefaultStorage(),
  defaultReduced = systemPrefersReducedMotion(),
): FractureStoredProgress {
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
    return sanitizeProgress(JSON.parse(raw), defaultReduced);
  } catch {
    return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
  }
}

export function saveProgress(
  next: FractureStoredProgress,
  storage: SyncKeyValueStorage = getDefaultStorage(),
): void {
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Almacenamiento lleno o bloqueado; continuar sin interrumpir el juego.
  }
}

/** Variante asíncrona lista para AsyncStorage de Expo / React Native. */
export async function loadProgressAsync(
  storage: AsyncKeyValueStorage,
  defaultReduced = false,
): Promise<FractureStoredProgress> {
  try {
    const raw = await storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
    return sanitizeProgress(JSON.parse(raw), defaultReduced);
  } catch {
    return { ...DEFAULT_PROGRESS, reducedMotion: defaultReduced };
  }
}

/** Variante asíncrona lista para AsyncStorage de Expo / React Native. */
export async function saveProgressAsync(
  next: FractureStoredProgress,
  storage: AsyncKeyValueStorage,
): Promise<void> {
  try {
    await storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Almacenamiento lleno o bloqueado; continuar sin interrumpir el juego.
  }
}
