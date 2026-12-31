/**
 * Punto de entrada headless de FRACTURE (100% libre de DOM, Canvas, WebGL2 y Web Audio).
 * Diseñado para importarse directamente desde React Native / Expo (motor Hermes),
 * Node.js o un paquete compartido en monorepo (p. ej. packages/fracture-core).
 *
 * Excluye explícitamente: renderer.ts, enemyRenderer.ts, proceduralTextures.ts,
 * webglLighting.ts, audio.ts y audioRecipes.ts (que arrastra `wavefile`).
 */

export * from './types';
export * from './cosmetics';
export * from './narrative';
export * from './biomes';
export * from './mutators';
export * from './palette';
export * from './i18n';
export * from './seed';
export * from './encoding';
export * from './cameraMath';
export * from './geometry';
export * from './driving';
export * from './trailParity';
export * from './voronoi';
export * from './platform';
export * from './audioCues';
export * from './inputFusion';
export * from './progressReducer';
export * from './gameLoop';
export * from './loopCoordinator';
export * from './storage';
export * from './replay';
export {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  FractureSimulation,
  SYNERGY_CATALOG,
  type FractureDiagnosticHandler,
  type FractureDomainSnapshot,
  type FractureSimulationOptions,
} from './simulation';
