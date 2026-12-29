import { FRACTURE_PALETTE, FRACTURE_UI_TOKENS } from './fractureCore';

/**
 * Tokens de interfaz móviles derivados de la misma fuente única TS que la versión web.
 */
export const MOBILE_COLORS = {
  ...FRACTURE_PALETTE,
  ui: FRACTURE_UI_TOKENS,
  bg: FRACTURE_UI_TOKENS.bg,
  surface: FRACTURE_UI_TOKENS.surface,
  surfaceElevated: FRACTURE_UI_TOKENS.surfaceElevated,
  border: FRACTURE_UI_TOKENS.border,
  borderStrong: FRACTURE_UI_TOKENS.borderStrong,
  textPrimary: FRACTURE_UI_TOKENS.text,
  textSecondary: FRACTURE_UI_TOKENS.textSecondary,
  textMuted: FRACTURE_UI_TOKENS.textSecondary,
  accent: FRACTURE_UI_TOKENS.accent,
  accentInk: FRACTURE_UI_TOKENS.accentInk,
  success: FRACTURE_UI_TOKENS.success,
  error: FRACTURE_UI_TOKENS.error,
  warning: FRACTURE_UI_TOKENS.warning,
  overlay: FRACTURE_UI_TOKENS.scrimStrong,
  overlayHud: FRACTURE_UI_TOKENS.scrimHud,
  overlayMenu: FRACTURE_UI_TOKENS.scrimMenu,
  cardBg: 'rgba(23, 25, 31, 0.96)',
} as const;
