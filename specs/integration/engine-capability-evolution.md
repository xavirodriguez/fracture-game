# Evolución de Capacidades y Hallazgos — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes reales:** `@arcadekernel/*@0.1.0`

## Hallazgos resueltos en este applet

- **F-01:** Ownership del estado autoritativo documentado en `FractureSimulation` (sin migración global a ECS).
- **F-02:** `FractureReplayAdapter.snapshot()` / `createBootstrapSnapshot()` documentado como bootstrap-only (`entities: []`, `tick: 0`).
- **F-03:** Hash canónico de dominio v4 (`getAuthoritativeDomainSnapshot` + `hashCanonicalString64`) cubriendo las 4 palabras `uint32` de `gameplayRng.getState()` y las entidades activas.
- **F-04 / F-05:** RNG separado (`gameplayRng` vs `presentationRng`) y verificador de replays sin forzar `reducedMotion: true`.
- **F-06:** Relojes explícitos separados (`applicationStep`, `presentationTick`, `simulationTick`).
- **F-07:** Autoridad única central de hit-stop en `World` sin fallback local (`requestHitStopWithOutcome`).
- **F-08:** Persistencia tipada (`StorageResult` sync/async) distinguiendo `missing`, `corrupt`, `unsupported-version`, `storage-unavailable` y `quota-exceeded`.
- **F-09 / F-10:** Validación Zod estricta compartida para v4, legado v1–v3 solo fantasma/borrado y guardado honesto (`saved` / `saved-compact` / `failed`).
- **F-11:** `FractureLoopCoordinator` independiente del montaje de Canvas/WebGL2 con `attachRenderer` / `detachRenderer`.
- **F-12:** Especificaciones actualizadas a partir del código real `@arcadekernel/*@0.1.0` y evidencia ejecutable.
- **F-13:** Invariantes de replay v4 alineadas (`totalTicks === inputs.length`, rango unificado `1..36_000`, ticks `t` estrictamente crecientes).
- **F-14:** Modelo de confianza documentado (checksum FNV-1a = integridad accidental, NO firma criptográfica ni anticheat).
- **F-15:** `FractureSimulation.subscribe()` envuelve cada listener para mantener aislamiento y emitir diagnóstico no fatal (`onListenerError` / `console.warn`).

## Evoluciones futuras (no iniciadas)

- Ejes analógicos continuos en formato de input de replay (v5+).
- Snapshots intermedios completos para seek/rollback.
- Evaluación controlada de `VehicleSteeringSystem` solo con suite de paridad física.
- Host Expo Android con Skia y red cooperativa.
