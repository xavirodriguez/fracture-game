# Inventario Verificado de Capacidades de Tiny Aster (ArcadeGames)

- **Identificador:** `SPEC-ARCH-001`
- **Versión:** `1.0.0`
- **Fuente de verdad inspeccionada:** `https://github.com/xavirodriguez/ArcadeGames`
- **Rama / HEAD verificados:** `master` · `c3ed1467` (2026-12-26, merge PR #1326 `fix/asteroids-campaign-viewport`)
- **PR abierto relevante en la fecha de auditoría:** `#1328` `fix(flappybird): align stale fixtures with current contracts`
- **Marca de motor / workspace:** Tiny Aster (`@tiny-aster/*`), monorepo `pnpm` + `Turborepo` (`packages/*`, `server`) + app Expo/RN raíz (`asteroides`).

## 1. Propósito

Registrar **únicamente** paquetes, exports, consumidores y limitaciones verificados directamente en el código fuente de `xavirodriguez/ArcadeGames@c3ed1467`, diferenciando hechos comprobados de supuestos pendientes de auditoría.

## 2. Resumen de estructura del monorepo

- **Paquetes en `packages/` (9):** `core`, `gameplay-kit`, `games`, `renderer-canvas`, `renderer-skia`, `arcade-sound-kit`, `network`, `network-colyseus`, `react-native`.
- **Servidor headless (`server/`):** `BaseRoom.ts`, `AsteroidsRoom.ts`, `GeometryWarsRoom.ts`, `PongRoom.ts`, `SpaceInvadersRoom.ts`, `DailyLeaderboardStore.ts`, `NetTypes.ts`, `metrics/`, `replication/`, `schema/`, `utils/`.
- **Juegos bajo `src/games/` (18 + `shared`):** `arkanoid`, `asteroids`, `centipede`, `echorunner`, `flappybird`, `frogger`, `galaxian`, `geometrywars`, `hitandrun`, `outrun`, `platformer`, `pong`, `racing`, `shogun`, `space-invaders`, `streets`, `tower-defense`, `vertical-shmup`, `shared`.
- **Ledgers de evolución existentes en `docs/agents/`:** `OPERATING_CONTRACT.md`, `animation-evolution-ledger.md`, `game-feel-architecture-ledger.md`, `juice-consolidation-ledger.md`, `vfx-evolution-ledger.md`, `pixelfx-vfx-quality-ledger.md`, `multiplayer-foundation-audit-and-roadmap.md`, `mp-02-input-pipeline-execution-plan.md`, `mp-03-replication-sequence-ack-execution-plan.md`, `mp-04-identity-lifecycle-audit.md`, `sprite-cache-lifecycle-audit.md`, `types-ledger.md`.

## 3. Inventario detallado por paquete

### 3.1 `@tiny-aster/core` (`1.0.0`)

- **Exports verificados en `package.json`:** `.`, `./internal`, `./simulation` (entrypoint ligero para simulación determinista pura).
- **Dependencias / peerDeps:** sin `dependencies`; `peerDependencies`: `msgpackr`, `zod`.
- **Scripts clave:** `build`, `typecheck`, `lint`, `test`, `test:replays`, `test:snapshots`, `test:rollback`, `check:simulation-boundary`, `check:simulation-consumer`.
- **APIs públicas verificadas:**
  - *ECS:* `World`, `Entity`, `EntityBuilder`, `Query`, `System`, `SystemPhase`, `Schedule`, `WorldCommandBuffer`, `BlueprintRegistry`, `CoreComponents`, `TagComponent`, `WorldUtils`.
  - *Loop y runtime:* `GameLoop`, `FrameScheduler`, `TimeScale`, `DebugManager`, `BaseGame`, `NullBaseGame`, `GamePresentationShell`, `GameplayFreezeMixin`, `IGame`, `Simulation` (`tick`, `state`, `step(CompactInputFrame)`, `snapshot()`, `restore()`), `GameDefinition`, `GameId`, `GameDefinitionRegistry`, `GameSession`, `ArcadeKernel`.
  - *Input:* `CompactInputFrame` (`{ t: number; b: number; a?: [number, number] }`), `InputSource`.
  - *Física y vehículos:* `MovementSystem`, `FrictionSystem`, `BoundarySystem`, `BroadPhase`, `CollisionSystems`, `satUtils`, `PhysicsQuery`, `RigidBodyComponent`, `JointComponent`, `JointSolverSystem`, `ShipPhysics`, `VehicleSteeringComponent`, `VehicleSteeringSystem`, `VehicleWaypointComponent`, `VehicleWaypointSystem`.
  - *IA y generación:* `FactionComponent`, `SteeringComponent`, `SteeringSystem`, `GridPathfinding`, `EnemySensorSystem`, `EnemyBehaviorHelpers`, `EnemyBehaviorRegistry`, `SegmentGenerator`.
  - *Sistemas de gameplay/juice/FX:* `CollectibleSystem`, `CheckpointSystem`, `DeathSystem`, `RespawnSystem`, `ComboSystem`, `ModifierSystem`, `KineticAccumulatorSystem`, `ScreenShakeSystem`, `StateMachineSystem`, `HitDetectionSystem`, `InvulnerabilitySystem`, `TTLSystem`, `FeedbackSystem`, `JuiceSystem`, `ParticleSystem`, `TrailSystem`, `AnimationSystem`, `SpriteAnimatorSystem`, `SpatialPartitioningSystem`, `SpatialCullingSystem`, `HierarchySystem`.
  - *Escenas y transiciones:* `Scene`, `CutsceneScene`, `CYOAScene`, `SceneManager`, `TransitionRegistry` (14+ transiciones: Fade, Iris, Dither, Pixelate, ScanlineWipe, Crossfade, Curtain, RetroGrid, DiagonalSweep, RadialWipe, CRTGlitch, DangerPulse, etc.).
  - *Eventos y render base:* `EventBus`, `Camera2D`, `RenderPipeline`, `RenderCommandBuffer`, `RenderSnapshot`, `procedural`, `FrameTimeMeter`, `RendererUtils`.
  - *Determinismo, snapshots y replays:* `RandomService`, `random`, `WorldSnapshot`, `SnapshotSerializer`, `SnapshotSerializerSoA`, `SnapshotHash`, `SnapshotBuffer`, `DeterministicReplayRecorder`, `DeterministicReplayPlayer`, `DivergenceDetector`, `RollbackSimulation`.
  - *Audio y assets:* `IAudioPlayer`, `WebAudioPlayer`, `IHapticDevice`, `AudioEventMap`, `SoundBank`, `AssetLoader`, `SpriteSheetDefinition`, `SpriteAnimator`, `WebAssetProvider`.
  - *Red base:* `NetworkTransport`, `NullTransport`, `TestTransport`, `NetworkManager`, `NetworkController`, `LocalPredictionSystem`, `RemoteInterpolationSystem`, `MultiplayerSystems`, `EntitySyncEngine`, `MultiplayerReconciler`, `InputValidator`, `ReplaySystem`.
  - *Pools/Config/Tema/Historia:* `ObjectPool`, `ComponentSetPool`, `PrefabPool`, `ProjectilePool`, `Theme`, `ConfigService`, `BaseConfigSchema`, `story`, `diagnostics`.
- **Consumidores existentes:** Todos los juegos y paquetes del ecosistema; `RacingGame.ts` consume directamente `VehicleSteeringSystem`, `TrailSystem`, `Camera2DSystem`, `ScreenShakeSystem`, `JuiceSystem`. `GeometryWarsGame.ts` y `AsteroidsGame.ts` consumen `BaseGame`, `GameDefinition`, `NetworkManager`, `LocalPredictionSystem`, `RemoteInterpolationSystem`.
- **Limitaciones reales verificadas:**
  1. **`GameId` cerrado sin `"fracture"`:** `packages/core/src/runtime/GameDefinition.ts` enumera exactamente 10 IDs (`asteroids`, `echorunner`, `space-invaders`, `flappybird`, `pong`, `geometrywars`, `platformer`, `frogger`, `racing`, `vertical-shmup`). Ver `ECE-001`.
  2. **`CompactInputFrame.a` limitado a `[number, number]`:** solo 2 ejes analógicos; insuficiente para conducción + puntería twin-stick independiente simultánea en replays/simulación pura sin empaquetado manual o evolución de contrato. Ver `ECE-002`.
  3. **`VehicleSteeringSystem` limitado para arcade-combat con derrape/turbo:**
     - Rota `trans.rotation` a ritmo constante incluso con velocidad `0` (sin curva dependiente de velocidad).
     - No aplica freno/arrastre longitudinal (`vLong` no se amortigua dentro del sistema).
     - Limita simétricamente avance y reversa a `maxSpeed`.
     - No contempla multiplicador de turbo ni expone estado de derrape/ángulo de deslizamiento para VFX/audio. Ver `ECE-003`.
  4. **No existe paquete de persistencia dedicado (`@tiny-aster/persistence`).** Ver `ECE-006`.
- **Clasificación para FRACTURE:** `unknown` → `planned` (auditoría completa; pendiente integración real en Fase 1).

### 3.2 `@tiny-aster/gameplay-kit` (`1.0.0`)

- **Exports verificados:** `.`
- **Dependencias:** `@tiny-aster/core`.
- **APIs públicas verificadas:**
  - *Combate:* `CombatSystem` (con `Damage` y `Faction` opcionales en `CombatComponentRegistry`), `CombatEventUtils`, `ContactDamageUtils`, `computeChainDetonations`.
  - *Spawn:* `SpawnDirectorSystem`, `EntityBlueprintSchema`, `BlueprintInterpreter`, `HordeScalingHelper`.
  - *Arcade:* `AttractModeController`, `ParticlePool`, `DifficultyDirectorSystem`, `LootSystem`, `PowerUpSystem`, `AchievementSystem`.
  - *Juice y VFX:* `HitStopSystem` (recurso `JuiceHitStopPolicy`, prioridad `HitStopPriority`, cooldown 0.05 s, fuente `"juice"` sobre `GameplayFreeze`), `VFXPrimitives`, `JuiceSpawner`, `ExplosionProfiles`.
  - *Mutadores, física y pools:* `MutatorRegistry`, `fieldMath` (`computeGravityForce`, `computeMagnetForce`, `computeCurrentForce`, `reflectVelocity`, `computeLeadAngle`, `computeDtScaleAt`, `isPointShelteredFromSolar`, `computeScenarioStars`), `ProjectilePoolConfig`, `CollisionLayers`.
  - *Tema:* `colors`, `GameplayColorMap`, `VisualTheme`, `gameAccents`.
- **Consumidores existentes:** `packages/games` (`space-invaders`, `geometrywars`, `asteroids`) y juegos en `src/games/` (incl. integración de `HitStopSystem` y `JuiceSpawner` con `WeakMap` de estado por mundo).
- **Limitaciones reales verificadas:**
  - `VFXVisualProfileId` en `JuiceSpawner.ts` es una unión cerrada `"arcade-neon" | "sumi-e"`; no admite perfiles adicionales como `"solarized-industrial"` de forma extensible por datos. Ver `ECE-005`.
- **Clasificación para FRACTURE:** `planned` (prioritario desde Fase 3).

### 3.3 `@tiny-aster/games` (`1.0.0`)

- **Exports verificados:** `.`
- **Dependencias:** `@tiny-aster/core`, `@tiny-aster/gameplay-kit`.
- **Rol arquitectónico (ADR-015):** Capa de simulación pura de los minijuegos, sin código de presentación. Consumida por la app Expo (`*GameClient`) y por el servidor headless (`server/`).
- **Contenido actual:** `space-invaders`, `geometrywars`, `asteroids`, `shared`.
- **Consumidores existentes:** `src/games/geometrywars/GeometryWarsGameClient.ts`, `server/src/GeometryWarsRoom.ts`, `server/src/AsteroidsRoom.ts`, `server/src/SpaceInvadersRoom.ts`.
- **Limitaciones reales verificadas:** Ya requiere alias manuales de desambiguación en `src/index.ts` para tipos genéricos (`PlayerComponent`, `GameStateComponent`, `InputComponent`, `InputState`, `INITIAL_GAME_STATE`, `ParticlePool`, `classicGameplayMod`). FRACTURE deberá exportar con prefijo propio (`Fracture*`) para evitar ampliar colisiones.
- **Clasificación para FRACTURE:** `planned` (destino obligatorio de simulación en Fase 1).

### 3.4 `@tiny-aster/renderer-canvas` (`1.0.0`)

- **Exports verificados:** `.`
- **Dependencias:** `@tiny-aster/core`.
- **APIs públicas verificadas:** `CanvasRenderer`, `CanvasShapeDrawers` (`CanvasCircleDrawer`, `CanvasBoxDrawer`, `CanvasPolygonDrawer`), `CanvasSpriteDrawer`, `CanvasTrailDrawer` (`drawTrailRibbon`, `TrailRibbonOptions`). Usa `buildRenderPlan`, `resolveRenderViewportFit`, `extractCameraState`, `applyCameraTransform`, `RENDERER_COLOR_TOKENS`, `FrameTimeMeter`, `recordAdaptiveRenderSample`.
- **Consumidores existentes:** Web renderer de juegos del monorepo (incl. trails en juegos con estelas/derrape).
- **Limitaciones reales verificadas:** Pendiente de benchmark de rendimiento con alta densidad de marcas de derrape, polvo y proyectiles en un sector grande (Fase 2–3).
- **Clasificación para FRACTURE:** `planned` (backend web primario en Fase 1–2).

### 3.5 `@tiny-aster/renderer-skia` (`1.0.0`)

- **Exports verificados:** `.` (`SkiaRenderer`, `SkiaShapeDrawers`, `SkiaSpriteDrawer`).
- **Dependencias:** `@tiny-aster/core`, `@shopify/react-native-skia`.
- **Limitaciones reales verificadas:** **Brecha de paridad confirmada:** a diferencia de `@tiny-aster/renderer-canvas`, su `src/index.ts` no exporta ningún drawer de estelas (`SkiaTrailDrawer`). Ver `ECE-004`.
- **Clasificación para FRACTURE:** `planned` (Fase 6 — compatibilidad móvil).

### 3.6 `@tiny-aster/arcade-sound-kit` (`0.2.1`)

- **Exports verificados:** `.`, `./core`.
- **Dependencias:** `wavefile`.
- **APIs públicas verificadas:** `definePackSound`, `tone`, `noiseBurst`, `chord`, `arp`, `sequence`, `racingPack` (`engine_idle`, `engine_rev`, `skid_loop`, etc.), `racingExtraPack`, `examplesPack`, `music`, `validateRecipe`, `assertValidRecipe`, `render`, `renderFinal`, `applyLoudnessNormalization`, `computeActiveRms`, `encodeWav`, `computeRecipeHash`, `readManifest`, `findOrphanWavs`, `spritesheet`, `cues`.
- **Limitaciones reales verificadas:** Herramienta offline/receta que exporta WAV + manifiesto; no sustituye al reproductor en runtime (`WebAudioPlayer` / `ExpoAudioPlayer`). Debe validarse la modulación en runtime (pitch/volumen de motor según RPM y derrape) sin depender de regenerar WAV en caliente.
- **Clasificación para FRACTURE:** `planned` (Fase 3).

### 3.7 `@tiny-aster/network` (`1.0.0`)

- **Exports verificados:** `.`
- **Dependencias:** ninguna declarada (re-exporta tipos canónicos de `@tiny-aster/core` en `NetTypes.ts` — *vigilar dependencia implícita* si se importa fuera del workspace).
- **APIs públicas verificadas:** `NetTypes`, `InputRingBuffer`, `InputSerializer`, `InterpolationSystem`, `PredictionBuffer`, `RemoteInputPredictor`, `ReplayManager`.
- **Limitaciones reales verificadas:** En `master@c3ed1467` no tiene `test` script propio en su `package.json`; su validación recae en los tests del monorepo raíz/core/server.
- **Clasificación para FRACTURE:** `planned` (Fase 7 — cooperativo; verificar antes `ECE-002` por `InputFrame`).

### 3.8 `@tiny-aster/network-colyseus` (`0.1.0`)

- **Exports verificados:** `.` (`ColyseusTransport` implementando `NetworkTransport`).
- **Dependencias:** `@colyseus/sdk`, `@tiny-aster/core`.
- **Limitaciones reales verificadas:** Sin `test` script en `package.json`; requiere servidor Colyseus activo en `server/`.
- **Clasificación para FRACTURE:** `planned` (Fase 7 — cooperativo).

### 3.9 `@tiny-aster/react-native` (`1.0.0`)

- **Exports verificados:** `.` (`useGameLoop`, `useWorld`, `useGame`, `GameServicesProvider`, `ExpoAudioPlayer`, `nativeAudioManifest`, `NativeAssetProvider`, y re-exports de tipos de red/replay de `@tiny-aster/core`).
- **Dependencias / peerDeps:** `@tiny-aster/core`; peerDeps: `expo-asset`, `expo-audio`, `expo-keep-awake`, `react`, `react-native`.
- **Limitaciones reales verificadas:** Orientado al host Expo/React Native; no aplicable en el entorno standalone Vite, sí en la rama monorepo para destino móvil (Fase 6).
- **Clasificación para FRACTURE:** `planned` (Fase 6 — host móvil).

## 4. Capacidades ausentes o por investigar antes de implementar

- **Persistencia cross-platform de meta-progresión y replays:** No existe `@tiny-aster/persistence`. Se investigará si `WorldSnapshot` + `SnapshotSerializer` + `DailyLeaderboardStore` (server) + adaptador `AsyncStorage`/`localStorage` del host bastan o justifican una evolución general (`ECE-006`).
- **Paridad de entrada táctil twin-stick en `@tiny-aster/react-native` / `src/games/shared/input/`:** Pendiente de auditar en la Fase 1 y Fase 6 antes de implementar controles móviles.
- **Rendimiento real de `SegmentGenerator` para arenas cenitales abiertas con rutas bifurcadas:** Pendiente de inspección completa del cuerpo de `SegmentGenerator.ts` en Fase 4.
- **Alcance exacto de `check:color-literals` y `check:ratchet`:** Pendiente de ejecutar contra la primera rama de integración en Fase 1.
