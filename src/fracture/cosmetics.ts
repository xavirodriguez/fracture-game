import type {
  CosmeticCategory,
  CosmeticId,
  CosmeticItem,
  EquippedCosmetics,
  FractureStoredProgress,
  LiveryId,
  ReticleCosmeticId,
  TrailCosmeticId,
} from './types';

export const COSMETIC_CATALOG: readonly CosmeticItem[] = [
  // Liveries
  {
    id: 'industrial',
    category: 'livery',
    price: 0,
    isBase: true,
    swatchPrimary: '#E3DED3',
    swatchSecondary: '#8B909C',
    swatchAccent: '#FF633D',
  },
  {
    id: 'amber_oxide',
    category: 'livery',
    price: 120,
    isBase: false,
    swatchPrimary: '#E59A46',
    swatchSecondary: '#6F4A31',
    swatchAccent: '#FFD166',
  },
  {
    id: 'voltaic_frost',
    category: 'livery',
    price: 260,
    isBase: false,
    swatchPrimary: '#D8EEF7',
    swatchSecondary: '#547387',
    swatchAccent: '#4DD0E1',
  },
  {
    id: 'charcoal_night',
    category: 'livery',
    price: 450,
    isBase: false,
    swatchPrimary: '#2D313B',
    swatchSecondary: '#16181F',
    swatchAccent: '#FF4D6D',
  },
  // Trails
  {
    id: 'tactical_rubber',
    category: 'trail',
    price: 0,
    isBase: true,
    swatchPrimary: '#1A1C22',
    swatchSecondary: '#FF7D3B',
    swatchAccent: '#FF5138',
  },
  {
    id: 'solar_ember',
    category: 'trail',
    price: 120,
    isBase: false,
    swatchPrimary: '#4A2414',
    swatchSecondary: '#FFB347',
    swatchAccent: '#FF6B2B',
  },
  {
    id: 'cyan_arc',
    category: 'trail',
    price: 260,
    isBase: false,
    swatchPrimary: '#112A36',
    swatchSecondary: '#59E8FF',
    swatchAccent: '#25B7D3',
  },
  {
    id: 'acid_emerald',
    category: 'trail',
    price: 450,
    isBase: false,
    swatchPrimary: '#163024',
    swatchSecondary: '#4FFFA0',
    swatchAccent: '#2AD07C',
  },
  // Reticles
  {
    id: 'standard',
    category: 'reticle',
    price: 0,
    isBase: true,
    swatchPrimary: '#FF633D',
    swatchSecondary: '#F4F3EF',
    swatchAccent: '#FF633D',
  },
  {
    id: 'industrial_cross',
    category: 'reticle',
    price: 120,
    isBase: false,
    swatchPrimary: '#E8C15D',
    swatchSecondary: '#F4F3EF',
    swatchAccent: '#E8C15D',
  },
  {
    id: 'cyan_diamond',
    category: 'reticle',
    price: 260,
    isBase: false,
    swatchPrimary: '#4DD0E1',
    swatchSecondary: '#E6FAFD',
    swatchAccent: '#4DD0E1',
  },
  {
    id: 'mortar_ring',
    category: 'reticle',
    price: 450,
    isBase: false,
    swatchPrimary: '#3DDC97',
    swatchSecondary: '#F4F3EF',
    swatchAccent: '#3DDC97',
  },
] as const;

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  livery: 'industrial',
  trail: 'tactical_rubber',
  reticle: 'standard',
};

export const DEFAULT_UNLOCKED_COSMETICS: readonly CosmeticId[] = [
  'industrial',
  'tactical_rubber',
  'standard',
];

const COSMETIC_BY_ID: ReadonlyMap<string, CosmeticItem> = new Map(
  COSMETIC_CATALOG.map((item) => [item.id, item]),
);

const VALID_LIVERIES: ReadonlySet<string> = new Set<LiveryId>([
  'industrial',
  'amber_oxide',
  'voltaic_frost',
  'charcoal_night',
]);
const VALID_TRAILS: ReadonlySet<string> = new Set<TrailCosmeticId>([
  'tactical_rubber',
  'solar_ember',
  'cyan_arc',
  'acid_emerald',
]);
const VALID_RETICLES: ReadonlySet<string> = new Set<ReticleCosmeticId>([
  'standard',
  'industrial_cross',
  'cyan_diamond',
  'mortar_ring',
]);

export function getCosmeticById(id: string | null | undefined): CosmeticItem | undefined {
  if (!id) return undefined;
  return COSMETIC_BY_ID.get(id);
}

export function getCosmeticsByCategory(category: CosmeticCategory): CosmeticItem[] {
  return COSMETIC_CATALOG.filter((item) => item.category === category);
}

export function sanitizeUnlockedCosmetics(raw: unknown): string[] {
  const out: string[] = [...DEFAULT_UNLOCKED_COSMETICS];
  if (!Array.isArray(raw)) return out;
  for (const id of raw) {
    if (typeof id === 'string' && COSMETIC_BY_ID.has(id) && !out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

export function sanitizeEquippedCosmetics(
  raw: unknown,
  unlocked: readonly string[],
): EquippedCosmetics {
  const unlockedSet = new Set(unlocked);
  const src = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<EquippedCosmetics>;
  const livery: LiveryId =
    typeof src.livery === 'string' && VALID_LIVERIES.has(src.livery) && unlockedSet.has(src.livery)
      ? src.livery
      : 'industrial';
  const trail: TrailCosmeticId =
    typeof src.trail === 'string' && VALID_TRAILS.has(src.trail) && unlockedSet.has(src.trail)
      ? src.trail
      : 'tactical_rubber';
  const reticle: ReticleCosmeticId =
    typeof src.reticle === 'string' && VALID_RETICLES.has(src.reticle) && unlockedSet.has(src.reticle)
      ? src.reticle
      : 'standard';
  return { livery, trail, reticle };
}

export function getEquippedCosmetics(progress: FractureStoredProgress): EquippedCosmetics {
  const unlocked = sanitizeUnlockedCosmetics(progress.unlockedCosmetics);
  return sanitizeEquippedCosmetics(progress.equippedCosmetics, unlocked);
}

export type CosmeticPurchaseFailure = 'unknown' | 'already-owned' | 'insufficient-scrap';

export interface CosmeticMutationResult {
  ok: boolean;
  progress: FractureStoredProgress;
  reason?: CosmeticPurchaseFailure | 'not-owned';
}

/** Pure atomic purchase reducer: validates existence, ownership, and scrap balance, then equips the bought cosmetic. */
export function purchaseCosmetic(
  progress: FractureStoredProgress,
  id: string,
): CosmeticMutationResult {
  const item = COSMETIC_BY_ID.get(id);
  if (!item) {
    return { ok: false, progress, reason: 'unknown' };
  }
  const unlocked = sanitizeUnlockedCosmetics(progress.unlockedCosmetics);
  if (unlocked.includes(item.id)) {
    return { ok: false, progress, reason: 'already-owned' };
  }
  const balance = Math.max(0, Math.floor(progress.totalScrap));
  if (balance < item.price) {
    return { ok: false, progress, reason: 'insufficient-scrap' };
  }
  const nextUnlocked = [...unlocked, item.id];
  const currentEquipped = sanitizeEquippedCosmetics(progress.equippedCosmetics, nextUnlocked);
  const nextEquipped: EquippedCosmetics = { ...currentEquipped };
  if (item.category === 'livery') nextEquipped.livery = item.id as LiveryId;
  if (item.category === 'trail') nextEquipped.trail = item.id as TrailCosmeticId;
  if (item.category === 'reticle') nextEquipped.reticle = item.id as ReticleCosmeticId;

  return {
    ok: true,
    progress: {
      ...progress,
      totalScrap: balance - item.price,
      unlockedCosmetics: nextUnlocked,
      equippedCosmetics: nextEquipped,
    },
  };
}

/** Pure equip reducer: refuses unowned items and preserves deterministic state isolation. */
export function equipCosmetic(
  progress: FractureStoredProgress,
  id: string,
): CosmeticMutationResult {
  const item = COSMETIC_BY_ID.get(id);
  if (!item) {
    return { ok: false, progress, reason: 'unknown' };
  }
  const unlocked = sanitizeUnlockedCosmetics(progress.unlockedCosmetics);
  if (!unlocked.includes(item.id)) {
    return { ok: false, progress, reason: 'not-owned' };
  }
  const currentEquipped = sanitizeEquippedCosmetics(progress.equippedCosmetics, unlocked);
  const nextEquipped: EquippedCosmetics = { ...currentEquipped };
  if (item.category === 'livery') nextEquipped.livery = item.id as LiveryId;
  if (item.category === 'trail') nextEquipped.trail = item.id as TrailCosmeticId;
  if (item.category === 'reticle') nextEquipped.reticle = item.id as ReticleCosmeticId;

  return {
    ok: true,
    progress: {
      ...progress,
      unlockedCosmetics: unlocked,
      equippedCosmetics: nextEquipped,
    },
  };
}

export interface LiveryStyle {
  bodyTop: string;
  bodyMid: string;
  bodyBottom: string;
  bodyShadow: string;
  plateFill: string;
  trimStroke: string;
  turretTop: string;
  turretMid: string;
  accent: string;
  cockpitGlow: string;
}

const LIVERY_STYLES: Readonly<Record<LiveryId, LiveryStyle>> = {
  industrial: {
    bodyTop: '#ECE8DF',
    bodyMid: '#C7C3B8',
    bodyBottom: '#787C86',
    bodyShadow: '#23262F',
    plateFill: '#9B9FA8',
    trimStroke: '#1D1F26',
    turretTop: '#E5E0D5',
    turretMid: '#9DA1AA',
    accent: '#FF633D',
    cockpitGlow: '#FFD08A',
  },
  amber_oxide: {
    bodyTop: '#F1B36B',
    bodyMid: '#D47F34',
    bodyBottom: '#6B3D20',
    bodyShadow: '#25170E',
    plateFill: '#8E5A35',
    trimStroke: '#1F130B',
    turretTop: '#F5C484',
    turretMid: '#B16A2E',
    accent: '#FFD166',
    cockpitGlow: '#FFE79A',
  },
  voltaic_frost: {
    bodyTop: '#E6F4FA',
    bodyMid: '#9EC2D6',
    bodyBottom: '#3E5E73',
    bodyShadow: '#16242E',
    plateFill: '#6B91A8',
    trimStroke: '#12202A',
    turretTop: '#F0FAFF',
    turretMid: '#7EA5BC',
    accent: '#4DD0E1',
    cockpitGlow: '#9BF4FF',
  },
  charcoal_night: {
    bodyTop: '#4B505E',
    bodyMid: '#2D313B',
    bodyBottom: '#15171D',
    bodyShadow: '#0A0B0F',
    plateFill: '#3B3F4B',
    trimStroke: '#090A0D',
    turretTop: '#565C6C',
    turretMid: '#292D36',
    accent: '#FF4D6D',
    cockpitGlow: '#FF8AA0',
  },
};

export function getLiveryStyle(id?: LiveryId | null): LiveryStyle {
  return (id && LIVERY_STYLES[id]) || LIVERY_STYLES.industrial;
}

export interface TrailStyle {
  skidColor: string;
  sparkColor: string;
  turboCore: string;
  turboGlow: string;
  trailRgb: string;
}

const TRAIL_STYLES: Readonly<Record<TrailCosmeticId, TrailStyle>> = {
  tactical_rubber: {
    skidColor: 'rgba(18,20,25,0.42)',
    sparkColor: '#FFBA5A',
    turboCore: '#FFF1B8',
    turboGlow: '#FF633D',
    trailRgb: '255,112,67',
  },
  solar_ember: {
    skidColor: 'rgba(64,24,10,0.46)',
    sparkColor: '#FFE066',
    turboCore: '#FFF5CC',
    turboGlow: '#FF7A21',
    trailRgb: '255,168,52',
  },
  cyan_arc: {
    skidColor: 'rgba(10,44,58,0.46)',
    sparkColor: '#8DF6FF',
    turboCore: '#E8FDFF',
    turboGlow: '#32C8E8',
    trailRgb: '77,208,225',
  },
  acid_emerald: {
    skidColor: 'rgba(12,48,32,0.46)',
    sparkColor: '#98FFC8',
    turboCore: '#E8FFF2',
    turboGlow: '#3DDC97',
    trailRgb: '61,220,151',
  },
};

export function getTrailStyle(id?: TrailCosmeticId | null): TrailStyle {
  return (id && TRAIL_STYLES[id]) || TRAIL_STYLES.tactical_rubber;
}

export interface ReticleStyle {
  color: string;
  ringFill: string;
  shape: 'standard' | 'industrial_cross' | 'cyan_diamond' | 'mortar_ring';
}

const RETICLE_STYLES: Readonly<Record<ReticleCosmeticId, ReticleStyle>> = {
  standard: {
    color: '#FF633D',
    ringFill: 'rgba(255,99,61,0.10)',
    shape: 'standard',
  },
  industrial_cross: {
    color: '#E8C15D',
    ringFill: 'rgba(232,193,93,0.12)',
    shape: 'industrial_cross',
  },
  cyan_diamond: {
    color: '#4DD0E1',
    ringFill: 'rgba(77,208,225,0.12)',
    shape: 'cyan_diamond',
  },
  mortar_ring: {
    color: '#3DDC97',
    ringFill: 'rgba(61,220,151,0.12)',
    shape: 'mortar_ring',
  },
};

export function getReticleStyle(id?: ReticleCosmeticId | null): ReticleStyle {
  return (id && RETICLE_STYLES[id]) || RETICLE_STYLES.standard;
}
