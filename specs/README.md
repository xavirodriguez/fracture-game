# FRACTURE — Índice de Especificaciones (SDD) y Roadmap

- **Identificador:** `SPEC-INDEX-001`
- **Versión:** `1.0.0`
- **Estado:** Fase 0 documentada — **sin código de gameplay iniciado**
- **Línea base auditada:** `xavirodriguez/ArcadeGames` · rama `master` · commit `c3ed1467` (2026-12-26)
- **Marca de motor:** Tiny Aster (`@tiny-aster/*`)

## Propósito

FRACTURE no es únicamente un juego que consume ArcadeGames: es un **proyecto piloto de tres productos simultáneos**:

1. **FRACTURE (juego):** roguelite cenital 2D de conducción, derrape y combate twin-stick divertido en los primeros 30 segundos.
2. **Tiny Aster (motor):** validación real y evolución genérica de sus APIs a partir de necesidades reales del juego.
3. **ArcadeGames (ecosistema):** integración respetuosa de contratos, guardrails y regresiones cruzadas para los juegos existentes.

## Mapa documental

- **Producto**
  - [`product/game-design.md`](product/game-design.md) — Concepto, bucle de 8 pasos, pilares, dirección visual solarizada, requisitos `GDR-*` y `FR-*`.
- **Arquitectura**
  - [`architecture/engine-capabilities.md`](architecture/engine-capabilities.md) — Inventario verificado de los 9 paquetes `@tiny-aster/*`, workspace `server/`, ledgers y brechas reales.
  - [`architecture/game-architecture.md`](architecture/game-architecture.md) — Simulación pura ADR-015, ECS, bucle fijo, input twin-stick, renderers, audio, determinismo y red.
  - [`architecture/ownership-boundaries.md`](architecture/ownership-boundaries.md) — Propiedad estricta entre gameplay, ECS, eventos, rendering, VFX, Juice, audio, persistencia y red.
- **Integración y evolución del motor**
  - [`integration/package-usage-matrix.md`](integration/package-usage-matrix.md) — Contratos verificables de los 9 paquetes con los 6 estados (`integrated`, `partial`, `planned`, `not-applicable`, `blocked`, `unknown`).
  - [`integration/engine-capability-evolution.md`](integration/engine-capability-evolution.md) — Ciclo formal de 7 etapas y 6 candidatos reales (`ECE-001` a `ECE-006`).
  - [`integration/consumer-regression-matrix.md`](integration/consumer-regression-matrix.md) — Mapa de consumidores reales afectados por cada cambio al motor.
- **Calidad, pruebas y trazabilidad**
  - [`testing/acceptance-criteria.md`](testing/acceptance-criteria.md) — Escenarios `TEST-*` y casos límite.
  - [`testing/engine-integration-gates.md`](testing/engine-integration-gates.md) — Validación cruzada en 3 niveles, comandos reales de CI y puertas de salida por fase.
  - [`traceability.md`](traceability.md) — Trazabilidad bidireccional (directa e inversa).
- **Migración e integración al monorepo**
  - [`migration/migration-plan.md`](migration/migration-plan.md) — Estrategia monorepo-first (rama/worktree de ArcadeGames), rutas destino, guardrails y conflictos.
- **Decisiones arquitectónicas (ADRs)**
  - [`decisions/ADR-001-three-product-pilot-and-evolution-cycle.md`](decisions/ADR-001-three-product-pilot-and-evolution-cycle.md)
  - [`decisions/ADR-002-headless-simulation-and-monorepo-first.md`](decisions/ADR-002-headless-simulation-and-monorepo-first.md)
  - [`decisions/ADR-003-vehicle-steering-and-twin-stick-input.md`](decisions/ADR-003-vehicle-steering-and-twin-stick-input.md)
  - [`decisions/ADR-004-replays-before-cooperative-networking.md`](decisions/ADR-004-replays-before-cooperative-networking.md)
  - [`decisions/ADR-005-dual-renderer-and-vfx-profile-parity.md`](decisions/ADR-005-dual-renderer-and-vfx-profile-parity.md)

## Roadmap priorizado (Fases 0–8)

| Fase | Nombre | Alcance verificable | Gate de salida principal |
| :--- | :--- | :--- | :--- |
| **Fase 0** | Descubrimiento y compatibilidad | Auditoría real del motor, brechas, suite SDD y ADRs. **Sin gameplay.** | Todos los contratos y brechas contrastados contra `master@c3ed1467`. |
| **Fase 1** | Integración real en monorepo | Alta en rama/worktree de `ArcadeGames` con `workspace:*`, `GameId`/`GameDefinition`, `BaseGame` + `*GameClient`, input y Canvas. | `check:agent-guardrails`, `check:simulation-boundary` y ciclo crear/pausar/destruir en verde. |
| **Fase 2** | Vertical slice de conducción | 1 chasis, 1 sector, aceleración, derrape, turbo, cámara reactiva y colisiones. Validar `ECE-003`. | Prueba jugable: el derrape y la respuesta de control son divertidos antes de añadir combate. |
| **Fase 3** | Combate y game feel | 3 armas, enemigos básicos, proyectiles con pool, `CombatSystem`, `HitStopSystem`, VFX y audio (`arcade-sound-kit`). | Separación estricta gameplay/Juice/VFX/audio y 60 FPS estables. |
| **Fase 4** | Mundo procedural | `SegmentGenerator` determinista, rutas bifurcadas de riesgo/recompensa, obstáculos destructibles en cadena y eventos. | Misma semilla genera exactamente la misma topología y encuentros. |
| **Fase 5** | Replays deterministas y progresión | `DeterministicReplayRecorder`/`Player`, `DivergenceDetector`, fantasmas, garaje, módulos (`MutatorRegistry`) y persistencia del host. | Replay idéntico por `SnapshotHash` y cero divergencias entre ejecuciones. |
| **Fase 6** | Compatibilidad multiplataforma | Paridad `Canvas`/`Skia` (incl. `ECE-004` estelas), input táctil twin-stick y host `@tiny-aster/react-native`. | Paridad visual/comportamental verificada y lifecycle móvil limpio. |
| **Fase 7** | Networking cooperativo | `@tiny-aster/network`, `@tiny-aster/network-colyseus`, `FractureRoom` (`BaseRoom`), predicción e interpolación. | Sesión cooperativa 2–4 jugadores con reconciliación autoritativa sin romper solitario. |
| **Fase 8** | Integración definitiva y estabilización | Retirada de adaptadores temporales, auditoría de deuda, regresiones cruzadas y CI completo. | `ci`, `architecture:check`, `test:games:ci` y suites de consumidores en verde. |

## Convención de identificadores

- `FR-*`: Requisitos funcionales del juego.
- `NFR-*`: Requisitos no funcionales (rendimiento, determinismo, accesibilidad, compatibilidad).
- `ARC-*`: Requisitos de integración y contratos con Tiny Aster.
- `GDR-*`: Reglas de diseño jugable.
- `ECE-*`: Candidatos de evolución de capacidades del motor (*Engine Capability Evolution*).
- `TEST-*`: Escenarios de aceptación y regresión.
- `ADR-*`: Decisiones arquitectónicas registradas.
