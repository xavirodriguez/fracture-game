/**
 * Punto de entrada headless de FRACTURE (100% libre de DOM, Canvas, WebGL2 y Web Audio).
 * Diseñado para importarse directamente desde React Native / Expo (motor Hermes),
 * Node.js o un paquete compartido en monorepo (p. ej. packages/fracture-core).
 *
 * Excluye explícitamente: renderer.ts, proceduralTextures.ts, webglLighting.ts y audio.ts.
 */

export * from './types';
export * from './biomes';
export * from './mutators';
export * from './palette';
export * from './seed';
export * from './encoding';
export * from './cameraMath';
export * from './trailParity';
export * from './voronoi';
export * from './platform';
export * from './audioRecipes';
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
  type FractureDiagnosticHandler,
  type FractureDomainSnapshot,
  type FractureSimulationOptions,
} from './simulation';
