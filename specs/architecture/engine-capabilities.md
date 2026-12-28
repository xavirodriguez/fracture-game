# Capacidades del Motor Consumidas — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes reales en `package.json`:**
  - `@arcadekernel/core`: `0.1.0`
  - `@arcadekernel/gameplay-kit`: `0.1.0`
  - `@arcadekernel/renderer-canvas`: `0.1.0`
  - `@arcadekernel/arcade-sound-kit`: `0.1.0`

## Capacidades verificadas en uso

1. **`@arcadekernel/core@0.1.0`**
   - `World`, `EventBus`, `SeededRandom` (`getState()` devuelve `Uint32Array(4)`; admite `setState`).
   - Nota técnica descubierta por `npm test` (`F-15`): `EventBus.emit` captura excepciones por listener en un `catch (_e) {}` interno. Por ello `FractureSimulation.subscribe()` envuelve cada listener para mantener aislamiento **y** reportar excepciones.
   - `createTrailComponent` / `TrailComponent`.
   - `DeterministicReplayRecorder`, `DeterministicReplayPlayer`, `DivergenceDetector`.
2. **`@arcadekernel/gameplay-kit@0.1.0`**
   - `registerHitStopSystem`, `requestHitStop`, `isHitStopActive`, `isHitStopSystemRegistered`, `HitStopPriority`.
   - `computeChainDetonations`, `computeLeadAngle`, `computeMagnetForce`, `reflectVelocity`.
   - `MutatorRegistry` / `BeneficialMutator`, `createVisualTheme`.
3. **`@arcadekernel/renderer-canvas@0.1.0`**
   - `FrameTimeMeter`, `drawTrailRibbon`.
4. **`@arcadekernel/arcade-sound-kit@0.1.0` (subpath `/core`)**
   - `computeRecipeHash`, `validateRecipe`, `SoundRecipe`, `renderFinal`.

## Brechas y decisiones conocidas

- **Física vehicular:** no se sustituyó la física local de derrape por `VehicleSteeringSystem`; cualquier cambio futuro exige comparar contratos y comportamiento con pruebas equivalentes.
- **Snapshots ECS:** `World` se usa como servicio, no como almacén de todas las entidades de gameplay (`F-01`).
- **Input compacto:** teclado y táctiles cuantizan `throttle`/`steer` a `-1/0/1` antes de codificar en `CompactInputFrame.b`. Si en el futuro se añaden ejes analógicos continuos, habrá que ampliar el formato de replay.
- **Fuera de alcance actual (plan futuro):** renderizador Skia nativo, host Expo Android, red cooperativa y rollback/seek intermedio.
