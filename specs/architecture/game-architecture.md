# FRACTURE — Arquitectura de Juego e Integración con Tiny Aster

- **Identificador:** `SPEC-ARCH-002`
- **Versión:** `1.0.0`
- **Estado:** Fase 0 — arquitectura propuesta y contrastada contra `master@c3ed1467`
- **Paquetes primarios:** `@tiny-aster/core`, `@tiny-aster/gameplay-kit`, `@tiny-aster/games`, `@tiny-aster/renderer-canvas`, `@tiny-aster/arcade-sound-kit`
- **Paquetes secundarios / posteriores:** `@tiny-aster/renderer-skia`, `@tiny-aster/react-native`, `@tiny-aster/network`, `@tiny-aster/network-colyseus`

## 1. Objetivo

Definir la arquitectura de simulación pura, presentación, audio, replays deterministas y red futura de **FRACTURE**, siguiendo estrictamente el patrón ADR-015 ya operativo en `xavirodriguez/ArcadeGames` (`GeometryWarsGame` + `GeometryWarsGameClient` + `GeometryWarsRoom`).

## 2. Problema que resuelve

Prevenir el acoplamiento de reglas de juego al DOM, React o renderers locales; garantizar que FRACTURE pueda ejecutarse de forma idéntica en cliente web, app Expo/Skia, tests headless de Node, replays verificables y futuras salas autoritativas Colyseus.

## 3. Vista estructural

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                @tiny-aster/games  (Simulación pura, ADR-015)              │
│   FractureGame extends BaseGame  ·  implements Simulation (determinista)  │
│   FractureGameDefinition  ·  FractureComponentRegistry / EventRegistry    │
│                                                                           │
│   Fases ECS (SystemPhase / Schedule) + WorldCommandBuffer                 │
│   ├── Input & Vehículo:   FractureInputSystem · VehicleSteeringSystem     │
│   ├── Física & Límites:   Movement · Friction · Boundary · BroadPhase     │
│   ├── Combate & IA:       CombatSystem · Steering · GridPathfinding       │
│   ├── Spawn & Mundo:      SpawnDirector · DifficultyDirector · SegmentGen │
│   ├── Progresión & Meta:  Collectible · Checkpoint · Loot · MutatorReg    │
│   └── Determinismo:       RandomService · WorldSnapshot · SnapshotHash    │
└───────────────┬───────────────────────────────────────────┬───────────────┘
                │ Eventos (EventBus) + Estado / Snapshots   │ CompactInputFrame
        ┌───────┴────────┐                          ┌───────┴────────┐
        ▼                ▼                          ▼                ▼
┌───────────────┐ ┌───────────────┐        ┌─────────────────┐ ┌───────────────┐
│ Client Web    │ │ Client Móvil  │        │ Replays (F5)    │ │ Server (F7)   │
│ FractureGame  │ │ FractureGame  │        │ Deterministic   │ │ FractureRoom  │
│ Client        │ │ Client (RN)   │        │ ReplayRecorder  │ │ extends       │
│ CanvasRenderer│ │ SkiaRenderer* │        │ ReplayPlayer    │ │ BaseRoom      │
│ WebAudioPlayer│ │ ExpoAudioPlay │        │ DivergenceDet.  │ │ ColyseusTrans │
└───────────────┘ └───────────────┘        └─────────────────┘ └───────────────┘
* Pendiente de ECE-004 (paridad de TrailDrawer en Skia).
```

## 4. Requisitos arquitectónicos (`ARC-*`)

- **`ARC-001` — Simulación pura ADR-015:** Toda la lógica de FRACTURE reside en un módulo headless (`FractureGame` en `@tiny-aster/games`), sin imports de React, DOM, Canvas, Skia ni Expo. Supera `check:simulation-boundary` y `check:core-simulation-consumer`.
- **`ARC-002` — Subclase cliente para presentación:** La capa de app define `FractureGameClient extends FractureGame` (análoga a `GeometryWarsGameClient`), encargada de registrar el renderer hook, recursos de presentación, Juice visual y audio. El servidor headless instancia únicamente `FractureGame`.
- **`ARC-003` — Registro y factory canónicos:** `FractureGameDefinition` implementa `GameDefinition` (`name`, `createSimulation(seed, options)`, `inputSchema`, `assets`) y se registra en `GameDefinitionRegistry`. Requiere resolver previamente `ECE-001` (`GameId`).
- **`ARC-004` — Pipeline determinista de input:** Todos los comandos de jugador entran por el contrato canónico de input y `CompactInputFrame`. Dado que twin-stick + conducción requiere 4 ejes continuos, el soporte multi-eje se canaliza mediante `ECE-002` sin introducir un protocolo paralelo propietario.
- **`ARC-005` — Mutaciones ECS seguras:** Toda creación/destrucción de entidades y cambios estructurales dentro de sistemas pasan exclusivamente por `WorldCommandBuffer`. Prohibido mutar arrays de queries en iteración o guardar referencias de `World` obsoletas (`check:cached-world-references`).
- **`ARC-006` — Propiedad única de `GameplayFreeze`:** Las pausas por hit-stop utilizan únicamente `HitStopSystem` (`JUICE_HIT_STOP_POLICY_RESOURCE`, fuente `"juice"`). Ningún sistema de gameplay escribe relojes paralelos de freeze (`check:gameplayfreeze-ownership`).
- **`ARC-007` — Separación de `Trail` / VFX / Audio:** La simulación publica hechos discretos en `EventBus` (p. ej., impacto, detonación, cambio de fase, inicio/fin de derrape). La presentación, los efectos visuales y los disparadores de sonido reaccionan a esos eventos sin alterar el estado de juego.
- **`ARC-008` — Sin duplicación de colisiones de nombres:** Todas las exportaciones públicas de FRACTURE en `@tiny-aster/games` llevarán prefijo `Fracture*` para no agravar la desambiguación actual de `@tiny-aster/games/src/index.ts`.
- **`ARC-009` — Compatibilidad de tokens de color:** La paleta de yermo industrial solarizado (óxido, ocre, cian máquina) se definirá mediante `VisualTheme` / tokens semánticos del ecosistema respetando `check:color-literals`.
- **`ARC-010` — Lifecycle verificable de `BaseGame`:** Creación, inicialización, pausa, recuperación de errores y destrucción cumplen `check:basegame-lifecycle`, garantizando liberación de listeners de `EventBus`, audio y pools.

## 5. Modelo de entidades ECS propuesto

| Entidad | Componentes clave (reutilizados / propios) | Responsabilidad |
| :--- | :--- | :--- |
| **Vehículo jugador** | `Transform`, `Velocity`, `RigidBody`, `VehicleSteering`, `Health`, `Faction`, `Combo`, `KineticAccumulator`, `Trail`, `FractureTurret`, `FractureLoadout` | Movimiento con derrape, puntería independiente, integridad, energía turbo y equipamiento. |
| **Proyectil** | `Transform`, `Velocity`, `Collider`, `Damage`, `Faction`, `TTL`, `Render` (gestionado por pool) | Daño direccional o de área con `ProjectilePool` sin asignaciones por frame. |
| **Enemigo** | `Transform`, `Velocity`, `Steering`, `Health`, `Faction`, `EnemySensor`, `StateMachine`, `Collider`, `FractureEnemyRole` | Comportamientos diferenciados (dron, torreta, embestidor, artillero) con estados de telegrafiado. |
| **Jefe de sector** | `Transform`, `Health`, `Faction`, `StateMachine`, `Hierarchy` (partes destruibles), `FractureBossPhase` | Fases múltiples, ataques telegráficos y puntos débiles acoplados por jerarquía. |
| **Prop / Peligro** | `Transform`, `Collider`, `Health` (opcional), `FractureExplosive` (para `computeChainDetonations`) | Obstáculos, coberturas destructibles, barriles en cadena y trampas ambientales. |
| **Pickup / Loot** | `Transform`, `Collectible`, `Collider`, `FractureLoot` | Chatarra, núcleos y módulos recolectables con atracción (`fieldMath.computeMagnetForce`). |
| **Avatar fantasma** | `Transform`, `Render` (sin `Collider` ni `Damage`, excluido de queries físicas) | Visualización de un replay determinista (`ReplayFrame`) con cero interferencia en gameplay. |

## 6. Orden de ejecución por fases (`Schedule` / `SystemPhase`)

1. **Input:** decodificación de `CompactInputFrame` y actualización de intención de conducción/torreta.
2. **Simulación física y movimiento:** `VehicleSteeringSystem` (+ evolución `ECE-003` si aplica), `SteeringSystem`, `PhysicsIntegrateSystem` / `MovementSystem`, `FrictionSystem`, `BoundarySystem`, `HierarchySystem`.
3. **Detección y resolución:** `SpatialPartitioningSystem`, `BroadPhase` / `CollisionSystem2D`, `HitDetectionSystem`.
4. **Gameplay y reglas:** `CombatSystem`, `ContactDamageUtils`, `computeChainDetonations`, `EnemySensorSystem`, `StateMachineSystem`, `SpawnDirectorSystem`, `DifficultyDirectorSystem`, `CollectibleSystem`, `CheckpointSystem`, `DeathSystem`, `RespawnSystem`, `ComboSystem`, `KineticAccumulatorSystem`, `InvulnerabilitySystem`, `TTLSystem`.
5. **Post-simulación y determinismo:** volcado de `WorldCommandBuffer`, actualización de `HitStopSystem`, incremento de tick y captura opcional de `SnapshotHash` para verificación de replay.
6. **Presentación (solo en `*GameClient`):** `Camera2DSystem`, `ScreenShakeSystem`, `TrailSystem`, `ParticleSystem`, `JuiceSystem`, `FeedbackSystem`, `RenderUpdateSystem`, `CanvasRenderer` / `SkiaRenderer` y disparo de SFX vía `WebAudioPlayer` / `ExpoAudioPlayer`.

## 7. Audio procedural

- Base en `@tiny-aster/arcade-sound-kit` reutilizando y extendiendo recetas del dominio `racingPack` (`engine_idle`, `engine_rev`, `skid_loop`) y `racingExtraPack`, más nuevas recetas de impacto metálico, torreta, arco eléctrico, explosión y alarma de telegrafiado.
- Exportación offline determinista (WAV + manifiesto + `computeRecipeHash`) y reproducción en runtime mediante `WebAudioPlayer` (web) y `ExpoAudioPlayer` (móvil).

## 8. Replays deterministas (Fase 5) y red cooperativa (Fase 7)

- **Fase 5 (sin red activa):** `DeterministicReplayRecorder` captura semilla, `initialSnapshot` y secuencia de `CompactInputFrame`; `DeterministicReplayPlayer` re-ejecuta la simulación pura y `DivergenceDetector` compara `SnapshotHash` en intervalos fijos. Los replays superados alimentan el avatar fantasma.
- **Fase 7 (cooperativo 2–4 jugadores):** `FractureRoom extends BaseRoom` (en `server/src/`) ejecuta la misma instancia `FractureGame`. Los clientes usan `ColyseusTransport` (`@tiny-aster/network-colyseus`), `InputRingBuffer`/`InputSerializer`/`PredictionBuffer`/`InterpolationSystem` (`@tiny-aster/network`) y `LocalPredictionSystem`/`RemoteInterpolationSystem` (`@tiny-aster/core`).

## 9. Escenarios de aceptación arquitectónicos

- `ARC-001..010` verificados mediante `TEST-014` a `TEST-021` en [`../testing/engine-integration-gates.md`](../testing/engine-integration-gates.md).

## 10. Riesgos técnicos

- **Divergencia de coma flotante entre motores JS (V8 vs Hermes/JSC):** mitigar con timestep fijo, orden estable de iteración y pruebas de `DivergenceDetector` en Node antes de habilitar replays cruzados entre plataformas.
- **Fugas de estado en singletons de presentación (`WeakMap` en `JuiceSpawner`):** verificar limpieza al destruir `FractureGameClient`.
- **Dependencia implícita en `@tiny-aster/network`:** su `package.json` no declara `@tiny-aster/core` pese a re-exportar tipos desde `NetTypes.ts`; documentar y vigilar al compilar en aislado.
