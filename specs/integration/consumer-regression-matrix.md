# FRACTURE — Matriz de Regresión de Consumidores

- **Identificador:** `SPEC-INT-003`
- **Versión:** `1.0.0`
- **Línea base:** `xavirodriguez/ArcadeGames` · `master@c3ed1467`
- **Propósito:** Identificar qué juegos, paquetes y salas del servidor se ven afectados por cada contrato compartido que **FRACTURE** consume o propone evolucionar (`ECE-*`), para garantizar cero regresiones en el ecosistema.

## 1. Mapa de consumidores reales por API / evolución

| Cambio o API compartida | Paquete | Consumidores reales verificados en `master@c3ed1467` | Riesgo de regresión | Suites de regresión obligatorias |
| :--- | :--- | :--- | :--- | :--- |
| **`ECE-001` — `GameId` / `GameDefinitionRegistry`** | `@tiny-aster/core` | Todos los juegos registrados (`asteroids`, `echorunner`, `space-invaders`, `flappybird`, `pong`, `geometrywars`, `platformer`, `frogger`, `racing`, `vertical-shmup`) y pruebas de registro/navegación del host. | Bajo (si es aditivo y no rompe `switch` exhaustivos sin `default`). | `pnpm --filter=@tiny-aster/core typecheck`, `pnpm run typecheck:app`, `pnpm run check:game-patterns`, `pnpm run test:games:ci` |
| **`ECE-002` — `CompactInputFrame` multi-eje** | `@tiny-aster/core`, `@tiny-aster/network` | `Simulation.step()`, `DeterministicReplayRecorder`/`Player`, `DivergenceDetector`, `InputSerializer`, `InputValidator`, `GeometryWarsGame`, `AsteroidsGame`, `SpaceInvadersGame`, `PongRoom`, `GeometryWarsRoom`, `AsteroidsRoom`, `SpaceInvadersRoom`, fixtures de `flappybird` (ver PR #1328). | **Alto** (toca serialización, validación y replays históricos de todos los juegos). | `pnpm --filter=@tiny-aster/core test:replays`, `test:snapshots`, `test:rollback`, `pnpm run check:input-contract`, `pnpm run test:games:ci`, suite de `server/` |
| **`ECE-003` — `VehicleSteeringComponent` / `VehicleSteeringSystem`** | `@tiny-aster/core` | **`src/games/racing/RacingGame.ts`** (y sus sistemas `VehicleAISystem`, `VehicleCollisionSystem`, `RacingSurfaceSystem`, `RacingWallSystem`). Confirmar vía `grep` en Fase 2 si `outrun` o `streets` lo consumen. | **Alto** sobre `racing` (sensación de giro, velocidad máxima y derrape). | Tests de `src/games/racing/__tests__/`, tests unitarios de `@tiny-aster/core` para vehículos, `pnpm run check:core-simulation-boundary` |
| **`ECE-004` — Paridad `SkiaTrailDrawer` / `TrailComponent`** | `@tiny-aster/renderer-skia` (+ referencia `renderer-canvas`) | Juegos con `TrailSystem` / `CanvasTrailDrawer` (incluido `racing`, `asteroids`, `geometrywars` según backend activo). | Medio (solo afecta backend Skia y pruebas de paridad visual; nunca debe alterar simulación). | Tests de `packages/renderer-skia`, tests de `packages/renderer-canvas`, `pnpm run check:canvas-slot-contract`, `pnpm run check:viewport-ownership` |
| **`ECE-005` — Registro extensible de `VFXVisualProfileId`** | `@tiny-aster/gameplay-kit` | **`src/games/hitandrun/`** (`sumi-e`), **`src/games/geometrywars/`** (`arcade-neon`), **`src/games/asteroids/`**, consumidores de `JuiceSpawner` y `VFXPrimitives`. | Medio (riesgo de alterar paletas de juegos existentes si se cambia el perfil por defecto). | `pnpm --filter=@tiny-aster/gameplay-kit test`, `src/games/hitandrun/__tests__/`, `src/games/geometrywars/__tests__/`, `pnpm run check:color-literals` |
| **`ECE-006` — Contrato de persistencia `StorageAdapter` (en análisis)** | Por decidir | Ningún consumidor obligatorio previo si es aditivo; futuros candidatos: desbloqueos/récords de `asteroids`, `racing`, `tower-defense` y rankings con `server/src/DailyLeaderboardStore.ts`. | Bajo (si es contrato opt-in y versionado). | Tests unitarios del adaptador + validación de migración/rechazo de esquema inválido |
| **Exports en `@tiny-aster/games/src/index.ts`** | `@tiny-aster/games` | `src/games/geometrywars/GeometryWarsGameClient.ts`, `src/games/space-invaders/`, `src/games/asteroids/`, `server/src/*Room.ts`. | Bajo-medio (colisiones de nombres si no se usa prefijo `Fracture*`). | `pnpm --filter=@tiny-aster/games typecheck && pnpm --filter=@tiny-aster/games test`, `pnpm run typecheck:app`, `pnpm run architecture:check` |
| **`HitStopSystem` / `GameplayFreeze`** | `@tiny-aster/gameplay-kit`, `@tiny-aster/core` | Juegos que usan `registerSharedJuiceSystems` y `GameplayFreezeMixin` (`geometrywars`, `hitandrun`, `asteroids`, `racing`). | Alto (un freeze mal liberado congela silenciosamente cualquier juego). | `pnpm run check:gameplayfreeze-ownership`, `pnpm --filter=@tiny-aster/gameplay-kit test`, tests de ciclo de vida de `BaseGame` |
| **`arcade-sound-kit` (`racingPack` / manifiesto)** | `@tiny-aster/arcade-sound-kit` | `src/games/outrun/`, `src/games/racing/`, pipeline de generación/validación de SFX. | Bajo (si se añaden recetas nuevas sin modificar `racingPack` existente ni sus hashes golden). | `pnpm --filter=@tiny-aster/arcade-sound-kit test` (incl. verificación de golden hashes) |

## 2. Regla operativa previa a cada PR de motor

Antes de modificar cualquier archivo fuera de `packages/games/src/fracture/` o `src/games/fracture/`:

1. Ejecutar búsqueda real de consumidores en todo el monorepo (sin fiarse solo de esta tabla estática).
2. Añadir a la tabla cualquier consumidor nuevo detectado (por ejemplo `outrun`, `shogun`, `tower-defense`, `streets` o tests E2E en `e2e/`).
3. Adjuntar en la PR el resultado real de las suites afectadas — **nunca declarar pasada una suite no ejecutada**.
4. Si un cambio rompe un fixture obsoleto no relacionado (p. ej. el caso actual del PR abierto `#1328` en `flappybird`), documentarlo explícitamente antes de alterar el contrato.

## 3. Regla de reversión rápida

Si una mejora `ECE-*` degrada la jugabilidad o los tests de un consumidor existente (p. ej. `racing` pierde tacto de derrape tras `ECE-003`), la PR se detiene o se revierte antes de construir nuevas fases de FRACTURE encima de ella.
