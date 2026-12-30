# FRACTURE — Fase B: profundidad jugable

- **Identificador:** `SPEC-PROD-PHASE-B-001`
- **Estado:** propuesta de diseño y roadmap; no autoriza implementación automática.
- **Fecha:** 2026-12-30
- **Base de referencia:** `main` en `23f4b89e2582e2e9f661f2d25aa85f686a7d4c72`.
- **Documentos relacionados:** [Hoja de evolución de diversión](fun-and-gameplay-evolution.md), [Evolución de la conducción](driving-fun-evolution.md) y [GDD](game-design.md).

> Este documento define dirección de producto, contratos deseados y una secuencia de trabajo. Las mecánicas descritas como propuestas no deben interpretarse como funcionalidades ya implementadas. Antes de cada PR de runtime se deberá volver a inspeccionar el código de `main`, porque esta especificación no sustituye una auditoría de implementación.

## 1. Visión

La Fase B debe convertir las mecánicas individuales de FRACTURE en un ecosistema de gameplay donde las decisiones del jugador alteren los encuentros, el entorno, la conducción, las builds y el desarrollo de la expedición.

La hipótesis central:

**El jugador no debería limitarse a superar encuentros: debería aprender a manipular el mundo que los produce.**

Un piloto experto no solo derrapa mejor. Utiliza el derrape para posicionarse, provoca colisiones, explota elementos del escenario, aprovecha sinergias de módulos y acepta consecuencias para conseguir una ventaja posterior.

La profundidad no se medirá por el número de sistemas o entidades añadidos, sino por:

- Más decisiones significativas por encuentro.
- Más de una solución viable para problemas importantes.
- Diferencias mecánicas perceptibles entre builds.
- Mayor expresión de habilidad en la conducción.
- Continuidad entre decisiones de distintos sectores.
- Situaciones emergentes que el jugador pueda explicar y atribuir a sus propias acciones.

## 2. Principios y límites de diseño

### 2.1 Aprovechar antes de sustituir

FRACTURE ya cuenta con fundamentos que deben evolucionarse, no duplicarse:

- Simulación headless y bucle de simulación separado de la presentación.
- Tick fijo, RNG de gameplay separado del RNG de presentación y sistema de replay determinista.
- Eventos de sector de convoy y emboscada.
- Derrapes por etapas, perfiles de conducción por chasis, superficies y desafíos de conducción.
- Near Miss / registros de proximidad y recompensas relacionadas con maniobras, cuya cobertura exacta debe verificarse en la implementación antes de ampliar su contrato.
- Barriles, minas, zonas eléctricas, barricadas, detonaciones y cadenas ambientales.
- Diez módulos existentes: `overdrive_turbo`, `pierce_rounds`, `reactive_armor`, `blast_expander`, `scrap_magnet`, `rapid_loader`, `drifter_core`, `ramrunner_rig`, `stormrunner_coil` y `mobile_gunner`.
- Rutas, biomas, mutadores, progresión de sector y encuentros de jefe.

Esta lista es una línea base de capacidades conocidas, no una garantía de que cada comportamiento esté equilibrado, completo o libre de defectos. Cada PR debe citar símbolos y tests concretos del HEAD que modifica.

### 2.2 Simulación autoritativa

Todo resultado que afecte al gameplay pertenece a la simulación:

- Selección y resolución de encuentros.
- Activación, daño, propagación y destrucción ambiental.
- Puntuaciones, récords y recompensas de conducción.
- Activación y efectos de sinergias.
- Estado de campaña y consecuencias entre sectores.

Renderer, audio, HUD, cámara y partículas presentan resultados; nunca los deciden.

### 2.3 Determinismo y replay

Debe mantenerse el contrato:

`same(initialState, inputFrames, fixedDt, simulationVersion) => same(authoritativeState)`

Por tanto:

- Usar exclusivamente el RNG autoritativo para decisiones aleatorias de gameplay.
- No usar reloj real, temporizadores de plataforma ni RNG de presentación para resolver sistemas jugables.
- Resolver candidatos, colisiones y cadenas con orden estable y desempates explícitos.
- Incorporar cualquier nuevo estado autoritativo al snapshot/hash y a las pruebas de replay.
- Versionar el formato de replay cuando cambie la estructura serializada o la semántica que lo requiera; no aumentar la versión por cambios puramente documentales.
- Mantener límites explícitos de entidades, profundidad de cadenas, eventos concurrentes y trabajo por tick.

### 2.4 Diseño sistémico acotado

No construir un motor genérico de eventos, scripting, física o reglas. Preferir estructuras tipadas y reglas pequeñas que respondan a necesidades demostradas por encuentros reales.

Evitar:
- Una migración global a ECS.
- Un sistema de campaña persistente de mundo abierto.
- Sinergias automáticas para todas las parejas de módulos.
- Complejidad de IA que no pueda producir decisiones legibles.
- Recompensas permanentes que conviertan la progresión en inflación de estadísticas.

## 3. Modelo de integración

Los cinco objetivos deben conectarse mediante un flujo común:

1. El **director de encuentros** introduce una situación con objetivos y presión.
2. Las **interacciones ambientales** proporcionan herramientas y riesgos.
3. La **maestría de conducción** permite posicionarse y ejecutar soluciones con habilidad.
4. Las **sinergias de módulos** modifican las estrategias disponibles.
5. Las **consecuencias entre sectores** registran resultados relevantes y condicionan situaciones posteriores.

No son cinco subsistemas que deban comunicarse libremente. La simulación conserva la autoridad y cada sistema expone entradas, resultados y eventos tipados. Las dependencias deben ser explícitas y unidireccionales cuando sea posible.

## 4. B1 — Director de encuentros contextuales

### 4.1 Objetivo

Evolucionar los eventos existentes de convoy y emboscada hacia encuentros que respondan al estado del sector y creen decisiones con varias soluciones posibles.

El director no debe limitarse a escoger un evento aleatorio. Debe seleccionar una situación apropiada, controlar su intensidad y resolver sus consecuencias.

### 4.2 Responsabilidades

**Evaluar contexto.** Considerar únicamente señales autoritativas disponibles y útiles:

- Sector, bioma y ruta.
- Fase de juego y proximidad de transiciones de jefe.
- Vida, turbo y configuración del jugador.
- Chasis y módulos activos.
- Enemigos, roles, peligros y objetos presentes.
- Encuentros recientes, resultados y cooldowns.
- Espacio disponible y condiciones válidas de aparición.

No inferir habilidades del jugador a partir de telemetría de presentación ni añadir perfiles de comportamiento complejos antes de demostrar su utilidad.

**Generar candidatos.** Cada candidato debe declarar:
- Condiciones de elegibilidad.
- Peso o prioridad contextual.
- Coste de amenaza/intensidad.
- Requisitos de espacio y entidades.
- Exclusiones y cooldown.
- Objetivo, condiciones de éxito, fracaso y expiración.
- Consecuencias posibles.

La selección ponderada, cuando exista, utilizará el RNG de gameplay y un orden estable de candidatos. Los pesos no deben ocultar reglas imposibles de depurar.

**Controlar intensidad.** Limitar eventos simultáneos, presupuesto de amenaza, frecuencia, aparición fuera de pantalla y conflictos con jefes o transiciones. El director no debe convertir cada segundo en una nueva interrupción.

**Gestionar ciclo de vida.** Modelo conceptual recomendado:

`eligible → warning → active → (escalating) → resolved → aftermath`

No todos los encuentros necesitan todas las fases. Los cambios deben estar gobernados por ticks y condiciones de simulación, no por timers externos.

### 4.3 Evolución de encuentros

| Encuentro | Evolución propuesta | Decisiones del jugador |
| --- | --- | --- |
| Convoy | Vehículos con roles, carga, escoltas, rutas y estados individuales. | Interceptar, eliminar escoltas, bloquear, embestir, saquear o dejar escapar. |
| Emboscada | Respuesta adaptativa al desarrollo del combate. | Romper el cerco, atraer atacantes a peligros, eliminar una unidad clave o retirarse. |
| Conflicto entre grupos | Dos grupos hostiles compiten por una posición o recurso. | Intervenir, explotar el conflicto, atraer a un grupo o evitarlo. |
| Operación de recuperación | Instalación o depósito con recompensa y defensa ambiental. | Asumir riesgo, desactivar defensas o abandonar la recompensa. |

Priorizar la evolución de convoyes y emboscadas existentes. El conflicto entre grupos será el primer encuentro nuevo solo después de disponer de métricas y reglas de concurrencia.

### 4.4 Reglas de calidad

- El encuentro debe comunicar objetivo, amenaza y oportunidad.
- Ignorar un evento debe ser una opción válida, no siempre un fallo.
- El resultado debe ser atribuible a acciones del jugador y reglas visibles.
- El director debe evitar repetir situaciones equivalentes en intervalos cortos.
- No generar encuentros imposibles para la configuración o el estado actual.
- Resolver y limpiar entidades/estado al terminar; evitar referencias colgantes al cambiar de sector.

### 4.5 Criterios de aceptación

- Tests deterministas de elegibilidad y selección con semilla fija.
- Tests para exclusiones, cooldowns, límites de concurrencia y presupuesto.
- Tests de todos los caminos terminales: éxito, fracaso, expiración e interrupción válida.
- Un encuentro puede ignorarse sin corromper el estado de campaña.
- Un escenario reproducible demuestra al menos dos soluciones válidas con consecuencias diferenciadas.

## 5. B2 — Interacciones ambientales sistémicas

### 5.1 Objetivo

Convertir el entorno de una colección de objetos con efectos aislados en un conjunto acotado de elementos que reaccionan a estímulos y pueden utilizarse tácticamente por el jugador y los enemigos.

No se busca un motor de física general. Se busca ampliar las relaciones entre objetos, superficies, daño, conducción y encuentros.

### 5.2 Contrato de interacción

Cada elemento interactivo debería definir, según corresponda:

- Identidad y estado autoritativo.
- Estímulos admitidos: impacto, explosión, embestida, electricidad, colisión o contacto.
- Condiciones de activación.
- Transiciones de estado.
- Efectos producidos y objetivos afectados.
- Límites de propagación y cooldown.
- Causa/origen para trazabilidad y prevención de recompensas duplicadas.
- Condiciones de destrucción, desactivación y limpieza.

La resolución debe ser estable y acotada. Los efectos encadenados no pueden generar trabajo ilimitado en un tick.

### 5.3 Elementos candidatos

**A. Generadores y redes eléctricas**
- Alimentan mecanismos o zonas peligrosas.
- Pueden desactivarse, destruirse o sobrecargarse.
- Su estado puede modificar el peligro local y las rutas disponibles.
- Una descarga debe tener alcance, duración y objetivos explícitos.

**B. Depósitos, válvulas y combustible**
- Distinguir detonación instantánea de liberación persistente de peligro.
- Una válvula dañada puede crear una zona temporal.
- La explosión puede modificar otros objetos, pero con límites de propagación y atribución de causa.

**C. Maquinaria industrial**
- Prensas, grúas, compuertas y mecanismos de carga pueden bloquear, desplazar o dañar.
- Sus ciclos deben estar telegrafiados y tener contrajuego.
- Evitar convertirlos en secuencias cinemáticas inevitables.

**D. Estructuras destructibles**
- Barreras y estructuras seleccionadas pueden abrir atajos, crear cobertura o cambiar la navegación.
- La destrucción debe modificar colisiones y navegación de forma coherente.
- No introducir destrucción libre de todo el escenario en la primera iteración.

**E. Superficies reactivas**
- Algunos sucesos pueden extender, transformar o neutralizar superficies existentes.
- Mantener un catálogo pequeño de combinaciones legibles.
- El cambio de superficie afecta a conducción solo desde el estado de simulación.

### 5.4 Primera vertical slice

Implementar solo dos familias para demostrar el contrato:
1. Generador eléctrico con estado activado/desactivado y zona afectada.
2. Depósito o válvula con daño, liberación/activación y reacción secundaria acotada.

Ambas deben interactuar con jugador, enemigos y objetos existentes cuando la regla tenga sentido. No se debe asumir que todas las armas o estímulos pueden activar todo.

### 5.5 Criterios de aceptación

- Tests de cada transición de estado y estímulo soportado.
- Tests de orden estable y límites de cadenas.
- Sin doble recompensa por una misma causa.
- Las colisiones y superficies coinciden con el estado visual.
- El jugador y los enemigos pueden beneficiarse o verse perjudicados según reglas explícitas.
- Escenario de prueba donde una interacción ambiental ofrece una alternativa real a disparar directamente.

## 6. B3 — Maestría de conducción

### 6.1 Objetivo

Transformar las mecánicas de derrape, Near Miss, Slalom y maniobras en una disciplina con techo de habilidad, objetivos legibles y progresión de dominio.

No reemplazar el modelo de conducción ni crear una segunda física. La maestría evalúa el estado y los eventos de conducción que ya produce la simulación.

### 6.2 Dimensiones de habilidad

1. **Control:** iniciación, mantenimiento, contra-dirección y salida del derrape.
2. **Precisión:** proximidad segura, paso por espacios estrechos y ausencia de colisiones.
3. **Fluidez:** encadenamiento de maniobras distintas sin repetir exploits.
4. **Conducción táctica:** uso de superficies, posicionamiento, embestidas y líneas de aproximación para crear oportunidades de combate.

### 6.3 Evaluación

La valoración debe premiar calidad y contexto, no simplemente duración o repetición.

| Acción | Señales a evaluar |
| --- | --- |
| Derrape | Ángulo útil, estabilidad, duración dentro de rango y calidad de salida. |
| Contra-dirección | Corrección efectiva y control de oscilaciones. |
| Near Miss | Proximidad geométrica válida, velocidad, amenaza real y ausencia de colisión. |
| Slalom | Alternancia, velocidad y precisión. |
| Trazada | Velocidad conservada, trayectoria y correcciones necesarias. |
| Maniobra táctica | Resultado útil: evasión, posicionamiento, impacto o activación ambiental. |

Las señales, umbrales y fórmulas deben calibrarse con datos de juego. No fijar multiplicadores arbitrarios en la especificación. Near Miss debe verificarse contra el comportamiento actual: distinguir detección de proximidad, registro estadístico y recompensa efectiva antes de extenderlo.

Evitar:
- Recompensar derrapes largos sin control.
- Contar repetidamente la misma amenaza o maniobra.
- Incentivar colisiones deliberadas para obtener puntuación.
- Hacer que la puntuación de conducción sea una fuente ilimitada de turbo o recursos.

### 6.4 Desafíos

Ampliar gradualmente los modos existentes con variantes:
- Circuitos de derrape con zonas y salidas limpias.
- Slalom técnico con umbrales de velocidad.
- Precisión extrema en espacios estrechos.
- Evasión ofensiva con proyectiles o amenazas telegrafiadas.
- Trazadas que premien conservar velocidad y reducir correcciones.

Los retos deben admitir más de un chasis, aunque cada uno pueda tener fortalezas distintas.

### 6.5 Maestría por chasis

Registrar récords separados por chasis y disciplina. La identidad debe reforzar características reales del vehículo, sin forzar un único estilo:

- Interceptor: precisión, Slalom y cambios rápidos de dirección.
- Asedio: gestión del impulso, embestidas y destrucción.
- Arponero: control lateral, derrape y salidas con turbo.

Estas asociaciones son hipótesis de diseño; validar contra las estadísticas y el manejo actuales de cada chasis antes de fijar retos o recompensas.

### 6.6 Persistencia y resumen

Registrar, como mínimo:
- Mejor puntuación por desafío y chasis.
- Mejor tiempo válido.
- Récord de cadena de maniobras.
- Near Miss válidos consecutivos.
- Salidas excelentes.
- Sesiones sin colisión cuando el reto lo requiera.

El resumen de expedición debe explicar la ejecución con pocas métricas comprensibles y destacar una maniobra significativa. Los valores deben proceder de datos reales, nunca de estadísticas inventadas por la UI.

Preferir recompensas de reconocimiento, retos, fantasmas y cosméticos. Evitar bonificaciones permanentes de potencia por repetir desafíos.

### 6.7 Criterios de aceptación

- Evaluación determinista e independiente del renderer.
- Tests de límites, falsos positivos, duplicados y colisiones.
- La puntuación distingue calidad de cantidad.
- Récords persistentes validados y tolerantes a fallos de almacenamiento.
- Desafíos probados con los tres chasis.
- Resumen generado exclusivamente desde resultados autoritativos.

## 7. B4 — Sinergias entre módulos

### 7.1 Objetivo

Hacer que algunas combinaciones cambien decisiones y patrones de juego, en lugar de limitarse a sumar estadísticas.

No implementar las 45 parejas posibles de los diez módulos. Comenzar con tres sinergias deliberadas, medirlas y ampliar solo cuando exista una necesidad clara.

### 7.2 Candidatas para prototipos

Las combinaciones siguientes son propuestas de diseño. Su viabilidad depende de los efectos reales de cada módulo en el HEAD de implementación.

| Sinergia | Módulos | Identidad | Coste/contrapartida a validar |
| --- | --- | --- | --- |
| Demolición cinética | `ramrunner_rig` + `blast_expander` | Embestir enemigos/objetos para iniciar detonaciones y reacciones de área. | Exposición a corta distancia y necesidad de impulso. |
| Circuito de tormenta | `stormrunner_coil` + `pierce_rounds` | Preparar y propagar daño eléctrico entre grupos. | Menor eficacia contra objetivos aislados y dependencia de posicionamiento. |
| Artillero de derrape | `drifter_core` + `mobile_gunner` | Convertir una salida de derrape de calidad en ventana ofensiva móvil. | Ventana breve y menor eficacia cuando se permanece estático. |
| Blindaje de recuperación | `reactive_armor` + `scrap_magnet` | Convertir recuperación arriesgada de recursos en defensa temporal. | Obliga a exponerse y recoger recursos. |
| Sobrecarga de combate | `overdrive_turbo` + `rapid_loader` | Ventana de fuego intenso durante el turbo. | Consume recursos ofensivos con mayor rapidez. |

### 7.3 Contrato de sinergia

Cada sinergia debe declarar:
- Módulos requeridos y condición exacta de activación.
- Efecto nuevo y duración.
- Prioridad respecto a los efectos individuales.
- Coste, límite o contrapartida.
- Feedback legible.
- Comportamiento ante pérdida, reemplazo o desactivación de un módulo.
- Interacción con hit-stop, replay y resimulación, si corresponde.

No permitir multiplicadores encadenados sin límite. Preferir efectos acotados, condiciones explícitas y una única fuente de autoridad para cada resultado.

### 7.4 Presentación de recompensas

Cuando una recompensa completa una combinación, la UI puede comunicar la sinergia y su comportamiento. No ocultar efectos esenciales en texto ambiguo. La oferta debe seguir siendo valiosa sin depender de una pareja específica.

### 7.5 Criterios de aceptación

- Tests individuales y combinados para cada pareja.
- Tests de stacking, orden de aplicación, reemplazo y límites.
- No hay doble aplicación del mismo modificador.
- Builds distintas producen diferencias observables sin una opción dominante.
- Las sinergias no invalidan los módulos usados por separado.

## 8. B5 — Consecuencias entre sectores

### 8.1 Objetivo

Dar continuidad a decisiones relevantes sin simular una economía o un mundo persistente completo.

La campaña debe recordar acciones que tengan consecuencias comprensibles en sectores posteriores. La continuidad debe crear oportunidades y costes, no castigos automáticos.

### 8.2 Estado de campaña acotado

Prototipo inicial con tres dimensiones discretas y acotadas (por ejemplo, 0–3):

- **Suministros:** recursos recuperados, convoyes interceptados y depósitos saqueados.
- **Alerta:** actividad hostil generada por eventos, rutas y convoyes que escapan.
- **Control industrial:** estado de instalaciones relevantes tomadas, destruidas o desactivadas.

Estos nombres y rangos son un modelo conceptual, no un contrato de código. Antes de implementarlos se debe comprobar qué información ya existe en el estado de expedición y evitar duplicar contadores o derivar dos veces el mismo resultado.

### 8.3 Reglas de consecuencia

| Acción | Efecto local | Posible consecuencia posterior |
| --- | --- | --- |
| Interceptar convoy | Recompensa inmediata. | Más suministros y posible aumento de alerta. |
| Dejar escapar convoy | Se pierde la recompensa de interceptación. | Puede reaparecer como objetivo o afectar a recursos de otra zona. |
| Superar emboscada | Resolver amenaza. | Reducir presión local o habilitar información/oportunidad. |
| Destruir generador | Desactivar peligro local. | Menos infraestructura eléctrica activa en una zona relacionada. |
| Elegir ruta arriesgada | Más recompensa potencial. | Más alerta o amenaza, con mayor oportunidad de botín. |
| Elegir ruta segura | Recuperación y menor exposición. | Menor presión, pero menos recompensa potencial. |

Cada consecuencia debe tener una explicación visible y una duración explícita: siguiente sector, próximos N sectores o resto de expedición. Evitar efectos permanentes por defecto.

### 8.4 Integración con el director

El director consume el estado de campaña como contexto, no como una orden rígida. Un nivel alto de alerta puede aumentar el peso de candidatos hostiles, pero nunca debe generar un encuentro inválido o imposible. El estado industrial puede habilitar o excluir variantes ambientales; suministros pueden modificar oportunidades de recuperación.

El mismo estado no debe alterar silenciosamente la dificultad de todos los subsistemas. Cada efecto tiene que ser local, documentado y testeable.

### 8.5 Replay, snapshot y migración

El estado de campaña es autoritativo:
- Se inicializa de forma explícita.
- Se actualiza a través de resultados de eventos/decisiones con reglas idempotentes.
- Se incluye en snapshot y hash determinista.
- Se reproduce desde los mismos inputs.
- Se limpia o finaliza al terminar la expedición según el contrato de persistencia.
- Si afecta al formato serializado de replay, actualizar versión, fixtures y compatibilidad deliberadamente.

No guardar consecuencias únicamente en almacenamiento externo ni reconstruirlas desde timestamps de UI.

### 8.6 Criterios de aceptación

- Tests de transición, límites, duración y expiración.
- Cada consecuencia se aplica una sola vez.
- Ignorar un evento produce un resultado coherente.
- La campaña se reproduce con el mismo estado final en replay.
- El director consume consecuencias sin romper elegibilidad, presupuesto ni límites de encuentro.
- La UI comunica causa y efecto sin revelar información que el jugador aún no conoce.

## 9. Roadmap y dependencias

La secuencia recomendada es:

| Fase | Entrega | Resultado |
| --- | --- | --- |
| B0 | Instrumentación y escenarios reproducibles | Línea base para evaluar variedad, uso de mecánicas y rendimiento. |
| B1 | Maestría de conducción | Evaluación, retos y resumen apoyados en la conducción existente. |
| B2 | Interacciones ambientales | Dos familias nuevas conectadas con reglas existentes. |
| B3 | Director contextual | Evolución de convoy/emboscada y un encuentro nuevo. |
| B4 | Sinergias | Tres combinaciones con identidad y contrapartidas. |
| B5 | Consecuencias entre sectores | Memoria de campaña acotada integrada con el director. |

### Dependencias

- B0 precede a la evaluación de equilibrio de las demás entregas.
- B1 puede desarrollarse en paralelo al prototipo ambiental después de acordar el contrato de telemetría.
- B2 ofrece herramientas para los encuentros de B3.
- B3 debe exponer resultados tipados que B5 pueda consumir.
- B4 debe reutilizar efectos ambientales y de conducción ya validados; no diseñar sinergias sobre capacidades hipotéticas.
- B5 se implementa después de estabilizar los resultados de eventos que producen consecuencias.

### División sugerida en PR

1. **B0 — Gameplay measurement baseline:** métricas autoritativas mínimas, fixtures y escenarios reproducibles; sin cambios de equilibrio.
2. **B1.1 — Driving mastery events:** normalizar y probar señales de conducción existentes.
3. **B1.2 — Driving challenges and summary:** retos y resumen de conducción.
4. **B2.1 — Environmental interaction contract:** tipos, transiciones y tests, sin añadir familias masivas.
5. **B2.2 — Generator vertical slice.**
6. **B2.3 — Fuel/depot vertical slice.**
7. **B3.1 — Encounter director constraints and candidate selection.**
8. **B3.2 — Convoy/ambush evolution.**
9. **B3.3 — Faction conflict encounter.**
10. **B4.1 — First three module synergies.**
11. **B5.1 — Campaign aftermath state and replay coverage.**
12. **B5.2 — Director integration and player-facing consequence summary.**

Cada PR debe tener un único resultado observable, tests propios y alcance reversible. No combinar la creación de una arquitectura genérica con contenido de gameplay.

## 10. Métricas de validación

Medir antes y después, evitando usar una única cifra como sustituto de diversión.

### Encuentros
- Frecuencia y distribución de eventos por sector.
- Eventos iniciados, completados, ignorados y expirados.
- Variedad de soluciones utilizadas.
- Repetición de candidatos equivalentes.
- Tiempo de exposición a encuentros y acumulación de amenazas.

### Entorno
- Interacciones iniciadas por jugador, enemigos y cadenas.
- Objetos activados/destruidos por tipo de estímulo.
- Profundidad y tamaño de cadenas.
- Daño y eliminaciones atribuibles al entorno.
- Casos de feedback confuso o resultados inesperados.

### Conducción
- Distribución de calidad de derrape y salidas.
- Near Miss válidos por sesión y falsos positivos.
- Maniobras distintas por cadena.
- Velocidad conservada y colisiones durante desafíos.
- Participación y finalización por chasis.

### Módulos
- Frecuencia de selección y abandono.
- Tasa de aparición de cada sinergia.
- Rendimiento por build y tipo de encuentro.
- Diversidad de módulos elegidos.
- Señales de dominancia o combinación obligatoria.

### Consecuencias
- Consecuencias activadas y duración.
- Eventos posteriores afectados.
- Decisiones que el jugador puede identificar como causa.
- Variación de resultados entre expediciones reproducibles.

No fijar umbrales numéricos de éxito sin una línea base. B0 debe producir datos suficientes para definirlos.

## 11. Calidad técnica y pruebas transversales

Toda entrega de la Fase B debe cumplir:

- TypeScript estricto; no introducir `any` ni casts inseguros.
- No añadir dependencias sin justificación.
- RNG de gameplay explícito y determinista.
- Orden estable para candidatos, objetivos, colisiones y cadenas.
- Límites explícitos para trabajo por tick y entidades.
- Recompensas y transiciones idempotentes donde puedan repetirse eventos.
- Snapshot/hash/replay actualizados ante cualquier nuevo estado autoritativo.
- Tests unitarios de reglas y tests de integración de escenarios completos.
- Verificación de que el renderer no altera resultados.
- Profiling antes de optimizar; evitar asignaciones no acotadas en hot paths.
- Tests de expediciones largas para detectar acumulación de entidades, eventos o estado.
- Validación manual de legibilidad y diversión en builds representativas.

La evidencia de cada PR debe distinguir: tests ejecutados, tests no ejecutados, resultados automatizados y validación manual. No declarar una mejora divertida solo porque compila.

## 12. Definición de éxito de la Fase B

La Fase B estará lista para considerarse integrada cuando:

1. Los encuentros planteen problemas contextuales y más de una solución viable.
2. El entorno permita interacciones tácticas reproducibles y legibles.
3. La conducción recompense la ejecución y ofrezca objetivos de dominio por chasis.
4. Las combinaciones de módulos cambien decisiones sin crear una build obligatoria.
5. Las decisiones relevantes afecten a sectores posteriores de forma comprensible.
6. Todos los nuevos resultados autoritativos se reproduzcan correctamente.
7. Las sesiones de prueba muestren mayor variedad de acciones y situaciones, no solo más efectos o enemigos.

## 13. Decisión recomendada

Aprobar la Fase B como dirección de producto, pero no implementar los cinco objetivos simultáneamente.

El primer incremento debe ser **B0 — Instrumentación y escenarios reproducibles**. Después, comenzar por **B1 — Maestría de conducción**, porque fortalece la identidad central de FRACTURE y reutiliza mecánicas existentes. B2 y B3 deben conectarse a continuación; B4 y B5 aprovecharán los contratos y resultados estabilizados.

La regla de oro es sencilla: cada sistema nuevo debe ampliar las decisiones del jugador y debe poder demostrarlo en un escenario reproducible.
