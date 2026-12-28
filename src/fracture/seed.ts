/**
 * Utilidades puras de semilla (sin dependencias de DOM, window ni localStorage).
 * Seguras para Web, Node y React Native / Expo (motor Hermes).
 */

export const DEFAULT_SEED = 'FR-4026';

export function sanitizeSeed(raw: string, fallback = DEFAULT_SEED): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function hashSeedToUint32(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 1 : h;
}

export function generateRandomSeed(randomFn: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(randomFn() * chars.length)];
  }
  return `FR-${suffix}`;
}
