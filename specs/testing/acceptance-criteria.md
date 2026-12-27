# FRACTURE — Criterios de Aceptación y Escenarios de Prueba (`TEST-*`)

- **Identificador:** `SPEC-TEST-001`
- **Versión:** `1.0.0`
- **Estado:** Fase 0 — escenarios definidos; pendiente de ejecución en Fases 1–7

## 1. Estrategia de pruebas

Las pruebas se organizan en cuatro capas:

1. **Unitarias puras (Node/Jest):** físicas, generación por semilla, reglas de combate, IA, serialización y mutadores.
2. **Integración de motor:** `FractureGame` sobre `World`, `Schedule`, `EventBus`, `WorldCommandBuffer`, `HitStopSystem`, `CombatSystem`, `SegmentGenerator`.
3. **Determinismo y replay:** reproducibilidad exacta por semilla, igualdad de `SnapshotHash` y detección de divergencias.
4. **Aceptación jugable y presentación (manual + E2E):** legibilidad visual, respuesta en los primeros 30 s, paridad Canvas/Skia, audio y lifecycle.

## 2. Catálogo de escenarios `TEST-*`

| ID | Requisitos | Fase | Escenario de aceptación (Dado / Cuando / Entonces) | Tipo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TEST-001` | `FR-001`, `ARC-010` | Fase 1 | **Ciclo de vida limpio:** Dado el juego creado desde `FractureGameDefinition`, cuando se inicializa, pausa, reanuda, reinicia y destruye (o sufre un error controlado), entonces no quedan timers, listeners ni referencias de `World` huérfanas y el reinicio restaura el estado inicial sin recargar la página. | Integración / E2E | Pendiente |
| `TEST-002` | `FR-002`, `GDR-002` | Fase 2 | **Conducción, derrape y turbo:** Dado el chasis en reposo, cuando se aplica dirección sin acelerar, el giro respeta la configuración (`ECE-003`); cuando se acelera y derrapa en curva, la velocidad lateral se amortigua de forma controlada permitiendo contraviraje; al activar turbo y soltar, existe tope de velocidad diferenciado y reversa más lenta que avance. | Unitario + Aceptación jugable | Pendiente |
| `TEST-003` | `FR-003` | Fase 2 | **Cámara reactiva:** Dado el vehículo desplazándose a alta velocidad y apuntando en otra dirección, cuando la cámara se actualiza, entonces anticipa el encuadre dentro de los límites de arena y aplica sacudida amortiguada al chocar sin marear ni salir de límites. | Integración / Visual | Pendiente |
| `TEST-004` | `FR-004` | Fase 2 | **Colisiones físicas sin tunneling:** Dado un impacto a velocidad de turbo contra un muro o esquina entre segmentos, cuando se ejecuta el paso físico fijo, entonces el vehículo no atraviesa la geometría y responde con fricción/rebote coherente. | Unitario / Física | Pendiente |
| `TEST-005` | `FR-005`, `GDR-003`, `GDR-004` | Fase 3 | **Twin-stick y 3 armas:** Dado el vehículo derrapando hacia la izquierda, cuando se apunta a la derecha y se alterna entre cañón rotativo, lanza de arco y mortero, entonces la dirección de los proyectiles es independiente del chasis y cada arma respeta su cadencia, dispersión y comportamiento de daño. | Unitario + Integración | Pendiente |
| `TEST-006` | `FR-006`, `GDR-006` | Fase 3 | **Enemigos y facciones:** Dados los 4 arquetipos enemigos en escena, cuando el jugador interactúa con ellos, entonces no se dañan entre sí (misma facción), telegrafían ataques previos al impacto y reaccionan correctamente a daño, muerte y limpieza por `WorldCommandBuffer`. | Integración | Pendiente |
| `TEST-007` | `FR-007`, `GDR-001`, `NFR-003` | Fase 3 | **Juice, VFX, audio y accesibilidad:** Cuando se producen derrape, impacto crítico o detonación en cadena, entonces `EventBus` dispara `HitStopSystem` (único dueño de `GameplayFreeze`), partículas, estelas y SFX procedurales de `arcade-sound-kit`, y al activar baja estimulación se reducen destellos/sacudidas sin perder legibilidad. | Integración + Aceptación | Pendiente |
| `TEST-008` | `FR-008`, `GDR-005`, `NFR-002` | Fase 4 | **Generación determinista por semilla:** Dadas dos ejecuciones independientes con la misma semilla, cuando `SegmentGenerator` construye un sector completo, entonces la topología, rutas bifurcadas, obstáculos y encuentros coinciden exactamente; dos semillas distintas generan variación jugable real. | Unitario / Determinismo | Pendiente |
| `TEST-009` | `FR-009`, `NFR-002` | Fase 5 | **Replay idéntico y fantasma no físico:** Dada una expedición grabada con `DeterministicReplayRecorder`, cuando se reproduce con `DeterministicReplayPlayer`, entonces el `SnapshotHash` final y los intermedios coinciden sin divergencias en `DivergenceDetector`; al mostrarla como fantasma no colisiona ni otorga loot. | Determinismo / Integración | Pendiente |
| `TEST-010` | `FR-010` | Fase 5 | **Garaje, módulos y persistencia:** Dado un desbloqueo de chasis o módulo adquirido tras una expedición, cuando se cierra y vuelve a abrir la sesión, entonces la meta-progresión persiste y los mutadores alteran las estadísticas reales de la simulación; un archivo corrupto o versión antigua se rechaza sin romper el arranque. | Integración | Pendiente |
| `TEST-011` | `FR-011`, `GDR-007` | Fase 4–5 | **Jefe por fases:** Dado el jefe *Núcleo Dragador Mk-III*, cuando su integridad cruza los umbrales de fase, entonces transiciona vía `StateMachineSystem`, ejecuta ataques telegráficos distintos, expone puntos débiles destruibles y su muerte dispara victoria una sola vez (incluso con impactos simultáneos en el mismo tick). | Integración + Aceptación | Pendiente |
| `TEST-012` | `FR-012`, `NFR-005` | Fase 6 | **Paridad Canvas/Skia e input móvil:** Dada la misma escena y secuencia de inputs en web (`CanvasRenderer`) y móvil (`SkiaRenderer`), entonces las entidades, estelas (`ECE-004`), sombras y HUD respetan la misma lectura visual y el input táctil twin-stick responde sin pérdida de foco. | Paridad / E2E | Pendiente |
| `TEST-013` | `FR-013` | Fase 7 | **Cooperativo autoritativo:** Dados 2–4 clientes conectados a `FractureRoom` mediante `ColyseusTransport`, cuando conducen, disparan y uno se desconecta/reconecta, entonces la simulación autoritativa mantiene coherencia sin duplicar entidades, con predicción local e interpolación remota suaves. | Red / Integración | Pendiente |
| `TEST-014` | `ARC-001`, `ARC-003` | Fase 1 | **Frontera de simulación pura:** `FractureGame` compila e instancia en Node puro sin globals de DOM, React, Canvas ni Skia; supera `check:simulation-boundary` y `check:core-simulation-consumer`. | Estático / CI | Pendiente |
| `TEST-015` | `ARC-005` | Fase 1+ | **Mutaciones ECS autorizadas:** Bajo estrés de spawns, proyectiles y detonaciones en cadena, no ocurre ninguna mutación estructural fuera de `WorldCommandBuffer` ni errores de iteración. | Integración / Estrés | Pendiente |
| `TEST-016` | `ARC-004`, `ECE-002` | Fase 1 / 7 | **Validación y serialización de input:** `InputFrame` y `InputValidator` aceptan conducción + puntería twin-stick simultánea y rechazan payloads corruptos o fuera de rango. | Unitario / Red | Pendiente |
| `TEST-017` | `ARC-006` | Fase 3 | **Propiedad única de `GameplayFreeze`:** Ningún sistema de gameplay congela el reloj por su cuenta; `check:gameplayfreeze-ownership` pasa en verde y `HitStopSystem` nunca deja el juego permanentemente congelado tras múltiples impactos seguidos. | Estático + Integración | Pendiente |
| `TEST-018` | `ARC-008` | Fase 1 | **Ausencia de colisiones de nombres:** Todas las exportaciones de FRACTURE en `@tiny-aster/games` usan prefijo `Fracture*` y `typecheck` global del monorepo pasa sin alias nuevos conflictivos. | Estático / CI | Pendiente |
| `TEST-019` | `ARC-009`, `ECE-005` | Fase 3 / 6 | **Tokens de color y perfiles VFX:** Los colores solarizados residen en `VisualTheme` / perfil registrado sin disparar `check:color-literals`, y los perfiles `"arcade-neon"` y `"sumi-e"` mantienen su aspecto original. | Estático + Regresión | Pendiente |
| `TEST-020` | `NFR-001` | Fase 2–3 | **Presupuesto de frame y pooling:** En un escenario de combate intenso (≥ 40 enemigos/proyectiles y estelas activas), el paso de simulación no crece en memoria ni produce caídas graves de FPS; proyectiles y partículas usan pool. | Benchmark / Estrés | Pendiente |
| `TEST-021` | `ARC-010`, `NFR-001` | Fase 1+ | **Watchdog anti-congelación silenciosa:** Ejecutando 10.000 ticks simulados con pausas, hit-stop y reinicios intercalados, el contador `tick` avanza de forma estrictamente monótona fuera de pausa y no se bloquea nunca silenciosamente. | Integración / Larga duración | Pendiente |

## 3. Regla de veracidad

Ningún escenario `TEST-*` podrá marcarse como `Passed` sin adjuntar el comando ejecutado, el resultado real y, cuando esté disponible, su duración.
