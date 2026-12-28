# Matriz de Uso de Paquetes — FRACTURE

- **Línea base:** `package.json` (`@arcadekernel/*@0.1.0`) · Commit: `N/A — entorno sin .git`
- **Verificación ejecutada:** `npm test` (`PASS`), `npm run lint` (`PASS`), `npm run build` (`PASS`) — 2026-12-28

> Nota: Las referencias históricas a `@tiny-aster/*@1.0.0` fueron sustituidas por los paquetes reales instalados en `package.json`. Los paquetes no instalados (p. ej. Skia nativo o red) se listan explícitamente como **plan futuro**.

## Paquetes instalados e integrados

| Paquete y versión | Estado | Import consumidor | API exacta consumida | Prueba ejecutada y resultado |
| --- | --- | --- | --- | --- |
| `@arcadekernel/core@0.1.0` | **integrated** | `src/fracture/simulation.ts`, `src/fracture/replay.ts`, `src/fracture/loopCoordinator.ts`, `src/fracture/trailParity.ts`, `src/fracture/voronoi.ts`, `src/fracture/proceduralTextures.ts`, `src/App.tsx` | `EventBus`, `SeededRandom` (`getState()` -> `Uint32Array(4)`, `setState`), `World`, `createTrailComponent`, `TrailComponent`, `DeterministicReplayPlayer`, `DeterministicReplayRecorder`, `DivergenceDetector`, `CompactInputFrame`, `Replay`, `Simulation`, `WorldSnapshot` | `npm test`: `F-02`, `F-03`, `F-04/F-05`, `F-06`, `F-09/F-10/F-13/F-14`, `F-11`, `F-15` -> **PASS** |
| `@arcadekernel/gameplay-kit@0.1.0` | **integrated** | `src/fracture/simulation.ts`, `src/fracture/mutators.ts`, `src/fracture/palette.ts`, `tests/audit-suite.ts` | `HitStopPriority`, `computeChainDetonations`, `computeLeadAngle`, `computeMagnetForce`, `isHitStopActive`, `isHitStopSystemRegistered`, `reflectVelocity`, `registerHitStopSystem`, `requestHitStop`, `MutatorRegistry`, `BeneficialMutator`, `createVisualTheme` | `npm test`: `F-07 central HitStop authority without local fallback` -> **PASS**; `npm run lint` -> **PASS** |
| `@arcadekernel/renderer-canvas@0.1.0` | **integrated** | `src/fracture/renderer.ts` | `FrameTimeMeter`, `drawTrailRibbon` | `npm run lint` y `npm run build` -> **PASS** (smoke headless de `enemyRenderer.ts` previo en verde) |
| `@arcadekernel/arcade-sound-kit@0.1.0` | **integrated** | `src/fracture/audioRecipes.ts`, `src/fracture/audio.ts` | Subpath `@arcadekernel/arcade-sound-kit/core`: `computeRecipeHash`, `validateRecipe`, `SoundRecipe`, `renderFinal` | `npm run lint` y `npm run build` -> **PASS** |

## Paquetes no instalados (plan futuro)

| Capacidad futura | Estado | Notas |
| --- | --- | --- |
| Renderizador nativo Skia / host React Native (`@shopify/react-native-skia`, Expo SDK) | **planned** | Ver guía [`../EXPO_ANDROID_PORT.md`](../EXPO_ANDROID_PORT.md); `src/fracture/headless.ts` ya excluye DOM/Canvas/WebGL2/Web Audio. |
| Networking cooperativo / transporte WebSocket | **planned** | Sin dependencias de red en `package.json`; fuera del alcance actual. |
| Migración completa de entidades a ECS `World` | **not-applicable** | Decisión F-01: `FractureSimulation` es propietario explícito del estado autoritativo de gameplay; `World` se usa como servicio (`EventBus` y `HitStopSystem`). |
