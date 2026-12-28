# Trazabilidad — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes reales:** `@arcadekernel/*@0.1.0`
- **Suite ejecutada:** `npm test` (`ALL_FRACTURE_AUDIT_TESTS_PASSED (F-01..F-15)`), `npm run lint` (`0` errores), `npm run build` (`Build succeeded`) — 2026-12-28

## Hallazgos de remediación (F-01 a F-15)

| ID | Requisito / contrato | Implementación consumidora | API / mecanismo exacto | Test ejecutado y resultado | Estado |
| --- | --- | --- | --- | --- | --- |
| `F-01` | Ownership explícito del estado fuera del ECS | `src/fracture/simulation.ts` | Comentario contractual en `FractureSimulation`; `World` solo como servicio de `EventBus` e `HitStopSystem` | `npm run lint` + `npm test` -> **PASS** | Implementado |
| `F-02` | Snapshot de replay documentado como bootstrap-only | `src/fracture/replay.ts` | `FractureReplayAdapter.createBootstrapSnapshot()` (`entities: []`, `tick: 0`) | `npm test` (`F-02 bootstrap snapshot contract`) -> **PASS** | Implementado |
| `F-03` | Hash canónico exhaustivo y 4 palabras de `SeededRandom` | `src/fracture/simulation.ts` | `getAuthoritativeDomainSnapshot()` + `hashCanonicalString64()` + `gameplayRng.getState()` (`Uint32Array(4)`) | `npm test` (`F-03 canonical domain hash & 4 RNG words`) -> **PASS** | Implementado |
| `F-04` | RNG aislado entre gameplay y presentación | `src/fracture/simulation.ts` | `gameplayRng` vs `presentationRng` (`PRESENTATION_RNG_SALT`) | `npm test` (`F-04/F-05 RNG isolation across reducedMotion/muted`) -> **PASS** | Implementado |
| `F-05` | Verificador de replay independiente de `reducedMotion` | `src/fracture/replay.ts` | `compileAndVerify()` y `importReplayCode()` con `reducedMotion: false` (determinismo independiente de accesibilidad) | `npm test` (`F-04/F-05`) -> **PASS** | Implementado |
| `F-06` | Relojes explícitos separados | `src/fracture/simulation.ts`, `src/fracture/replay.ts`, `src/App.tsx` | `applicationStep`, `presentationTick`, `simulationTick` (aliases read-only `tickCount`, `simTick`) | `npm test` (`F-06 clock separation`) -> **PASS** | Implementado |
| `F-07` | Autoridad única central de hit-stop sin fallback local | `src/fracture/simulation.ts` | `requestHitStopWithOutcome()` vía `isHitStopSystemRegistered` / `requestHitStop` / `isHitStopActive` | `npm test` (`F-07 central HitStop authority`) -> **PASS** | Implementado |
| `F-08` | Persistencia tipada con errores diferenciados | `src/fracture/storage.ts`, `src/fracture/platform.ts`, `src/fracture/types.ts` | `loadProgressResult`, `saveProgressResult`, `loadProgressAsyncResult`, `saveProgressAsyncResult`, `classifyStorageWriteError` | `npm test` (`F-08 typed storage read/write error results`) -> **PASS** | Implementado |
| `F-09` | Validación estricta compartida de replays v4 + legado v1–v3 | `src/fracture/replay.ts` | `PORTABLE_REPLAY_SCHEMA_V4`, `SAVED_REPLAY_ENTRY_SCHEMA_V4`, `LEGACY_REPLAY_ENTRY_SCHEMA` | `npm test` (`F-09/F-10/F-13/F-14`) -> **PASS** | Implementado |
| `F-10` | Guardado honesto de replay (`saved` / `saved-compact` / `failed`) | `src/fracture/replay.ts`, `src/App.tsx` | `SaveReplayResult`, `saveReplayEntry`, `saveReplayEntryAsync` (sin confirmación falsa ni banners en UI) | `npm test` (`F-09/F-10/F-13/F-14`) -> **PASS** | Implementado |
| `F-11` | Coordinador de bucle independiente de Canvas | `src/fracture/loopCoordinator.ts`, `src/fracture/cameraMath.ts`, `src/App.tsx` | `FractureLoopCoordinator`, `attachRenderer()`, `detachRenderer()`, `screenToWorldPoint()` | `npm test` (`F-11 LoopCoordinator headless progression & renderer attach/detach`) -> **PASS** | Implementado |
| `F-12` | Specs alineadas con estado real y evidencia | `specs/**` | Referencias reales `@arcadekernel/*@0.1.0`, imports, APIs y resultados `npm test` | Auditoría `grep -rl 'tiny-aster' specs/` -> **PASS** | Implementado |
| `F-13` | Invariantes de replay alineadas (`totalTicks === inputs.length`, ticks crecientes) | `src/fracture/replay.ts` | `MAX_REPLAY_INPUT_FRAMES = 36_000`, `validateReplayInvariants()` con `.superRefine(...)` | `npm test` (`F-09/F-10/F-13/F-14`) -> **PASS** | Implementado |
| `F-14` | Modelo de confianza explícito en importación | `src/fracture/replay.ts`, `specs/architecture/ownership-boundaries.md` | Checksum FNV-1a documentado como integridad accidental (NO firma criptográfica ni anticheat) | `npm test` (`F-09/F-10/F-13/F-14`) -> **PASS** | Implementado |
| `F-15` | Errores de listeners de `EventBus` aislados y observables | `src/fracture/simulation.ts`, `src/App.tsx` | `subscribe()`, `setListenerErrorHandler()`, `onListenerError` + `console.warn` por defecto | `npm test` (`F-15 EventBus listener error isolation & diagnostic reporting`) -> **PASS** | Implementado |

## Trabajo futuro (no implementado hoy)

| ID | Descripción | Estado |
| --- | --- | --- |
| `FUT-01` | Host móvil React Native + Expo Android con renderizador Skia y audio nativo | Plan futuro ([`EXPO_ANDROID_PORT.md`](EXPO_ANDROID_PORT.md)) |
| `FUT-02` | Restore / seek y rollback desde checkpoints intermedios en replay | Plan futuro (requiere snapshot completo restaurable) |
| `FUT-03` | Networking cooperativo 2–4 jugadores con servidor autoritativo | Plan futuro |
| `FUT-04` | Integración CI remota (GitHub Actions u otro runner externo) | No verificable desde este workspace |
