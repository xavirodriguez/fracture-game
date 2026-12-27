import { createVisualTheme } from '@arcadekernel/gameplay-kit';

/**
 * Paleta solarizada industrial 60-30-10 definida en un único lugar semántico
 * usando createVisualTheme de @arcadekernel/gameplay-kit.
 */
export const FRACTURE_THEME = createVisualTheme('#22D3EE', '#F59E0B', '#EA580C');

export const FRACTURE_PALETTE = {
  // 60% arena solarizada de hormigón / ocre desaturado (baja luminancia)
  arenaBase: '#8A775D',
  arenaTileAlt: '#827057',
  arenaCrack: '#685944',
  arenaGrid: '#75644D',
  arenaDust: '#B6A282',
  arenaVignette: 'rgba(20, 22, 25, 0.34)',

  // 30% superficies estructurales e industrial slate
  chromeBg: '#141619',
  panelSurface: '#1C1F24',
  panelBorder: '#2E333C',
  wallBase: '#3A342E',
  wallTop: '#524940',
  wallEdge: '#27231E',
  wallHazard: '#D97706',
  shadow: 'rgba(18, 16, 13, 0.42)',
  skidMark: 'rgba(34, 29, 24, 0.46)',

  // 10% acentos de acción (cian máquina + ámbar industrial)
  cyan: '#22D3EE',
  cyanCore: '#CCFBF1',
  cyanDeep: '#0E7490',
  amber: '#F59E0B',
  amberHot: '#FEF3C7',
  rust: '#EA580C',
  danger: '#DC2626',
  scrap: '#EAB308',
  repair: '#34D399',
  white: '#F8FAFC',
  inkDark: '#111317',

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
