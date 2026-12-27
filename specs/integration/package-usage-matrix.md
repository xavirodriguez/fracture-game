# FRACTURE — Matriz de Contratos de Integración de Paquetes

- **Identificador:** `SPEC-INT-001`
- **Versión:** `1.0.0`
- **Línea base:** `xavirodriguez/ArcadeGames` · `master@c3ed1467`
- **Objetivo:** Convertir los 9 paquetes reales `@tiny-aster/*` en **contratos de integración verificables**, evitando listas decorativas de imports.

## 1. Taxonomía de estados permitidos

- `integrated`: consumo real de una API pública, **con prueba automatizada en verde** que lo demuestra.
- `partial`: consumo real demostrado, pero con capacidades previstas todavía pendientes o limitadas por brecha.
- `planned`: decisión arquitectónica justificada y documentada; todavía sin integración real en código.
- `not-applicable`: no aporta valor al alcance actual (requiere justificación explícita).
- `blocked`: existe una dependencia rota o limitación técnica demostrada que impide la integración.
- `unknown`: todavía no se ha investigado suficientemente.

> **Regla estricta:** Un paquete **no** pasa a `integrated` ni a `partial` por figurar en `package.json`. Debe existir: (1) import real de su API pública, (2) consumidor identificado, (3) test automatizado en verde que ejercite la capacidad y (4) registro de impacto ante cambios.

## 2. Matriz completa de los 9 paquetes `@tiny-aster/*`

| Paquete | Versión | Uso previsto (fase) | APIs públicas reales a consumir | Qué debe demostrar FRACTURE | Propietario de integración | Consumidor previsto | Test de prueba requerido | Impacto si cambia la API | Estado actual |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `@tiny-aster/core` | `1.0.0` | Obligatorio (Fase 1+) | `World`, `Schedule`, `WorldCommandBuffer`, `EventBus`, `BaseGame`, `GameDefinition`, `GameDefinitionRegistry`, `Simulation`, `CompactInputFrame`, `VehicleSteeringComponent`, `VehicleSteeringSystem`, `MovementSystem`, `FrictionSystem`, `BoundarySystem`, `BroadPhase`, `CollisionSystems`, `HitDetectionSystem`, `SteeringSystem`, `GridPathfinding`, `SegmentGenerator`, `Camera2D`, `ScreenShakeSystem`, `TrailSystem`, `ParticleSystem`, `SceneManager`, `TransitionRegistry`, `RandomService`, `WorldSnapshot`, `SnapshotHash`, `DeterministicReplayRecorder`, `DeterministicReplayPlayer`, `DivergenceDetector`, `WebAudioPlayer`, `ProjectilePool`, `CollectibleSystem`, `CheckpointSystem`, `DeathSystem`, `RespawnSystem`, `ComboSystem`, `KineticAccumulatorSystem`, `StateMachineSystem` | ECS, simulación pura, físicas/derrape, eventos, cámara, escenas y determinismo reales en ejecución continua. | Simulación FRACTURE (`@tiny-aster/games`) + Cliente | `FractureGame`, `FractureGameClient`, sistemas de sector y replay | `TEST-001..004`, `TEST-008..009`, `TEST-014..021` | Crítico — afecta a todo el juego y a la suite de replays/snapshots. Resolver antes `ECE-001`, `ECE-002`, `ECE-003`. | `planned` *(auditoría hecha; integración real en Fase 1)* |
| `@tiny-aster/gameplay-kit` | `1.0.0` | Prioritario (Fase 3+) | `CombatSystem`, `CombatEventUtils`, `ContactDamageUtils`, `computeChainDetonations`, `SpawnDirectorSystem`, `EntityBlueprintSchema`, `BlueprintInterpreter`, `DifficultyDirectorSystem`, `LootSystem`, `PowerUpSystem`, `HitStopSystem`, `JuiceSpawner`, `VFXPrimitives`, `ExplosionProfiles`, `MutatorRegistry`, `fieldMath`, `ProjectilePoolConfig`, `CollisionLayers`, `VisualTheme` | Combate por facciones, detonaciones en cadena, oleadas, loot, hit-stop con prioridad única y mutadores reutilizados sin duplicarlos. | Simulación FRACTURE + Capa Juice/VFX | `FractureGame` (combate/spawn/mutadores) y `FractureGameClient` (`JuiceSpawner`) | `TEST-005..007`, `TEST-010` | Alto — cambios en `HitStopSystem` o `CombatSystem` impactan game feel y balance. Revisar `ECE-005` para perfil solarizado. | `planned` |
| `@tiny-aster/games` | `1.0.0` | Obligatorio para integración (Fase 1) | Patrón ADR-015: `*Game` headless, factories, exportaciones con prefijo `Fracture*` | Contrato de simulación pura, factory y registro compatibles con el monorepo y consumibles por `server/` y cliente. | Equipo FRACTURE | `packages/games/src/fracture/` y `src/games/fracture/FractureGameClient.ts` | `TEST-014`, `TEST-018` | Medio-alto — colisiones de exportaciones genéricas en `src/index.ts`; mitigado con prefijo `Fracture*`. | `planned` |
| `@tiny-aster/renderer-canvas` | `1.0.0` | Prioritario (Fase 1–2) | `CanvasRenderer`, `CanvasCircleDrawer`, `CanvasBoxDrawer`, `CanvasPolygonDrawer`, `CanvasSpriteDrawer`, `CanvasTrailDrawer` (`drawTrailRibbon`) | Renderizado web real de entidades, terreno, cámara reactiva, partículas y estelas de derrape sin crear renderer paralelo. | Presentación Web | `src/games/fracture/rendering/` | `TEST-002..003`, `TEST-007`, `TEST-020` | Alto en web — cambios en `drawTrailRibbon` o `RenderQueueEntry` afectan legibilidad de derrapes y proyectiles. | `planned` |
| `@tiny-aster/renderer-skia` | `1.0.0` | Según destino móvil (Fase 6) | `SkiaRenderer`, `SkiaShapeDrawers`, `SkiaSpriteDrawer` *(brecha: falta `SkiaTrailDrawer`)* | Segundo backend real con pruebas de paridad visual y de rendimiento frente a Canvas. | Presentación Móvil | `src/games/fracture/rendering/` (adaptador Skia) | `TEST-012`, `TEST-019` | Alto en móvil — **bloqueado parcialmente** para estelas hasta resolver `ECE-004`. | `planned` *(riesgo `ECE-004` documentado)* |
| `@tiny-aster/arcade-sound-kit` | `0.2.1` | Prioritario en presentación (Fase 3) | `definePackSound`, `tone`, `noiseBurst`, `racingPack`, `racingExtraPack`, `validateRecipe`, `renderFinal`, `applyLoudnessNormalization`, `encodeWav`, `computeRecipeHash` | Recetas procedurales de motor, derrape, turbo, armas, impactos y alarmas de jefe reutilizadas y normalizadas. | Audio FRACTURE | `src/games/fracture/audio/` + pipeline de build de sonidos | `TEST-007` | Bajo-medio — cambios en recetas alteran hashes de manifiesto y requieren regeneración de WAVs. | `planned` |
| `@tiny-aster/network` | `1.0.0` | Posterior (Fase 7) | `NetTypes`, `InputRingBuffer`, `InputSerializer`, `PredictionBuffer`, `InterpolationSystem`, `RemoteInputPredictor`, `ReplayManager` | Serialización, buffers de input, predicción e interpolación sobre `InputFrame` validado. | Red FRACTURE | Cliente red en `src/games/fracture/netcode/` | `TEST-013`, `TEST-016` | Alto en cooperativo — depende de `ECE-002` (multi-eje twin-stick). Sin `test` script propio en el paquete hoy. | `planned` |
| `@tiny-aster/network-colyseus` | `0.1.0` | Posterior (Fase 7) | `ColyseusTransport` | Transporte real para sesiones cooperativas autoritativas de 2–4 jugadores contra `FractureRoom` (`BaseRoom`). | Red FRACTURE + `server/` | `src/games/fracture/netcode/` + `server/src/FractureRoom.ts` | `TEST-013` | Alto en cooperativo — requiere sala autoritativa y gestión de reconexión idempotente. | `planned` |
| `@tiny-aster/react-native` | `1.0.0` | Según destino móvil (Fase 6) | `useGameLoop`, `useWorld`, `useGame`, `GameServicesProvider`, `ExpoAudioPlayer`, `nativeAudioManifest`, `NativeAssetProvider` | Integración nativa en host Expo/RN con hooks canónicos, audio nativo y lifecycle limpio. | Host Móvil | Pantalla Expo de FRACTURE | `TEST-012`, `TEST-021` | Medio — cambios en hooks de loop/lifecycle impactan pausa, foco y recuperación de errores en móvil. | `planned` |

## 3. Componentes externos a `packages/` auditados

| Módulo | Rol en FRACTURE | Estado actual | Nota |
| :--- | :--- | :--- | :--- |
| `server/` (`BaseRoom`, `DailyLeaderboardStore`, `replication/`) | Base para futura sala `FractureRoom` y rankings/fantasmas persistentes (Fases 5 y 7). | `planned` | No forma parte de `@tiny-aster/*`; es un workspace sibling en `pnpm-workspace.yaml`. |
| `src/games/shared/` (`sprites/`, `input/`, `audio/`, `rendering/`, `netcode/`, `testing/`) | Utilidades compartidas entre juegos de la app Expo (p. ej. `KineticFlowSystem`, `registerSharedJuiceSystems`, `loadAndMutateConfig`). | `unknown` → auditar en Fase 1 | Verificar qué piezas convienen reutilizar frente a promover a `@tiny-aster/gameplay-kit`. |

## 4. Capacidades ausentes detectadas (no existen como paquete)

- **`@tiny-aster/persistence`:** No existe en `master@c3ed1467`. Seguimiento en `ECE-006`.

## 5. Criterio de actualización

Al cerrar cada fase del roadmap, actualizar en esta tabla: (a) estado real (`integrated` / `partial` / `blocked`), (b) archivo consumidor exacto, (c) test ejecutado con resultado real y (d) commit o PR asociado.
