# FRACTURE — Índice de Especificaciones y Estado Real Implementado

- **Identificador:** `SPEC-INDEX-001`
- **Versión:** `2.0.0` (actualizado tras remediación técnica F-01..F-15)
- **Estado actual:** **Implementado y verificado localmente en Web (applet React + Vite)**
- **Commit / línea base:** `N/A — el workspace actual no expone directorio .git` (referencia de paquetes en `package.json`: `@arcadekernel/*@0.1.0`)
- **Fecha de verificación:** `2026-12-28`
- **Suite reproducible:** `npm test` (`tsx tests/audit-suite.ts`), `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`)

## Estado real frente a plan futuro

| Ámbito | Estado | Evidencia real |
| --- | --- | --- |
| Núcleo headless de simulación y combate (60 Hz) | **Implementado y probado** | `src/fracture/simulation.ts`, `src/fracture/headless.ts`, `npm test` |
| Aislamiento RNG (`gameplayRng` vs `presentationRng`) | **Implementado y probado** | `src/fracture/simulation.ts`, `tests/audit-suite.ts` (`F-04/F-05`) |
| Relojes explícitos (`applicationStep`, `presentationTick`, `simulationTick`) | **Implementado y probado** | `src/fracture/simulation.ts`, `tests/audit-suite.ts` (`F-06`) |
| Hit-stop central único sin fallback local | **Implementado y probado** | `src/fracture/simulation.ts`, `@arcadekernel/gameplay-kit`, `tests/audit-suite.ts` (`F-07`) |
| Coordinador de bucle independiente de Canvas | **Implementado y probado** | `src/fracture/loopCoordinator.ts`, `src/App.tsx`, `tests/audit-suite.ts` (`F-11`) |
| Replays deterministas v4 (`FR4-...`), invariantes estrictas y guardado honesto | **Implementado y probado** | `src/fracture/replay.ts`, `tests/audit-suite.ts` (`F-02/F-09/F-10/F-13/F-14`) |
| Persistencia tipada (`StorageResult` sync/async) sin banners en UI | **Implementado y probado** | `src/fracture/storage.ts`, `src/fracture/platform.ts`, `tests/audit-suite.ts` (`F-08`) |
| Diagnóstico no fatal de errores en `EventBus` (`subscribe`) | **Implementado y probado** | `src/fracture/simulation.ts`, `src/App.tsx`, `tests/audit-suite.ts` (`F-15`) |
| Render Canvas 2D + iluminación PBR WebGL2 + audio Web Audio | **Implementado** | `src/fracture/renderer.ts`, `src/fracture/enemyRenderer.ts`, `src/fracture/webglLighting.ts`, `src/fracture/audio.ts` |
| Host nativo Android (React Native + Expo + Skia) | **Plan futuro** | Guía de portado en [`EXPO_ANDROID_PORT.md`](EXPO_ANDROID_PORT.md) |
| Seek / rollback intermedio de replays | **No soportado (plan futuro)** | `FractureReplayAdapter.snapshot()` es bootstrap-only |
| Networking cooperativo multi-jugador | **Plan futuro** | No existen paquetes de red en `package.json` |
| Migración a monorepo con `workspace:*` | **Plan futuro / externo** | Este applet consume `@arcadekernel/*@0.1.0` como dependencias publicadas |

## Mapa documental

- **Producto y portabilidad**
  - [`product/game-design.md`](product/game-design.md) — Concepto, bucle de juego, pilares, armas, jefes y reglas de diseño.
  - [`../docs/NARRATIVE_BIBLES.md`](../docs/NARRATIVE_BIBLES.md) — Canon de The Last Signal: premisa, cronología, reglas de la compuerta y la Cuenca, seis capítulos, decisiones y desenlaces. Es una propuesta narrativa para prototipo, no una declaración de implementación.
  - [`product/driving-fun-evolution.md`](product/driving-fun-evolution.md) — Diez líneas para evolucionar la diversión de conducción, prioridades, criterios de aceptación y roadmap incremental.
  - [`product/fun-and-gameplay-evolution.md`](product/fun-and-gameplay-evolution.md) — Hoja priorizada de evolución de diversión: conducción, feedback, interacciones emergentes, encuentros tácticos y builds; separa fundamentos existentes de propuestas pendientes.
  - [`EXPO_ANDROID_PORT.md`](EXPO_ANDROID_PORT.md) — Guía práctica de portado a React Native + Expo Android sobre `src/fracture/headless.ts`.
- **Arquitectura**
  - [`architecture/engine-capabilities.md`](architecture/engine-capabilities.md) — Paquetes `@arcadekernel/*@0.1.0` instalados y APIs realmente consumidas.
  - [`architecture/game-architecture.md`](architecture/game-architecture.md) — Simulación pura, coordinador de bucle, renderers, audio, determinismo y replays v4.
  - [`architecture/ownership-boundaries.md`](architecture/ownership-boundaries.md) — Contratos explícitos de autoridad de estado, relojes, hit-stop, replay, confianza y ciclo de vida.
- **Integración**
  - [`integration/package-usage-matrix.md`](integration/package-usage-matrix.md) — Matriz de paquetes con consumidor real, API exacta, prueba y resultado.
  - [`integration/consumer-regression-matrix.md`](integration/consumer-regression-matrix.md) — Superficie de regresión del applet y contratos verificados.
  - [`integration/engine-capability-evolution.md`](integration/engine-capability-evolution.md) — Registro de hallazgos y evoluciones técnicas cerradas o futuras.
- **Calidad y trazabilidad**
  - [`testing/acceptance-criteria.md`](testing/acceptance-criteria.md) — Criterios verificados por `npm test` y escenarios pendientes.
  - [`testing/engine-integration-gates.md`](testing/engine-integration-gates.md) — Comandos reales ejecutables en este workspace.
  - [`traceability.md`](traceability.md) — Trazabilidad directa con evidencia real y separación de trabajo futuro.
- **Migración**
  - [`migration/migration-plan.md`](migration/migration-plan.md) — Notas históricas y consideraciones de migración futura.
- **Decisiones arquitectónicas (ADRs)**
  - [`decisions/ADR-001-three-product-pilot-and-evolution-cycle.md`](decisions/ADR-001-three-product-pilot-and-evolution-cycle.md)
  - [`decisions/ADR-002-headless-simulation-and-monorepo-first.md`](decisions/ADR-002-headless-simulation-and-monorepo-first.md)
  - [`decisions/ADR-003-vehicle-steering-and-twin-stick-input.md`](decisions/ADR-003-vehicle-steering-and-twin-stick-input.md)
  - [`decisions/ADR-004-replays-before-cooperative-networking.md`](decisions/ADR-004-replays-before-cooperative-networking.md)
  - [`decisions/ADR-005-dual-renderer-and-vfx-profile-parity.md`](decisions/ADR-005-dual-renderer-and-vfx-profile-parity.md)
