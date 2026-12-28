# Matriz de Regresión del Consumidor — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes reales:** `@arcadekernel/*@0.1.0`

| Contrato / superficie | Paquete | Consumidor real | Riesgo | Verificación ejecutada |
| --- | --- | --- | --- | --- |
| `SeededRandom.getState()` / `setState()` | `@arcadekernel/core@0.1.0` | `src/fracture/simulation.ts` | Alto (determinismo) | `npm test` (`F-03`, `F-04/F-05`) -> **PASS** |
| `DeterministicReplayRecorder`/`Player` + `DivergenceDetector` | `@arcadekernel/core@0.1.0` | `src/fracture/replay.ts`, `src/fracture/loopCoordinator.ts` | Alto (replays v4) | `npm test` (`F-02`, `F-09/F-10/F-13/F-14`, `F-11`) -> **PASS** |
| `EventBus` (aislamiento de excepciones) | `@arcadekernel/core@0.1.0` | `src/fracture/simulation.ts` (`subscribe`), `src/App.tsx` | Medio (observabilidad) | `npm test` (`F-15`) -> **PASS** |
| `HitStopSystem` en `World` | `@arcadekernel/gameplay-kit@0.1.0` | `src/fracture/simulation.ts` | Alto (freeze silencioso) | `npm test` (`F-07`) -> **PASS** |
| `MutatorRegistry` / `computeChainDetonations` / `createVisualTheme` | `@arcadekernel/gameplay-kit@0.1.0` | `src/fracture/mutators.ts`, `src/fracture/simulation.ts`, `src/fracture/palette.ts` | Bajo-medio | `npm run lint`, `npm run build`, `npm test` -> **PASS** |
| `drawTrailRibbon` / `FrameTimeMeter` | `@arcadekernel/renderer-canvas@0.1.0` | `src/fracture/renderer.ts` | Bajo | `npm run lint`, `npm run build` -> **PASS** |
| `computeRecipeHash` / `validateRecipe` / `renderFinal` | `@arcadekernel/arcade-sound-kit@0.1.0` | `src/fracture/audioRecipes.ts`, `src/fracture/audio.ts` | Bajo | `npm run lint`, `npm run build` -> **PASS** |

> Este workspace no es un monorepo con otros juegos hermanos; cualquier regresión en consumidores externos de `@arcadekernel/*` debe comprobarse en su repositorio correspondiente.
