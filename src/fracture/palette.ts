import { createVisualTheme } from '@arcadekernel/gameplay-kit';

/**
 * Paleta solarizada industrial 60-30-10 definida en un único lugar semántico
 * usando createVisualTheme de @arcadekernel/gameplay-kit.
 */
export const FRACTURE_THEME = createVisualTheme('#22D3EE', '#F59E0B', '#EA580C');

/**
 * Fuente única de verdad de tokens de interfaz para DOM/CSS, Canvas chrome y clientes derivados.
 * No altera los colores tácticos del mundo (arena, enemigos, telegrafiados).
 */
export const FRACTURE_UI_TOKENS = {
  bg: '#0B0C0F',
  surface: '#17191F',
  surfaceElevated: '#22252D',
  border: '#2E323C',
  borderStrong: '#454A58',
  text: '#F4F3EF',
  textSecondary: '#9296A1',
  textMuted: '#9296A1',
  accent: '#FF633D',
  accentHover: '#FF7A59',
  accentActive: '#E54E29',
  accentInk: '#0B0C0F',
  success: '#3DDC97',
  error: '#FF4D6D',
  warning: '#E8C15D',
  scrimStrong: 'rgba(11, 12, 15, 0.84)',
  scrimHud: 'rgba(11, 12, 15, 0.82)',
  scrimMenu: 'rgba(11, 12, 15, 0.66)',
} as const;

export const FRACTURE_PALETTE = {
  // 60% arena solarizada de hormigón / ocre desaturado (baja luminancia)
  arenaBase: '#8A775D',
  arenaTileAlt: '#827057',
  arenaCrack: '#685944',
  arenaGrid: '#75644D',
  arenaDust: '#B6A282',
  arenaVignette: 'rgba(11, 12, 15, 0.36)',

  // 30% superficies estructurales alineadas con FRACTURE_UI_TOKENS
  chromeBg: FRACTURE_UI_TOKENS.bg,
  panelSurface: FRACTURE_UI_TOKENS.surface,
  panelBorder: FRACTURE_UI_TOKENS.border,
  wallBase: '#3A342E',
  wallTop: '#524940',
  wallEdge: '#27231E',
  wallHazard: '#D97706',
  shadow: 'rgba(18, 16, 13, 0.42)',
  skidMark: 'rgba(34, 29, 24, 0.46)',

  // 10% acentos de combate en arena (preservados para legibilidad)
  cyan: '#22D3EE',
  cyanCore: '#CCFBF1',
  cyanDeep: '#0E7490',
  amber: '#F59E0B',
  amberHot: '#FEF3C7',
  rust: '#EA580C',
  danger: FRACTURE_UI_TOKENS.error,
  scrap: '#EAB308',
  repair: FRACTURE_UI_TOKENS.success,
  white: FRACTURE_UI_TOKENS.text,
  inkDark: FRACTURE_UI_TOKENS.accentInk,

  // Vehículos
  hullInterceptor: '#2E3740',
  hullSiege: '#3B3934',
  hullHarpoon: '#2B3A3D',
  trimSteel: '#94A3B8',

  // Enemigos
  enemyBody: '#2B2420',
  enemyAccent: '#F59E0B',
  enemyHeavy: '#4A2B20',
  telegraphFill: 'rgba(245, 158, 11, 0.16)',
  telegraphStroke: '#F59E0B',
  dangerFill: 'rgba(234, 88, 12, 0.22)',
} as const;
