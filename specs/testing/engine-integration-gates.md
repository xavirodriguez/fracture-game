# FRACTURE — Puertas de Integración y Validación Cruzada (Engine Integration Gates)

- **Identificador:** `SPEC-TEST-002`
- **Versión:** `1.0.0`
- **Estado:** Activo desde Fase 0
- **Propósito:** Definir los **3 niveles obligatorios de validación** y los **8 controles críticos de runtime/determinismo** que debe superar cada incremento antes de considerarse terminado o integrado en `ArcadeGames`.

## 1. Tres niveles obligatorios de validación

| Nivel | Alcance | Comandos reales verificados en `xavirodriguez/ArcadeGames@c3ed1467` |
| :--- | :--- | :--- |
| **Nivel 1 — FRACTURE** | Tests unitarios, integración, gameplay y aceptación del propio juego | `pnpm exec jest --runInBand packages/games/src/fracture` · `pnpm exec jest --runInBand src/games/fracture` |
| **Nivel 2 — Tiny Aster (motor)** | Tests del paquete afectado, contratos públicos, determinismo y regresiones de consumidores | `pnpm run build:core` · `pnpm --filter=@tiny-aster/gameplay-kit build` · `pnpm --filter=@tiny-aster/core test:replays` · `pnpm --filter=@tiny-aster/core test:snapshots` · `pnpm --filter=@tiny-aster/core test:rollback` · `pnpm run check:core-simulation-boundary` · `pnpm run check:core-simulation-consumer` · `pnpm --filter=@tiny-aster/gameplay-kit test` · `pnpm --filter=@tiny-aster/arcade-sound-kit test` |
| **Nivel 3 — ArcadeGames (ecosistema)** | Typecheck global, lint, 16 guardrails de arquitectura, detección de ciclos y suites de juegos | `pnpm run check:agent-guardrails` · `pnpm run architecture:check` · `pnpm run typecheck:app` · `pnpm run test:games:ci` · `pnpm run docs:check` · `pnpm run ci` |

> **Detalle de `check:agent-guardrails` verificado en `package.json`:** ejecuta `check:core-boundaries`, `check:core-simulation-boundary`, `check:gameplay-kit-boundaries`, `check:network-boundaries`, `check:input-contract`, `check:gameplayfreeze-ownership`, `check:basegame-lifecycle`, `check:cached-world-references`, `check:canvas-slot-contract`, `check:viewport-ownership`, `check:ratchet`, `check:duplication`, `check:color-literals`, `check:game-patterns`, `check:core-barrel`, `story:lint`.

## 2. Ocho controles obligatorios de runtime y determinismo

1. **Reproducibilidad por semilla:** dos ejecuciones con la misma semilla producen exactamente el mismo sector, spawns y estado inicial.
2. **Replay idéntico:** reproducir la misma secuencia de `CompactInputFrame` produce el mismo estado final bit a bit (`SnapshotHash`).
3. **Ausencia de divergencias:** `DivergenceDetector` reporta cero divergencias entre ejecución en vivo y reproducción determinista.
4. **Mutaciones ECS autorizadas:** cero mutaciones estructurales fuera de `WorldCommandBuffer` y cero referencias cacheadas inválidas (`check:cached-world-references`).
5. **Simulación pura:** cero imports de React, DOM, Canvas, Skia o Expo en `packages/games/src/fracture/` (`check:simulation-boundary`).
6. **Paridad Canvas/Skia (Fase 6):** mismas entidades, estelas y transiciones en ambos backends.
7. **Ausencia de congelaciones silenciosas del loop:** prueba sostenida de ticks (`TEST-021`) que verifica avance monótono y liberación garantizada de `GameplayFreeze` (`HitStopSystem`).
8. **Ciclo de vida completo:** creación → inicialización → pausa → reanudación → error controlado → reinicio → destrucción sin fugas (`check:basegame-lifecycle`).

## 3. Gates de salida por fase (Fases 0–8)

| Fase | Condición obligatoria para avanzar a la siguiente fase |
| :--- | :--- |
| **Fase 0** | Suite SDD completa publicada, todos los exports contrastados contra el repo real, brechas `ECE-*` documentadas con evidencia y plan de entorno acordado. |
| **Fase 1** | Rama/worktree real de `ArcadeGames` compilando `FractureGame` en `workspace:*`; `ECE-001` resuelto; `TEST-001`, `TEST-014`, `TEST-015`, `TEST-018`, `TEST-021` y `check:agent-guardrails` en verde. |
| **Fase 2** | `ECE-003` auditado/resuelto (si procede) con regresión de `racing` en verde; `TEST-002..004` y validación jugable manual de conducción/derrape aprobada. |
| **Fase 3** | `ECE-005` resuelto si se incorpora perfil solarizado; `TEST-005..007`, `TEST-017`, `TEST-019`, `TEST-020` y `arcade-sound-kit test` en verde. |
| **Fase 4** | `TEST-008` y primera versión de `TEST-011` en verde; cero divergencias por semilla en 50 semillas aleatorias de test. |
| **Fase 5** | `ECE-002` (multi-eje en replay) y `ECE-006` (persistencia) decididos/resueltos; `TEST-009..011` y `test:replays`/`test:snapshots` en verde. |
| **Fase 6** | `ECE-004` (`SkiaTrailDrawer`) resuelto y probado; `TEST-012` y paridad visual/lifecycle móvil en verde. |
| **Fase 7** | `FractureRoom` autoritativo operando con `ColyseusTransport`; `TEST-013`, `TEST-016` y `test:rollback` en verde; solitario intacto. |
| **Fase 8** | Cero adaptadores temporales restantes; Niveles 1, 2 y 3 completos en verde; matriz `package-usage-matrix.md` y `traceability.md` actualizadas con evidencia real de ejecución. |

## 4. Formato de informe de validación por incremento

Cada cierre de incremento debe reportar explícitamente:

- Comando ejecutado.
- Resultado (`PASS` / `FAIL` / `NO EJECUTADO` con motivo).
- Duración (cuando la herramienta la reporte).
- Errores detectados o limitaciones conocidas.
- Requisitos (`FR-*`/`ARC-*`/`TEST-*`) efectivamente validados.
- Si una modificación tocó el motor, consumidores regresionados según [`../integration/consumer-regression-matrix.md`](../integration/consumer-regression-matrix.md).

**Regla:** no acumular errores conocidos para avanzar a nuevas funcionalidades.
