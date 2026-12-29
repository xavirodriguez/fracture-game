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
  hullHighlight: '#475569',
  hullShadow: '#1A1F24',
  hullSpec: '#E2E8F0',
  turretDark: '#334155',
  trimSteel: '#94A3B8',
  trimSteelLight: '#CBD5E1',
  treadBase: '#181512',
  treadLink: '#4B433B',

  // Humo, hollín y franjas de advertencia
  smokeDark: 'rgba(18, 16, 13, 0.55)',
  smokeLight: 'rgba(92, 84, 77, 0.45)',
  scorchCore: 'rgba(12, 10, 9, 0.58)',
  scorchFade: 'rgba(12, 10, 9, 0)',
  hazardDark: '#1C1917',
  rivetShadow: 'rgba(17, 19, 23, 0.85)',
  rivetGlint: 'rgba(226, 232, 240, 0.65)',
  seamDark: 'rgba(17, 19, 23, 0.72)',

  // Enemigos
  enemyBody: '#2B2420',
  enemyAccent: '#F59E0B',
  enemyHeavy: '#4A2B20',
  enemyPlateTop: '#5A5049',
  enemyPlateMid: '#2E2926',
  enemyPlateDark: '#181513',
  enemySteelDark: '#241F1B',
  enemyPlowMid: '#5C544D',
  enemyDroneTop: '#3C322B',
  enemyDroneTopMid: '#473B33',
  enemyDroneTopElite: '#52443E',
  enemyTurretTop: '#5E3426',
  enemyTurretTopElite: '#6E3B2B',
  enemyRammerTop: '#4B372B',
  enemyRammerTopElite: '#5B3D2C',
  enemyMinerTop: '#463A31',
  enemyShieldTop: '#603B2C',
  enemyArtilleryTop: '#4E3F34',
  enemyArtilleryTopElite: '#5E4B3C',
  enemyBeaconDim: '#57361E',
  enemyCavityDark: '#141110',
  minerDust: '#B6A282',
  eliteStroke: '#FDE68A',
  threatPulse: '#FF633D',
  pureWhite: '#FFFFFF',
  bossPlateVoltaic: '#1E293B',
  bossPlateVoltaicInner: '#121821',
  bossPlateSlag: '#2C1B14',
  bossPlateSlagInner: '#261712',
  bossPlateDredger: '#3B322A',
  bossPlateDredgerInner: '#241F1B',
  telegraphFill: 'rgba(245, 158, 11, 0.16)',
  telegraphStroke: '#F59E0B',
  dangerFill: 'rgba(234, 88, 12, 0.22)',
} as const;
