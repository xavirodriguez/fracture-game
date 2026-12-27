# FRACTURE — Fronteras de Propiedad (Ownership Boundaries)

- **Identificador:** `SPEC-ARCH-003`
- **Versión:** `1.0.0`
- **Estado:** Fase 0 — obligatorio para todos los incrementos Fases 1–8
- **Propósito:** Impedir duplicación de responsabilidades, fugas entre simulación y presentación, y colisiones de estado entre subsistemas.

## 1. Principio rector

**Un dato, un reloj o un efecto tiene un único propietario.** Si un subsistema necesita influir en el dominio de otro, debe comunicarse mediante el contrato explícito (componente, comando en `WorldCommandBuffer` o evento en `EventBus`), nunca mutando estado ajeno ni creando una copia paralela.

## 2. Tabla de propiedad estricta

| Dominio | Propietario exclusivo | Paquete / capa | Qué NO puede hacer | Cómo se comunica con otros |
| :--- | :--- | :--- | :--- | :--- |
| **Estado de entidades** | ECS (`World` + `CoreComponents` + `Fracture*` components) | `@tiny-aster/core` | No debe duplicarse en stores de React, arrays globales ni campos locales mutables fuera de componentes/recursos registrados. | Queries tipadas y `WorldCommandBuffer` para cambios estructurales. |
| **Reglas de gameplay** | Sistemas de `FractureGame` y sistemas reutilizados de `@tiny-aster/gameplay-kit` | `@tiny-aster/games` + `@tiny-aster/gameplay-kit` | Prohibido importar DOM, React, Canvas, Skia, audio o colores literales. Prohibido usar `Math.random()`. | Lee componentes/recursos, muta estado de simulación y emite eventos en `EventBus`. |
| **Física y colisiones** | `VehicleSteeringSystem`, `MovementSystem`, `FrictionSystem`, `BoundarySystem`, `BroadPhase`, `CollisionSystems`, `HitDetectionSystem` | `@tiny-aster/core` | No resolver colisiones ni física dentro de funciones de dibujado o callbacks de UI. | Produce `CollisionEvents` consumidos por `CombatSystem` y `EventBus`. |
| **Acontecimientos de dominio** | `EventBus` (`FractureEventRegistry`) | `@tiny-aster/core` | No pasar referencias mutables de entidades vivas ni objetos de DOM/Canvas en el payload. | Emite hechos discretos y serializables (`damage`, `killed`, `driftStart`, `bossPhase`, `lootPicked`). |
| **Coordinación temporal / Juice** | `HitStopSystem` (único dueño de `GameplayFreeze` con fuente `"juice"`) + `JuiceSystem` | `@tiny-aster/gameplay-kit` + `@tiny-aster/core` | Prohibido crear timers propios (`setTimeout`, `freezeTimer` local) que congelen el juego. | Recibe solicitudes `requestHitStop` con prioridad y respeta el cooldown canónico. |
| **VFX visuales** | `JuiceSpawner`, `VFXPrimitives`, `ExplosionProfiles`, `ParticleSystem`, `TrailSystem` | `@tiny-aster/gameplay-kit` + `@tiny-aster/core` (solo cliente) | No alterar hitboxes, daño, velocidad ni lógica de juego desde un efecto visual. | Escucha `EventBus` o lee snapshots de estado (p. ej. estado de derrape). |
| **Renderizado** | `CanvasRenderer` (web) / `SkiaRenderer` (móvil) + drawers y `Camera2D` | `@tiny-aster/renderer-canvas` / `@tiny-aster/renderer-skia` | Prohibido ejecutar un segundo renderer paralelo (`requestAnimationFrame` propio) o mutar estado ECS durante `render()`. | Consume `RenderPlan` / `RenderSnapshot` en solo lectura y `ViewportSnapshot`. |
| **Audio** | Recetas en `@tiny-aster/arcade-sound-kit`; reproducción en `WebAudioPlayer` / `ExpoAudioPlayer` | `@tiny-aster/arcade-sound-kit` + `@tiny-aster/core` / `@tiny-aster/react-native` | Prohibido disparar audio dentro de la simulación pura headless (`FractureGame`). | La capa `*GameClient` mapea eventos de `EventBus` y métricas de solo lectura (RPM/derrape) a cues de sonido. |
| **HUD y menús** | Componentes de interfaz del host + `SceneManager` / `TransitionRegistry` | App host (`src/games/fracture/`) | Prohibido almacenar lógica de combate, timers de spawn o físicas en hooks de React. | Lee snapshots acotados del juego y envía acciones discretas (`start`, `pause`, `retry`, `selectLoadout`). |
| **Persistencia y replays** | `DeterministicReplayRecorder` / `WorldSnapshot` / `SnapshotSerializer` + adaptador de almacenamiento del host | `@tiny-aster/core` + host (o `server/` para rankings) | Prohibido persistir referencias de clase, closures o estado visual transitorio. | Serializa datos versionados y validados con hash (`SnapshotHash`). |
| **Red y sincronización** | `NetworkManager`, `EntitySyncEngine`, `LocalPredictionSystem`, `RemoteInterpolationSystem`, `ColyseusTransport`, `FractureRoom` | `@tiny-aster/core` + `@tiny-aster/network*` + `server/` | Prohibido enviar estado completo en cada tick si existe delta; prohibido confiar en el cliente para daño/loot en Fase 7. | Cliente envía `CompactInputFrame`; servidor autoritativo ejecuta `FractureGame` y replica estado. |

## 3. Reglas de verificación automática asociadas

Cada frontera se apoya en guardrails reales verificadas en `xavirodriguez/ArcadeGames`:

- **Simulación sin presentación:** `check:simulation-boundary`, `check:core-simulation-boundary`, `check:core-simulation-consumer`.
- **Fronteras de paquetes:** `check:core-boundaries`, `check:gameplay-kit-boundaries`, `check:network-boundaries`.
- **Unicidad de pausa/freeze:** `check:gameplayfreeze-ownership`.
- **Contrato de input:** `check:input-contract`.
- **Ciclo de vida y referencias:** `check:basegame-lifecycle`, `check:cached-world-references`.
- **Viewport y canvas:** `check:canvas-slot-contract`, `check:viewport-ownership`.
- **Paleta y colores:** `check:color-literals`.

## 4. Violaciones explícitamente prohibidas (antipatrones)

1. Crear un `FractureRenderer` propio en vez de extender/registrar drawers en `CanvasRenderer` / `SkiaRenderer`.
2. Guardar estado de proyectiles, combos o enemigos en `useState` / `useRef` de React fuera de la simulación ECS.
3. Llamar `world.destroyEntity` o `world.addComponent` estructuralmente en mitad de una iteración sin `WorldCommandBuffer`.
4. Añadir imports de `react-native`, `@shopify/react-native-skia` o `window`/`document` en `packages/games/src/fracture/`.
5. Crear una abstracción exclusiva de FRACTURE dentro de `@tiny-aster/core` o `@tiny-aster/gameplay-kit`.

## 5. Estrategia de resolución de disputas

Si dos subsistemas necesitan compartir un dato nuevo: (1) verificar si ya existe en `CoreComponents` o `EventBus`; (2) si es específico de FRACTURE, declararlo en `FractureComponentRegistry` o `FractureEventRegistry`; (3) si es genérico y reutilizable por otros juegos, abrir una propuesta formal en [`../integration/engine-capability-evolution.md`](../integration/engine-capability-evolution.md).
