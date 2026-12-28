# Criterios de Aceptación — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Comando:** `npm test` (`tsx tests/audit-suite.ts`) — **PASS (2026-12-28)**

## Escenarios automatizados verificados

| Escenario | Qué comprueba | Estado |
| --- | --- | --- |
| `F-02` | `createBootstrapSnapshot()` emite `entities: []` y `tick: 0`. | **PASS** |
| `F-03` | Mutar cualquiera de las 4 palabras `uint32` de `gameplayRng.getState()`, enemigos, proyectiles activos (`ttl`) o minas (`armTimer`) cambia el hash canónico; restaurar restablece el hash. | **PASS** |
| `F-04 / F-05` | Dos ejecuciones de 180 ticks con `reducedMotion: false, muted: false` frente a `reducedMotion: true, muted: true` mantienen hash y estado `gameplayRng` idénticos en cada tick. | **PASS** |
| `F-06` | Inyectar 7 pasos en `PAUSED` avanza `applicationStep` y `presentationTick` en +7 sin alterar `simulationTick` ni el hash autoritativo. | **PASS** |
| `F-07` | Sin `HitStopSystem` registrado devuelve `'system-unavailable'` sin congelar; registrado devuelve `'accepted'` y peticiones de menor prioridad devuelven `'rejected-by-policy'` sin fallback local. | **PASS** |
| `F-08` | `loadProgressResult`/`saveProgressResult` (sync y async) distinguen `missing`, `corrupt`, `unsupported-version`, `storage-unavailable` y `quota-exceeded`. | **PASS** |
| `F-09 / F-10 / F-13 / F-14` | Round-trip `FR4-...` con 0 divergencias; rechazo de `FR3-`, `FR1-`, checksum alterado, `totalTicks !== inputs.length` y ticks `t` no crecientes; lectura local conserva v4 válido + legado v3 y descarta corruptos; guardado distingue `'saved'`, `'saved-compact'` y `'failed'`. | **PASS** |
| `F-11` | `FractureLoopCoordinator` avanza simulación y replay sin renderer, mantiene paridad de hash, aísla excepciones de render y soporta `attachRenderer` / `detachRenderer`. | **PASS** |
| `F-15` | `FractureSimulation.subscribe()` captura y reporta al hook `onListenerError` la excepción del primer listener, permite ejecutar el segundo listener y mantiene la simulación operativa. | **PASS** |

## Criterios manuales / futuros

- Renderizado visual completo en navegadores reales (Canvas 2D + WebGL2 HDR y degradación sin WebGL2).
- Validación en dispositivo Android físico con Expo / React Native / Skia (plan futuro).
- Pruebas de red cooperativa 2–4 jugadores (plan futuro).
