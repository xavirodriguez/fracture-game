# FRACTURE — Auditoría de arquitectura y system design (versión corregida)

- **Repositorio:** `xavirodriguez/fracture-game`
- **Rama base:** `main`
- **HEAD de Fracture:** `8970ec5b6730edf3bc80faa4eb873be11b896fba`
- **Fecha de corte:** 2026-12-28
- **Repositorio del motor:** `xavirodriguez/ArcadeGames`
- **HEAD de ArcadeGames consultado:** `a103430fb0392e8057605c5ee836dbbba062b4aa` (`master`)
- **Tipo de revisión:** inspección estática de código, contratos y documentación; sin cambios de runtime.
- **Estado de validación:** no se ejecutaron builds, tests ni sesiones de juego durante esta revisión.

> Esta versión corrige y amplía el documento de auditoría anterior. Las conclusiones están limitadas a los commits indicados. Un hallazgo estático no equivale a una reproducción experimental; las hipótesis pendientes se mantienen explícitamente separadas.

---

## 1. Dictamen ejecutivo

Fracture ya es una aplicación jugable con una simulación propia que consume servicios de ArcadeGames, pero su implementación actual no coincide con varios contratos descritos en sus especificaciones. La prioridad no es migrar todo el juego a ECS ni rediseñar el motor: es formalizar el límite entre **estado autoritativo**, **reproducción determinista** y **presentación**, y hacer verificables los contratos de integración.

### Riesgos principales

1. **RNG único para gameplay y presentación (P1).** La misma instancia `SeededRandom` alimenta generación, IA, armas y efectos visuales. La cantidad de partículas varía con `reducedMotion`; por tanto, el consumo del flujo compartido puede desplazar decisiones posteriores de gameplay.
2. **Hash autoritativo incompleto y con contrato RNG mal tipado (P1).** El hash omite gran parte del estado de simulación. Además, Fracture pasa `SeededRandom.getState(): Uint32Array` a un campo denominado `rngState` que el contrato del motor tipa como `number`; no está usando el campo de estado completo `gameplayRngState`.
3. **Verificación de replay ejecutada bajo una configuración de presentación distinta (P1).** La verificación fuerza `reducedMotion: true` y `muted: true`. La primera opción puede cambiar el consumo del RNG compartido; el silencio no debería cambiar el resultado, pero el contrato debe probarlo.
4. **Persistencia con éxito ambiguo (P1).** Los métodos de almacenamiento absorben excepciones y no comunican el resultado. La UI puede anunciar un replay guardado aunque el almacenamiento haya fallado.
5. **Dos relojes de tick con semánticas distintas (P2).** `tickCount` avanza en cada llamada a `step()`, también fuera de PLAYING/REPLAY; `simTick` solo avanza en PLAYING/REPLAY. La distinción existe en código, pero no está formalizada ni aplicada de forma uniforme a efectos visuales.
6. **Autoridad temporal duplicada (P2).** El fallback local de hit-stop puede mantener congelada la simulación cuando la petición central no se acepta. El rechazo no se clasifica por causa.
7. **Arquitectura documentada desfasada respecto al producto real (P1 documental).** Las specs describen `@tiny-aster/*`, una integración monorepo-first y una simulación ECS propuesta; el código actual es una app Vite separada que importa `@arcadekernel/*` versión `0.1.0` y conserva el estado de gameplay en estructuras locales.

### Lo que NO concluye esta auditoría

- No se ha demostrado que el fallback de hit-stop cause los freezes observados.
- No se ha demostrado que cada replay guardado diverja ni que toda sesión con reduced motion produzca una divergencia visible.
- No se recomienda migrar el estado completo a ECS como primera intervención.
- No se recomienda implementar snapshots intermedios, rollback o networking hasta que exista un requisito de producto que los necesite.
- No se afirma que el repositorio carezca de validación externa: el árbol inspeccionado no contiene tests ni workflows versionados y `package.json` no define scripts de test/CI; podrían existir checks externos.

---

## 2. Alcance y evidencia

### 2.1 Fuentes de Fracture

Inspección de los siguientes archivos en el HEAD indicado:

- [simulation.ts](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/simulation.ts)
- [replay.ts](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/replay.ts)
- [App.tsx](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/App.tsx)
- [storage.ts](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/storage.ts)
- [package.json](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/package.json)
- [ADR-002](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/specs/decisions/ADR-002-headless-simulation-and-monorepo-first.md)
- [game-architecture.md](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/specs/architecture/game-architecture.md)
- [package-usage-matrix.md](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/specs/integration/package-usage-matrix.md)

### 2.2 Fuentes de ArcadeGames

- [SeededRandom.ts](https://github.com/xavirodriguez/ArcadeGames/blob/a103430fb0392e8057605c5ee836dbbba062b4aa/packages/core/src/random/SeededRandom.ts)
- [SnapshotHash.ts](https://github.com/xavirodriguez/ArcadeGames/blob/a103430fb0392e8057605c5ee836dbbba062b4aa/packages/core/src/snapshots/SnapshotHash.ts)

El SHA del motor se fija expresamente porque `master` puede evolucionar y porque las APIs consumidas deben contrastarse contra una versión concreta.

### 2.3 Método y limitaciones

- Se compararon imports, tipos, llamadas, flujo de control y contratos documentados.
- No se ejecutó `pnpm install`, `pnpm run build`, `pnpm run lint`, tests ni pruebas manuales.
- `package.json` declara `dev`, `build`, `preview`, `clean` y `lint`; no declara scripts `test` o `ci`.
- El árbol de Git inspeccionado no contiene `.github/workflows` ni archivos de test con patrones habituales. Esto no descarta pipelines externos o validaciones fuera del repositorio.
- No se inspeccionó exhaustivamente cada sistema de gameplay, cada writer de freeze ni cada consumidor de RNG. Los inventarios completos quedan como trabajo de validación.

---

## 3. Modelo arquitectónico observado

### 3.1 La simulación es headless, pero no es una simulación ECS pura

`FractureSimulation` no importa React, DOM ni Canvas, lo que permite separarla del renderer a nivel de módulo. Sin embargo:

- conserva directamente jugador, enemigos, proyectiles, obstáculos, pickups, minas, jefe, progresión y otros estados;
- actualiza esas estructuras mediante métodos locales;
- crea un `World` y usa `EventBus`, `SeededRandom`, hit-stop y componentes de trail del motor;
- no delega el avance principal del gameplay a un `Schedule` de sistemas ECS.

**Interpretación correcta:** es una simulación headless con estado de dominio propio y servicios de ArcadeGames. No debe describirse como una implementación ECS completa ni como una simulación funcionalmente pura: es mutable y coordina servicios con estado.

**Decisión recomendada:** conservar este diseño durante la estabilización. Primero formalizar límites, determinismo, lifecycle y pruebas. Considerar ECS solo cuando una necesidad concreta —composición de sistemas, tooling, serialización, rendimiento o reutilización— compense el coste de migración.

### 3.2 El contrato documental y el producto implementado han divergido

Las specs todavía describen:

- `@tiny-aster/*` y versiones `1.0.0`;
- `FractureGame` dentro de `@tiny-aster/games`;
- integración monorepo-first con `workspace:*`;
- ECS/Schedule como arquitectura objetivo ya asumida;
- renderer Canvas/Skia y cliente/servidor como capas del diseño futuro.

El código y `package.json` inspeccionados describen una app Vite + React separada que importa `@arcadekernel/core`, `@arcadekernel/gameplay-kit`, `@arcadekernel/renderer-canvas` y `@arcadekernel/arcade-sound-kit`, todos fijados a `0.1.0`.

Esto no invalida automáticamente las ADR: demuestra que el estado de decisión, el estado implementado y el plan de migración no están sincronizados. La documentación debe etiquetar cada elemento como **decidido**, **implementado**, **consumido**, **probado** o **pendiente**.

---

## 4. Hallazgos confirmados

### F-01 — Estado autoritativo fuera del ECS

- **Estado:** confirmado por inspección estática.
- **Severidad:** desviación arquitectónica / riesgo de evolución, no bug por sí mismo.
- **Evidencia:** propiedades y arrays de `FractureSimulation`; `World` se usa como servicio y no como propietario de todas las entidades.

**Impacto:** los snapshots genéricos del motor no representan automáticamente el estado real de Fracture; los tests y adaptadores deben conocer el modelo local.

**Acción:** documentar explícitamente el ownership del estado. No iniciar una migración global a ECS como respuesta automática.

### F-02 — Snapshot del adaptador de replay es de configuración inicial, no de estado restaurable

- **Estado:** confirmado.
- **Severidad:** limitación de capacidad.
- **Evidencia:** `FractureReplayAdapter.snapshot()` emite `entities: []` y metadatos de configuración; `restore()` aplica esos metadatos y llama a `resetRun()`.

**Impacto:** no soporta restaurar el estado de gameplay en un tick intermedio, seek eficiente ni rollback desde un checkpoint. El flujo actual de reproducción desde el inicio puede seguir siendo válido.

**Acción:** renombrar/documentar el contrato como snapshot de bootstrap/configuración inicial. No prometer seek ni rollback con este adaptador.

### F-03 — Hash de gameplay parcial y estado RNG conectado al campo incorrecto

- **Estado:** confirmado.
- **Severidad:** P1 para la confianza del verificador.
- **Evidencia Fracture:** `computeDeterministicHash()` incluye jugador parcialmente, puntuación, scrap, sector, wave, cantidad de enemigos, vida del jefe y un campo `rngState`. No serializa el estado individual de enemigos, proyectiles, armas, minas, temporizadores, IA ni todas las variables que condicionan decisiones futuras.
- **Evidencia del contrato del motor:** `SeededRandom.getState()` devuelve una copia `Uint32Array(4)`. El snapshot del motor distingue el campo escalar legacy `rngState?: number` del campo `gameplayRngState?: readonly number[]`.

Fracture tipa manualmente `getState()` como `() => number` y lo asigna a `rngState`. El cast no cambia el valor runtime ni lo convierte en un escalar. La implementación no utiliza el campo `gameplayRngState` que expresa el contrato del motor para el estado completo del PRNG.

**Conclusión corregida:** no es válido afirmar que el hash captura correctamente el estado completo del RNG. El tipo declarado es incompatible y la ruta de hashing no está usando el campo apropiado. Debe corregirse y probarse con una mutación de cada palabra del estado RNG.

**Acción:** diseñar un snapshot/hash de dominio de Fracture, canónico y ordenado, que incluya todos los campos autoritativos relevantes y el estado RNG completo. Evitar construir un falso `WorldSnapshot` con casts para representar datos que no son entidades ECS.

### F-04 — RNG compartido entre gameplay y presentación

- **Estado:** confirmado en el código.
- **Severidad:** P1.
- **Evidencia:** la misma propiedad `this.rng` se consume al generar geometría, barriles, enemigos, IA, dispersión de armas, rutas y también partículas, polvo, chispas y geometría decorativa.
- **Evidencia de accesibilidad:** `spawnImpactSparks()` y `spawnExplosionParticles()` reducen su número de iteraciones cuando `reducedMotion` está activo. Cada iteración consume valores de `this.rng`.

**Impacto:** una decisión de presentación puede desplazar la secuencia pseudoaleatoria usada posteriormente por gameplay. Esto viola la independencia deseable entre configuración visual y resultado de la simulación.

**Acción:** separar al menos `gameplayRng` y `presentationRng`. Clasificar cada llamada al RNG por su influencia causal; no basta con renombrar la propiedad. La generación procedural y cualquier azar que altere resultados debe permanecer en el flujo autoritativo.

### F-05 — Verificador de replay fuerza reduced motion

- **Estado:** confirmado.
- **Severidad:** P1 mientras exista RNG compartido.
- **Evidencia:** `compileAndVerify()` construye la simulación verificadora con `reducedMotion: true`; `importReplayCode()` y su segundo pase de divergencia también crean simulaciones con `reducedMotion: true`.

**Impacto:** el verificador no reproduce necesariamente el mismo contrato de consumo del RNG que la partida original. Esto puede generar falsos positivos o falsos negativos según qué estado capture el hash.

**Acción:** primero aislar los flujos RNG. Después, definir qué configuración forma parte del protocolo de replay. Las opciones de presentación —reduced motion, mute, calidad gráfica— no deben ser necesarias para reproducir el resultado autoritativo.

### F-06 — `tickCount` y `simTick` tienen semánticas diferentes

- **Estado:** confirmado; la descripción original necesita precisión.
- **Severidad:** P2, con posible interacción con F-04.
- **Evidencia:** `step()` incrementa `tickCount` al entrar, antes de comprobar la fase. `simTick` solo se incrementa cuando la fase es `PLAYING` o `REPLAY`.

Por tanto, `tickCount` no es el tick autoritativo de gameplay. Cuenta invocaciones de `step()`, incluyendo menú, pausa y fases no activas. `simTick` es el contador de pasos de simulación PLAYING/REPLAY. Además, algunos efectos visuales se condicionan por paridad o módulo de `tickCount`.

**Impacto:** los pasos de aplicación que no forman parte del replay pueden cambiar la fase/paridad de efectos visuales tras reanudar. Si esos efectos consumen el RNG compartido, pueden desplazar el RNG de gameplay. La ruta es plausible y está respaldada por el flujo de llamadas, pero falta una prueba de divergencia que identifique el primer tick.

**Acción:** definir nombres y contratos explícitos: `simulationTick`, `applicationStep` y, si hace falta, `presentationTick`. Los efectos visuales no deben condicionar el flujo RNG autoritativo. Añadir prueba de pausa/reanudación.

### F-07 — Fallback local de hit-stop crea una segunda autoridad temporal

- **Estado:** ruta de código confirmada; impacto depende del motivo de rechazo.
- **Severidad:** P2.
- **Evidencia:** Fracture solicita hit-stop al motor y, si la petición devuelve `false` y la prioridad es HIGH o superior, activa `hitStopFallbackTimer`. La simulación considera congelada la partida si está activo el hit-stop central **o** el timer local.

**Impacto:** el fallback puede aplicar un freeze incluso cuando la política central lo rechazó por cooldown o prioridad. La respuesta booleana no diferencia rechazo de política de ausencia/fallo de infraestructura.

**Acción:** no convertir cualquier rechazo en fallback. Preferir un resultado tipado que distinga `accepted`, `rejected-by-policy` y `system-unavailable`. Mantener una única autoridad de tiempo salvo que exista un contrato explícito de degradación.

**No demostrado:** que este mecanismo cause los freezes reportados por usuarios.

### F-08 — Persistencia de progreso absorbe errores sin informar

- **Estado:** confirmado.
- **Severidad:** P1/P2 según los datos afectados.
- **Evidencia:** `saveProgress()` captura excepciones de `localStorage.setItem` y retorna `void`; `loadProgress()` devuelve defaults ante errores de lectura/JSON corrupto.

**Impacto:** la aplicación puede seguir en memoria aunque no haya persistencia. Los datos corruptos, ausentes y las versiones incompatibles no son distinguibles en el resultado público.

**Acción:** devolver un resultado explícito de lectura/escritura; separar `missing`, `corrupt`, `unsupported-version` y `storage-unavailable`. Añadir recuperación/migración cuando el formato lo requiera.

### F-09 — Validación desigual de replays locales e importados

- **Estado:** confirmado.
- **Severidad:** P2.
- **Evidencia:** `importReplayCode()` valida el payload con `PORTABLE_REPLAY_SCHEMA`; `loadSavedReplays()` aplica un filtro superficial de propiedades superiores (`id`, `seed`, arrays `inputs` y `ghost`).

**Impacto:** un replay local corrupto o de versión antigua puede alcanzar consumidores sin pasar por la validación de dominio completa.

**Acción:** compartir schema/versionado y normalización para datos importados y locales. Las migraciones deben ser explícitas; no aceptar silenciosamente estructuras parcialmente válidas.

### F-10 — La UI puede confirmar un replay no persistido

- **Estado:** confirmado.
- **Severidad:** P1 por integridad percibida de datos.
- **Evidencia:** `saveReplayEntry()` devuelve las entradas anteriores si falla tanto el guardado normal como el fallback compacto. `handleSaveReplay()` no recibe un resultado de éxito/error; actualiza estado, conserva la entrada en `lastSavedReplayRef` y muestra “Replay guardado...” incondicionalmente.

**Matiz:** el fallback compacto puede guardar correctamente solo el replay nuevo. El defecto se produce cuando también falla esa escritura y la función retorna el estado anterior.

**Acción:** devolver `Result<SavedReplayEntry, StorageError>` o equivalente. La UI solo debe confirmar tras éxito confirmado. No marcar el replay como durable si solo existe en memoria.

### F-11 — Avance de simulación condicionado por disponibilidad de Canvas

- **Estado:** confirmado en el loop inspeccionado.
- **Severidad:** riesgo arquitectónico P2, no causa de freeze demostrada.
- **Evidencia:** el bucle RAF acumula tiempo y ejecuta el avance de replay/simulación dentro del bloque `if (canvas)`. El render Canvas y el pase WebGL2 también ocurren en ese bloque.

**Impacto:** la simulación no avanza si el canvas no está disponible. Esto acopla el lifecycle de presentación al reloj de simulación y dificulta ejecución headless, replay sin renderer y recuperación ante desmontajes.

**Acción:** extraer un coordinador de loop independiente del renderer. El coordinador decide cuándo ejecutar ticks fijos; los renderers consumen el último estado/snapshot disponible. Evitar introducir un hilo/worker o una arquitectura nueva hasta medir la necesidad.

### F-12 — Specs, ADRs y matriz de paquetes no reflejan el estado implementado

- **Estado:** confirmado.
- **Severidad:** P1 documental.
- **Evidencia:** `package.json` y los imports actuales usan `@arcadekernel/*` `0.1.0`; las specs todavía hablan de `@tiny-aster/*` `1.0.0`, `@tiny-aster/games`, integración monorepo-first y una matriz que marca las integraciones como `planned`.

**Impacto:** los documentos no permiten distinguir qué arquitectura se decidió, cuál se implementó y cuál está probada. Un agente de código podría ejecutar un plan ya superado o afirmar capacidades inexistentes.

**Acción:** actualizar el índice y las specs a partir del código real. Añadir campos de evidencia: commit, import consumidor, API exacta, test ejecutado y resultado. Mantener el plan futuro separado del estado actual.

### F-13 — Invariantes de replay no están completamente alineadas

- **Estado:** confirmado como brecha de esquema.
- **Severidad:** P2.
- **Evidencia:** el esquema permite `totalTicks` hasta 200.000 y `inputs` hasta 36.000; no impone que `totalTicks === inputs.length`. La exportación calcula `totalTicks` desde la longitud de inputs.

**Impacto:** el esquema acepta representaciones contradictorias aunque el exportador actual tienda a emitir valores coherentes.

**Acción:** definir la semántica de `totalTicks` (frames de input, ticks simulados o duración total) y validarla con un refinement/validador de dominio. No igualar campos hasta fijar esa semántica.

### F-14 — El flujo de importación tiene controles útiles, pero no acredita por sí solo determinismo

- **Estado:** confirmado.
- **Fortaleza:** prefijo/versionado FR3, límite de longitud, checksum, schema Zod, re-simulación, hashes y detección de divergencia.
- **Limitación:** la confianza depende de la corrección del hash y del contrato RNG/inputs/ticks. El checksum detecta corrupción accidental, no autentica al autor ni evita manipulación deliberada.

**Acción:** conservar el pipeline, corregir sus invariantes y documentar el modelo de confianza. No presentar checksum como firma criptográfica ni como mecanismo anticheat.

### F-15 — Los errores de listeners del EventBus pueden quedar ocultos

- **Estado:** confirmado en el wrapper local.
- **Severidad:** P2/P3, según los listeners conectados.
- **Evidencia:** `FractureSimulation.emit()` captura cualquier excepción de `eventBus.emit()` y la descarta sin logging/telemetría.

**Impacto:** un consumidor de eventos puede fallar sin que el emisor ni el diagnóstico lo hagan visible. La decisión protege la simulación de un listener defectuoso, pero elimina observabilidad.

**Acción:** mantener aislamiento entre listeners si es requisito, pero enviar los errores a un canal de diagnóstico no fatal con contexto del evento. No permitir que errores de presentación detengan gameplay; tampoco descartarlos silenciosamente.

---

## 5. Hallazgos anteriores corregidos o matizados

| Tema | Conclusión corregida |
| :--- | :--- |
| `SeededRandom.getState()` | Sí existe y devuelve `Uint32Array(4)`. El problema real es el cast de Fracture a `() => number` y el uso de `rngState` en lugar de `gameplayRngState`. |
| Input compacto | Los controles de teclado/táctiles inspeccionados cuantizan throttle/steer a -1/0/1 antes de codificar. No hay pérdida demostrada para el contrato actual; la limitación reaparece si se introducen ejes analógicos continuos. |
| `restore()` del replay | Es insuficiente para restauración intermedia, pero coherente con reproducción desde el inicio. Debe documentarse como bootstrap, no como snapshot completo. |
| `tickCount` | No es el tick de gameplay. `simTick` es el contador que avanza en PLAYING/REPLAY; `tickCount` cuenta invocaciones de `step()` incluso en otras fases. |
| Persistencia de replay | El fallback compacto puede guardar el último replay. La confirmación falsa ocurre si también falla ese segundo intento y se devuelve la lista anterior. |
| Hash del RNG | No debe darse por capturado correctamente: el tipo y el campo usado no corresponden al estado completo de `SeededRandom`. |
| Física vehicular | No se recomienda sustituir la física local por `VehicleSteeringSystem` sin comparar contratos y comportamiento con tests equivalentes. |
| Ausencia de CI | Solo se puede afirmar que no hay scripts test/CI en `package.json` ni workflows/tests versionados en el árbol inspeccionado. No se puede descartar CI externo. |

---

## 6. Contratos de sistema que deben quedar explícitos

### 6.1 Autoridad de estado

- **Gameplay autoritativo:** jugador, enemigos, proyectiles, armas, daño, IA, mundo procedural, progresión, puntuación, recursos y decisiones que afecten al resultado.
- **Presentación:** partículas, cámara, shake, trails, textos flotantes, geometría decorativa, audio y calidad visual.
- **Derivados:** HUD y snapshots de lectura que se recalculan desde el estado autoritativo.
- **Persistencia:** progreso/replays guardados; no deben mutar silenciosamente el resultado de una sesión ya iniciada.

La clasificación se realiza por efecto causal, no por el nombre de la clase. Una variable aparentemente visual que modifica colisiones, inputs o decisiones futuras es autoritativa.

### 6.2 Determinismo

Contrato mínimo:

`same(initialState, inputFrames, fixedDt, simulationVersion) => same(authoritativeState)`

La versión del protocolo/simulación debe formar parte de la compatibilidad del replay. La presentación puede variar sin cambiar el estado autoritativo.

El hash debe ser:
- exhaustivo respecto al estado que puede cambiar decisiones futuras;
- estable respecto al orden de colecciones;
- independiente de DOM, Canvas, audio, FPS, reduced motion y otros parámetros de presentación;
- sensible a mutaciones de cualquier campo autoritativo;
- explícito sobre los recursos externos que formen parte del estado.

### 6.3 Tiempo y pausa

Separar tres conceptos:

1. **Application frame/step:** invocación del loop; puede avanzar con menú o pausa.
2. **Simulation tick:** avanza solo cuando el contrato de simulación permite ejecutar gameplay.
3. **Presentation time:** puede continuar o degradarse durante pausa/hit-stop según la política visual.

Pausa, hit-stop y lifecycle de la pestaña no deben compartir contadores ambiguos. El replay registra los inputs asociados a simulation ticks, no frames de aplicación.

### 6.4 Replay

Distinguir cuatro capacidades:

- **Record:** capturar inputs y metadatos iniciales.
- **Playback:** reiniciar desde bootstrap y aplicar frames.
- **Verify:** comparar el estado autoritativo reproducido con checkpoints/hashes esperados.
- **Restore/seek:** restaurar un snapshot intermedio completo.

La implementación actual puede soportar Record/Playback/Verify desde el inicio, sujeto a las correcciones; no debe anunciar Restore/seek.

### 6.5 Tiempo de impacto / hit-stop

Debe existir una sola autoridad de freeze. Los consumidores deben conocer si una petición fue aceptada o rechazada y por qué. Un fallback técnico no debe reintroducir una petición rechazada por prioridad o cooldown.

### 6.6 Lifecycle y fallos

El ciclo de vida de la aplicación debe definir:
- iniciar/detener loop;
- pausar por pérdida de foco/visibilidad;
- desmontar/remontar renderer;
- error de simulación;
- error de render;
- pérdida/restauración de contexto WebGL;
- recuperación de audio;
- persistencia no disponible.

No debe haber catch-all silencioso en rutas críticas. Los errores de subsistemas no críticos pueden aislarse, pero deben generar diagnósticos observables.

---

## 7. Arquitectura objetivo incremental

No se propone una reescritura. El objetivo mínimo es una arquitectura por capas con contratos claros:

```text
Application / React
  ├── Input adapters
  ├── Lifecycle & fixed-step loop coordinator
  ├── Persistence boundary
  └── UI / HUD
          │
          ▼
FractureSimulation (headless domain simulation)
  ├── Authoritative gameplay state
  ├── Gameplay RNG
  ├── Simulation tick / phase transitions
  ├── Domain events
  └── Deterministic state projection / hash
          │
          ├── ArcadeGames services
          │     ├── EventBus
          │     ├── HitStop policy
          │     └── shared pure utilities
          │
          ▼
Presentation adapters
  ├── Presentation RNG
  ├── Canvas renderer
  ├── WebGL lighting
  ├── Camera / particles / trails
  └── Audio
          
Replay subsystem
  ├── Initial configuration
  ├── Input stream
  ├── Route decisions
  ├── Versioned schema
  └── Authoritative checkpoints / verifier
```

**Regla de dependencia:** gameplay puede emitir hechos; presentación reacciona a ellos. Presentación no puede consumir el RNG de gameplay ni modificar el estado autoritativo. El replay depende del contrato de simulación, no de React ni del renderer.

---

## 8. Plan de trabajo priorizado

No agrupar estos cambios en una PR monolítica. Cada unidad debe incluir tests de regresión y evidencia de ejecución.

### P0 — Reproducibilidad y baseline

1. Fijar SHA de Fracture y ArcadeGames en el documento de trabajo.
2. Añadir infraestructura mínima de tests de dominio para `FractureSimulation` y replay.
3. Capturar una sesión reproducible con semilla, inputs, fixed timestep y checkpoint por tick.
4. Demostrar si reduced motion y pausa cambian el primer estado autoritativo divergente.
5. Registrar comandos disponibles y resultado real de build/typecheck/tests.

**Gate:** existe una prueba que reproduce el problema o demuestra que la divergencia actual solo afecta a presentación.

### P1 — RNG y hash autoritativo

1. Inventariar todos los usos de `this.rng`.
2. Clasificar consumidores gameplay/presentación.
3. Introducir flujos RNG separados, con semillas/forks estables y contrato de inicialización.
4. Corregir el snapshot RNG usando el tipo/campo correcto.
5. Diseñar hash de dominio exhaustivo y orden estable.
6. Añadir pruebas de sensibilidad del hash y de invariancia visual.

**Gate:** mismas entradas producen idéntico estado autoritativo con reduced motion on/off; mutar cualquier campo autoritativo cubierto cambia el hash.

### P1 — Replay contract

1. Formalizar la semántica de `totalTicks`, `inputs[].t` y decisiones de ruta.
2. Versionar metadatos necesarios para reconstruir el bootstrap.
3. Unificar schema/normalización para replay local e importado.
4. Mantener snapshot inicial como bootstrap explícito.
5. Verificar replay con checkpoints autoritativos y reportar primer tick divergente.
6. Eliminar dependencia de opciones de presentación.

**Gate:** grabar → guardar → cargar → importar/exportar → reproducir produce el mismo resultado autoritativo y rechaza payloads inconsistentes.

### P1 — Persistencia observable

1. Cambiar APIs de almacenamiento a resultados explícitos.
2. Distinguir corrupción, incompatibilidad, ausencia y fallo de escritura.
3. Corregir el flujo de guardado para confirmar solo tras éxito.
4. Añadir pruebas de cuota excedida, almacenamiento bloqueado y JSON inválido.

**Gate:** ningún flujo UI anuncia persistencia durable si el almacenamiento no confirmó la escritura.

### P2 — Autoridad temporal

1. Inventariar todos los productores/lectores de hit-stop.
2. Tipar resultado de petición para distinguir política e infraestructura.
3. Eliminar fallback que ignora rechazo de política.
4. Probar prioridad, cooldown, freeze, pausa y reanudación.

**Gate:** todo freeze tiene un único propietario y una causa observable.

### P2 — Loop y lifecycle

1. Extraer el coordinador de fixed timestep de la condición de canvas.
2. Mantener renderer como consumidor del estado más reciente.
3. Añadir tests headless de avance, pausa y replay.
4. Definir recuperación ante errores de renderer/simulación y pérdida de contexto.
5. Añadir métricas/watchdog solo cuando aporten diagnóstico accionable.

**Gate:** la simulación puede avanzar/verificarse sin renderer y un fallo de render no altera el estado de gameplay.

### P2 — Documentación y contrato con el motor

1. Actualizar ADR/specs a los nombres de paquetes y versiones reales.
2. Registrar el estado real de cada integración: import, consumidor, API, tests y commit.
3. Decidir explícitamente si Fracture sigue standalone o se migra al monorepo.
4. No marcar como integrado lo que solo está importado; exigir test ejecutado.

**Gate:** un agente puede determinar qué existe, qué está probado y qué es roadmap sin inferirlo de diagramas aspiracionales.

---

## 9. Matriz de pruebas de aceptación

| Área | Prueba | Resultado esperado |
| :--- | :--- | :--- |
| RNG | Misma semilla/inputs, reduced motion on/off | Hash autoritativo idéntico en cada simulation tick |
| RNG | Variar número de partículas | Estado y secuencia RNG de gameplay sin cambios |
| RNG | Restaurar estado RNG | La secuencia siguiente coincide exactamente |
| Hash | Mutar posición/velocidad de enemigo | Hash cambia |
| Hash | Mutar cooldown/estado de IA que afecta a decisiones | Hash cambia |
| Hash | Mutar partículas/cámara/audio | Hash autoritativo no cambia |
| Replay | Grabar y reproducir desde bootstrap | Mismo estado/hash por tick |
| Replay | Pausa y reanudación antes de continuar | No introduce ticks de gameplay no grabados |
| Replay | Ruta elegida en tick N | La misma elección se aplica en el mismo simulation tick |
| Replay | Schema local/importado | Mismas reglas y errores de dominio |
| Replay | Inputs/ticks incoherentes | Rechazo explícito |
| Persistencia | localStorage bloqueado/cuota excedida | UI muestra fallo; no confirma guardado |
| Persistencia | JSON corrupto/versión desconocida | Estado de recuperación observable |
| Hit-stop | Petición rechazada por cooldown/prioridad | No se activa fallback local |
| Hit-stop | Sistema no registrado | Error de integración observable |
| Lifecycle | Canvas ausente o desmontado | El coordinador mantiene la semántica de simulación definida |
| Lifecycle | Renderer lanza | Error aislado y diagnosticado; gameplay no cambia |
| Events | Listener lanza | Error registrado sin romper otros listeners ni ocultarse |
| Integration | API de ArcadeGames cambia | Gate de contrato/test identifica al consumidor afectado |

---

## 10. Decisiones que no deben tomarse todavía

- No migrar todas las estructuras locales a ECS sin una comparación coste/beneficio y una prueba vertical.
- No implementar snapshots intermedios completos mientras el producto solo necesite reproducción desde el inicio.
- No introducir rollback o netcode como parte de esta estabilización.
- No sustituir la física local por `VehicleSteeringSystem` por similitud nominal.
- No ampliar ArcadeGames con una abstracción que solo tenga un consumidor sin demostrar reutilización.
- No atribuir freezes a hit-stop, renderer o RNG sin una reproducción instrumentada.
- No tratar checksum como firma ni como garantía anticheat.
- No añadir watchdogs que oculten excepciones o reinicien silenciosamente una simulación corrupta.

---

## 11. Referencias de implementación

### Fracture — commit `8970ec5b6730edf3bc80faa4eb873be11b896fba`

- [Simulation: hash y estado](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/simulation.ts#L543-L572)
- [Simulation: fixed-step, tickCount y simTick](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/simulation.ts#L740-L810)
- [Replay: schema](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/replay.ts#L40-L63)
- [Replay: verificación](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/replay.ts#L314-L388)
- [Replay: importación y validación](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/replay.ts#L417-L536)
- [Replay: almacenamiento](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/replay.ts#L620-L700)
- [App: persistencia y guardado](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/App.tsx#L151-L157)
- [App: confirmación de replay](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/App.tsx#L390-L410)
- [Storage](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/src/fracture/storage.ts)
- [Package scripts y dependencias](https://github.com/xavirodriguez/fracture-game/blob/8970ec5b6730edf3bc80faa4eb873be11b896fba/package.json)

### ArcadeGames — commit `a103430fb0392e8057605c5ee836dbbba062b4aa`

- [SeededRandom](https://github.com/xavirodriguez/ArcadeGames/blob/a103430fb0392e8057605c5ee836dbbba062b4aa/packages/core/src/random/SeededRandom.ts)
- [SnapshotHash](https://github.com/xavirodriguez/ArcadeGames/blob/a103430fb0392e8057605c5ee836dbbba062b4aa/packages/core/src/snapshots/SnapshotHash.ts)

---

## 12. Conclusión

La corrección arquitectónica prioritaria es restablecer una frontera causal: **la presentación no debe modificar el resultado de gameplay**. El RNG compartido, el hash incompleto/mal tipado y el verificador de replay configurado con reduced motion son el núcleo de ese problema.

En paralelo, Fracture necesita hacer observables sus fallos de persistencia y consolidar la autoridad temporal. El desacoplamiento del loop y la actualización de las specs son importantes, pero deben abordarse después de establecer pruebas reproducibles.

La arquitectura local/headless actual puede ser una base válida. El objetivo de esta auditoría no es imponer ECS ni maximizar el consumo del motor; es convertir las integraciones existentes en contratos correctos, medibles y mantenibles.

**Estado de esta revisión:** documento corregido creado en una rama de documentación; no se han modificado archivos de runtime ni ejecutado tests/builds.
