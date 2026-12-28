export type BiomeId = 'patio_ocre' | 'fundicion_ceniza' | 'salar_industrial';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  shortName: string;
  subtitle: string;
  /** Colores RGB [0..255] para el horneado procedural de hormigón/losas (capa 60% baja luminancia) */
  floorRgb: [number, number, number];
  floorDeltaRgb: [number, number, number];
  dustColor: string;
  dustRgb: [number, number, number];
  wallRgb: [number, number, number];
  wallRustRgb: [number, number, number];
  wallBaseHex: string;
  wallTopHex: string;
  /** Tinte de charco secundario (sustituye o matiza aceite/refrigerante conservando legibilidad) */
  primaryPuddleKind: 'oil' | 'slag' | 'brine';
  primaryPuddleColor: [string, string, string];
  primaryPuddleRim: string;
  /** Parámetros WebGL2 normalizados [0..1] para temperatura solar, dispersión Mie/Rayleigh y HDRI */
  sunTint: [number, number, number];
  mieColor: [number, number, number];
  rayleighColor: [number, number, number];
  hdriZenith: [number, number, number];
  hdriHorizon: [number, number, number];
  shaftColor: [number, number, number];
  /** Velo radial solarizado sutil de Canvas 2D */
  sunGlowInner: string;
  sunGlowMid: string;
  /** Etiqueta de acento sobrio para el HUD (siempre mantiene #22D3EE/#F59E0B en combate) */
  atmosphereLabel: string;
}

export const BIOME_ORDER: BiomeId[] = ['patio_ocre', 'fundicion_ceniza', 'salar_industrial'];

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  patio_ocre: {
    id: 'patio_ocre',
    name: 'Patio Ocre',
    shortName: 'Patio Ocre',
    subtitle: 'Hormigón solarizado y calima dorada',
    floorRgb: [138, 119, 93],
    floorDeltaRgb: [1.05, 0.96, 0.8],
    dustColor: '#B6A282',
    dustRgb: [204, 184, 148],
    wallRgb: [82, 73, 64],
    wallRustRgb: [38, 12, -12],
    wallBaseHex: '#3A342E',
    wallTopHex: '#524940',
    primaryPuddleKind: 'oil',
    primaryPuddleColor: ['rgba(38, 34, 30, 0.88)', 'rgba(20, 19, 18, 0.94)', 'rgba(14, 13, 12, 0.95)'],
    primaryPuddleRim: 'rgba(253, 230, 138, 0.24)',
    sunTint: [0.99, 0.89, 0.68],
    mieColor: [0.98, 0.78, 0.44],
    rayleighColor: [0.20, 0.34, 0.46],
    hdriZenith: [0.24, 0.34, 0.44],
    hdriHorizon: [0.76, 0.62, 0.42],
    shaftColor: [1.0, 0.86, 0.58],
    sunGlowInner: 'rgba(253, 230, 138, 0.11)',
    sunGlowMid: 'rgba(245, 158, 11, 0.03)',
    atmosphereLabel: 'Calima dorada',
  },
  fundicion_ceniza: {
    id: 'fundicion_ceniza',
    name: 'Fundición Ceniza',
    shortName: 'Fundición',
    subtitle: 'Basalto oscuro y escoria incandescente',
    floorRgb: [82, 76, 74],
    floorDeltaRgb: [1.04, 0.95, 0.92],
    dustColor: '#9A8C84',
    dustRgb: [182, 140, 116],
    wallRgb: [58, 52, 50],
    wallRustRgb: [52, 16, -6],
    wallBaseHex: '#272322',
    wallTopHex: '#3D3735',
    primaryPuddleKind: 'slag',
    primaryPuddleColor: ['rgba(92, 34, 16, 0.88)', 'rgba(54, 22, 14, 0.94)', 'rgba(24, 14, 12, 0.96)'],
    primaryPuddleRim: 'rgba(251, 146, 60, 0.34)',
    sunTint: [1.0, 0.76, 0.54],
    mieColor: [1.0, 0.52, 0.22],
    rayleighColor: [0.28, 0.24, 0.30],
    hdriZenith: [0.22, 0.19, 0.22],
    hdriHorizon: [0.74, 0.38, 0.22],
    shaftColor: [1.0, 0.66, 0.36],
    sunGlowInner: 'rgba(251, 146, 60, 0.12)',
    sunGlowMid: 'rgba(234, 88, 12, 0.04)',
    atmosphereLabel: 'Vapor térmico',
  },
  salar_industrial: {
    id: 'salar_industrial',
    name: 'Salar Industrial',
    shortName: 'Salar',
    subtitle: 'Costra mineral fría y salmuera especular',
    floorRgb: [122, 130, 136],
    floorDeltaRgb: [0.94, 1.0, 1.06],
    dustColor: '#B8C4CC',
    dustRgb: [198, 214, 224],
    wallRgb: [68, 76, 84],
    wallRustRgb: [14, 24, 34],
    wallBaseHex: '#2B3138',
    wallTopHex: '#434C56',
    primaryPuddleKind: 'brine',
    primaryPuddleColor: ['rgba(20, 68, 82, 0.86)', 'rgba(12, 46, 58, 0.92)', 'rgba(10, 22, 30, 0.94)'],
    primaryPuddleRim: 'rgba(125, 211, 252, 0.42)',
    sunTint: [0.88, 0.95, 1.0],
    mieColor: [0.72, 0.88, 0.98],
    rayleighColor: [0.16, 0.36, 0.54],
    hdriZenith: [0.18, 0.36, 0.52],
    hdriHorizon: [0.68, 0.80, 0.88],
    shaftColor: [0.82, 0.94, 1.0],
    sunGlowInner: 'rgba(186, 230, 253, 0.11)',
    sunGlowMid: 'rgba(34, 211, 238, 0.03)',
    atmosphereLabel: 'Viento mineral',
  },
};

export function getBiomeForSector(sector: number): BiomeConfig {
  const safe = Math.max(1, Math.floor(sector));
  const band = Math.floor((safe - 1) / 2) % BIOME_ORDER.length;
  return BIOMES[BIOME_ORDER[band]];
}

export function getBiomeById(id: BiomeId): BiomeConfig {
  return BIOMES[id] ?? BIOMES.patio_ocre;
}
