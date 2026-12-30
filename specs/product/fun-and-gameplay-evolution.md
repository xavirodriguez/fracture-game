# FRACTURE — Hoja de evolución de diversión y gameplay

- **Identificador:** `SPEC-PROD-002`
- **Estado:** propuesta de producto / backlog exploratorio; no aprobado para implementación automática.
- **Fecha:** 2026-12-30
- **Línea base:** rama `main` consultada al preparar esta propuesta.
- **Documento relacionado:** [GDD](game-design.md)

## 1. Objetivo

Aumentar la diversión de FRACTURE profundizando las acciones que ya definen su identidad: conducción arcade, derrape, turbo, combate twin-stick, interacción con el entorno y progresión roguelite.

La hipótesis central es que FRACTURE debe destacar por la combinación de:

1. **Dominio del vehículo:** conducir y trazar rutas debe ser divertido incluso sin disparar.
2. **Combate expresivo:** cada impacto comunica su importancia y responde con claridad.
3. **Creatividad sistémica:** el jugador descubre y provoca interacciones entre conducción, armas, enemigos y entorno.
4. **Decisiones tácticas:** los arquetipos enemigos crean problemas distintos que se resuelven mediante movimiento, posicionamiento y prioridad de objetivos.
5. **Construcciones con identidad:** las mejoras cambian cómo se juega, no solo elevan estadísticas.

No se propone aumentar indiscriminadamente el número de enemigos, armas, biomas, partículas o sistemas. El criterio es aumentar la variedad de decisiones y situaciones interesantes por minuto.

> **Límite de esta captura:** el texto de la propuesta recibido termina durante el pilar 5 (mejoras). Aunque la introducción anuncia ocho pilares, no se han inventado los contenidos de los pilares 6–8. Se incorporarán cuando se disponga del resto de la propuesta.

## 2. Estado actual: no confundir ideas nuevas con sistemas ya existentes

El repositorio ya contiene fundamentos importantes que deben aprovecharse antes de añadir subsistemas:

| Área | Evidencia actual | Implicación para el roadmap |
| --- | --- | --- |
| Conducción y derrape | `FracturePlayerState`, parámetros de agarre por chasis, `slipAngle`, `isDrifting`, carga de turbo y contadores de derrape en `simulation.ts` / `types.ts`. | Mejorar la calidad de la física y el feedback; no crear un segundo modelo de conducción. |
| Near-miss / precisión | El estado actual registra `driftGrazes`, pero no se ha confirmado una mecánica completa de bonificación por rozar amenazas. | Tratar Near Miss Drift como propuesta funcional pendiente de verificación e implementación, no como característica terminada. |
| Cadenas ambientales | Existen barriles, minas, zonas eléctricas, detonaciones y `chainDetonations`. | Priorizar nuevas interacciones y reglas de encadenamiento sobre añadir más tipos de explosión aislados. |
| Enemigos | Roles `drone`, `turret`, `rammer`, `artillery`, `miner` y `shield`, con estados y ataques telegrafiados. | Revisar cobertura de roles, legibilidad y composición de encuentros antes de crear arquetipos adicionales. |
| Progresión | Rutas de riesgo/seguridad, módulos de sector, mutadores, chasis y armas. | Hacer que las combinaciones creen estilos de juego distintos; evitar mejoras puramente incrementales. |
| Feedback | Eventos de gameplay, partículas, anillos, audio, hit-stop y renderer existentes. | Auditar la jerarquía audiovisual y reutilizar el pipeline actual. |

La tabla es una orientación de lectura del código, no una afirmación de que todas las ideas de este documento estén implementadas ni de que el comportamiento actual ya sea satisfactorio.

## 3. Pilares propuestos

### P1 — Conducción divertida incluso sin combatir

**Prioridad de producto: máxima.**

La conducción debe sostener por sí sola un minuto de juego interesante. El jugador debe sentir control sobre la trayectoria, la transferencia de peso y la energía con la que sale de una curva.

Líneas de exploración:

- **Derrape progresivo:** el jugador regula el deslizamiento mediante velocidad, dirección, aceleración, freno y entrada de derrape; no se limita a activar una animación.
- **Conservación de energía:** una salida limpia de curva conserva velocidad y puede convertir la maniobra en aceleración satisfactoria.
- **Transferencia de peso:** frenar, girar y acelerar producen respuestas distinguibles, con límites estables y legibles.
- **Adherencia contextual:** superficies diferenciadas modifican agarre, frenada y recuperación sin hacer impredecible el control.
- **Derrape de precisión:** mantener el control cerca de obstáculos y amenazas puede recompensar riesgo calculado.
- **Near Miss Drift:** atravesar una zona peligrosa a poca distancia de un enemigo o proyectil mientras se derrapa genera una recompensa de conducción (por ejemplo, carga de turbo o energía de combo).

**Reglas de diseño:**

- La maniobra debe ser recuperable; el jugador no debe perder el control por una pequeña variación de input.
- La recompensa se basa en habilidad observable (trayectoria, proximidad, duración/control del derrape), no en mantener pulsado un botón.
- El sistema debe distinguir derrape intencional de deslizamiento accidental.
- Los chasis conservan identidades diferentes: Interceptor ágil, Asedio pesado y Arponero equilibrado.
- Las superficies deben comunicar su agarre antes de exigir precisión.

**Criterios de validación:**

- Un recorrido de prueba sin enemigos ofrece decisiones de trazada y control interesantes.
- Dos jugadores con inputs distintos producen trayectorias distinguibles y reproducibles.
- Un derrape controlado ofrece una salida más ventajosa que girar bruscamente o deslizar sin control.
- Near Miss Drift solo recompensa proximidad real y maniobra controlada; no se activa por solapamiento, teletransporte ni colisiones.
- La configuración de presentación (VFX, audio, reduced motion) no altera el resultado autoritativo.

**No hacer todavía:** añadir una simulación de neumáticos compleja o física vehicular de competición si una mejora acotada de agarre, velocidad lateral y transferencia de energía resuelve la sensación.

### P2 — Jerarquía de impactos y feedback de combate

**Prioridad de producto: alta; aprovechar los sistemas de presentación existentes.**

Cada impacto debe comunicar qué ocurrió, su magnitud y su consecuencia. La intensidad audiovisual debe escalar con la importancia del evento, no con el número bruto de partículas.

| Evento | Respuesta esperada |
| --- | --- |
| Disparo normal | Destello breve, audio legible y reacción del objetivo. |
| Impacto confirmado | Respuesta visual y sonora que confirme contacto. |
| Impacto crítico / punto débil | Énfasis adicional, lectura inequívoca y feedback breve. |
| Derribo | Reacción de destrucción, fragmentos y recompensa claramente comunicada. |
| Cadena explosiva | Reacciones sucesivas legibles, con escalada controlada del feedback. |
| Impacto de jefe | Respuesta diferenciada según armadura, punto débil, fase y severidad. |

**Principios:**

- Reservar hit-stop, shake intenso y capas audiovisuales densas para eventos de alto valor.
- Mantener separados el evento de gameplay y su representación audiovisual.
- El feedback nunca debe ocultar proyectiles hostiles, telegráficos o el estado del vehículo.
- Respetar reduced motion, volumen y preferencias de accesibilidad sin cambiar la simulación.
- Evitar duplicar la coordinación temporal que ya proporciona el runtime.

**Criterios de validación:**

- En una escena con múltiples impactos se distingue qué objetivo recibió daño y qué fue destruido.
- El feedback de un jefe es reconocible sin depender solo del color.
- La versión con movimiento reducido conserva la misma información funcional.
- Canvas y cualquier renderer futuro mantienen equivalencia semántica de los eventos.

### P3 — Combinaciones emergentes entre conducción, armas y entorno

**Prioridad de producto: muy alta; principal fuente potencial de personalidad propia.**

El objetivo es que el jugador pueda provocar secuencias causales satisfactorias, no limitarse a disparar una habilidad con más daño.

Ejemplo de fantasía de juego:

1. Derrapar alrededor de un grupo de enemigos.
2. Cargar turbo con la maniobra.
3. Usar el turbo para embestir un vehículo enemigo.
4. Lanzarlo contra un barril reactivo.
5. La detonación activa una zona eléctrica.
6. La zona alcanza a enemigos cercanos.
7. La secuencia genera una recompensa de combo proporcional a las acciones encadenadas.

Interacciones que merece la pena investigar:

- Derrape / turbo → embestida → colisión con enemigo u objeto.
- Empuje o explosión → barril → mina o zona eléctrica.
- Armas de área → agrupación de enemigos → detonación secundaria.
- Tesla / electricidad → objetivos o elementos ambientales conectados.
- Enemigos que se desplazan o atacan entre sí y pueden activar elementos del escenario.
- Rutas y obstáculos que permiten preparar emboscadas, embestidas o detonaciones.

**Reglas de diseño:**

- Cada interacción debe tener una causa legible y una consecuencia visible.
- Las cadenas no deben conceder recompensas duplicadas por el mismo objetivo.
- Las reacciones deben tener límites deterministas de profundidad, duración y entidades procesadas.
- La recompensa debe reconocer la creatividad sin convertir cada encuentro en una explosión automática.
- El entorno debe ofrecer oportunidades, no resolver el combate sin intervención del jugador.

**Criterios de validación:**

- Un encuentro permite al menos dos soluciones viables: daño directo y uso del entorno.
- Una cadena puede reconstruirse a partir de eventos ordenados y reproducibles.
- La puntuación y el combo se conceden una sola vez por evento/objetivo según reglas explícitas.
- Las cadenas intensas no causan picos de CPU, asignaciones descontroladas ni saturación visual.

### P4 — Encuentros tácticos mediante roles enemigos complementarios

**Prioridad de producto: alta; mejorar composición antes que densidad.**

La dificultad debe surgir de problemas tácticos que se combinan, no solo de más vida, daño o unidades simultáneas.

| Rol | Presión que introduce | Respuesta que debería favorecer |
| --- | --- | --- |
| Dron perseguidor | Castiga permanecer quieto y persigue la posición del jugador. | Mantener movimiento, cambiar trayectoria y usar derrapes. |
| Torreta | Controla una zona o línea de fuego. | Flanquear, usar cobertura o destruirla primero. |
| Embestidor | Amenaza con una carga direccional. | Leer el telegráfico, esquivar y castigar su recuperación. |
| Artillero | Niega espacio con proyectiles o zonas peligrosas. | Reposicionarse y elegir una ruta segura. |
| Reparador | Prolonga la supervivencia de otros enemigos. | Priorizar el objetivo de soporte. |
| Cazador | Anticipa o intercepta la ruta del jugador. | Engañar su predicción y explotar el entorno. |

Los dos últimos son arquetipos conceptuales nuevos en esta propuesta; no deben considerarse implementados solo por aparecer en la tabla.

**Composición de encuentros:**

- Construir encuentros con roles que se complementan (por ejemplo, soporte protegido por control de zona).
- Dar al jugador una oportunidad legible de identificar la amenaza prioritaria.
- Introducir combinaciones de forma gradual y no combinar todas las presiones a la vez.
- Medir la dificultad por decisiones y espacio controlado, no solo por DPS agregado.
- Evitar que el aumento de densidad haga ilegibles los proyectiles y telegráficos.

**Criterios de validación:**

- Cada rol tiene una señal visual/sonora y una respuesta táctica identificable.
- El jugador puede explicar por qué ha recibido daño y qué decisión alternativa tenía.
- Una composición no depende de un único chasis o arma para ser superable.
- El número de enemigos no aumenta como sustituto de variedad táctica.

### P5 — Mejoras que transforman el estilo de juego

**Prioridad de producto: alta.**

Las mejoras deben producir decisiones y sinergias perceptibles. Un aumento porcentual puede ser útil, pero no debería constituir la mayor parte de las recompensas.

Dirección propuesta:

- Favorecer mejoras que conecten dos o más sistemas: derrape y turbo, embestida y explosivos, electricidad y control de zona, movilidad y posicionamiento.
- Crear elecciones con una ventaja clara y un coste, condición o especialización reconocible.
- Permitir que módulos, arma y chasis construyan estilos coherentes, pero no obligatorios.
- Ofrecer combinaciones que cambien cómo se resuelve un encuentro, no solo cuánto tarda.
- Evitar acumulaciones multiplicativas que rompan la curva de dificultad o trivialicen jefes.

**Ejemplos de arquetipos de build (hipótesis para prototipos, no especificaciones cerradas):**

- **Drifter:** recompensa derrapes precisos y convierte parte de esa habilidad en turbo o control.
- **Ramrunner:** potencia embestidas y detonaciones ambientales, a cambio de exigir entrar en distancias peligrosas.
- **Stormrunner:** enlaza arcos eléctricos y zonas de control, sacrificando parte del daño de objetivo único.
- **Artillero móvil:** combina movilidad con ventanas de disparo o reposicionamiento, evitando quedarse estático.

**Criterios de validación:**

- La elección cambia al menos una decisión repetida durante la expedición.
- La descripción anticipa el efecto real y el coste de la mejora.
- No hay una opción dominante en todos los chasis, armas y situaciones.
- Las sinergias son visibles en combate y no dependen de leer una lista larga de estadísticas.


### P6 — Eventos emergentes: situaciones dinámicas

**Prioridad de producto: muy alta; construir sobre la interacción entre conducción, enemigos, entorno y física.**

P6 no debe convertirse en un calendario de eventos aleatorios que aparecen independientemente de lo que hace el jugador. Debe ser un conjunto de situaciones sistémicas que puedan surgir de condiciones del mundo y de las acciones de sus agentes.

El jugador debe poder **detectar, provocar, aprovechar, encadenar o sufrir** estas situaciones. Un evento puede tener condiciones de inicio diseñadas, pero su desarrollo y desenlace deben depender de la simulación y de las decisiones de los participantes.

#### 6.1 Emboscadas dinámicas

Los enemigos pueden preparar o ejecutar emboscadas condicionadas por el contexto de la expedición y el comportamiento observable del jugador.

Situaciones candidatas:

- Un convoy enemigo bloquea una ruta o un cuello de botella.
- Un grupo de vehículos espera oculto tras obstáculos o fuera de la línea de visión.
- Un enemigo rápido intenta cerrar una salida o interceptar la trayectoria.
- Un vehículo pesado fuerza al jugador a cambiar de línea.
- Una emboscada fallida puede evolucionar hacia una persecución, en lugar de terminar como un encuentro estático.

**Agencia del jugador:** detectar señales previas y atravesar la formación a velocidad, rodearla, romper el bloqueo o usar el terreno y los elementos reactivos para neutralizar a sus integrantes.

**Contratos de diseño:** ofrecer indicios legibles y una oportunidad de respuesta; evitar apariciones injustas dentro del campo de colisión o sobre el jugador; definir condiciones de escape y resolución para impedir persecuciones infinitas. La emboscada debe cambiar el problema táctico, no simplemente aumentar la vida o el número de enemigos.

#### 6.2 Convoyes independientes

Introducir formaciones que se desplazan por el escenario y mantienen objetivos propios, sin depender de que el jugador esté cerca en cada instante.

Variantes posibles:

- Convoyes enemigos que transportan recursos.
- Escoltas con roles y comportamientos complementarios.
- Vehículos averiados que reducen la velocidad o alteran la formación.
- Reacciones coordinadas ante ataques, pérdida de escoltas o daños al transporte.
- La formación puede continuar su ruta, desviarse, dispersarse o intentar escapar.

**Agencia del jugador:** interceptar el convoy, perseguirlo, atacar un objetivo concreto o ignorarlo y aceptar sus consecuencias.

**Interacción sistémica:** dañar el vehículo de cabeza puede desorganizar o ralentizar la formación; eliminar una escolta puede abrir una ventana para alcanzar al transporte. El resultado debe derivarse del estado y de las reglas de cada vehículo, no de una cinemática prefijada.

**Contratos de diseño:** objetivos y estados de convoy explícitos; límites de distancia/tiempo y reglas de despawn seguras; navegación compatible con el espacio de juego; rendimiento acotado cuando el convoy está fuera de cámara. No simular una economía o logística persistente hasta demostrar que aporta decisiones interesantes.

#### 6.3 Reacciones en cadena del entorno

Los objetos del escenario pueden tener propiedades y relaciones causales que permitan que una colisión, un disparo o una explosión desencadene consecuencias secundarias.

Elementos candidatos:

- Depósitos de combustible.
- Vehículos abandonados o dañados.
- Barriles explosivos.
- Estructuras inestables.
- Generadores eléctricos.
- Contenedores de materiales peligrosos.

Ejemplo: una embestida desplaza un vehículo contra un depósito; el impacto provoca una explosión que afecta a otros objetos y altera el posicionamiento de vehículos cercanos.

**Principio esencial:** la secuencia emerge de las interacciones físicas y de las reglas de los objetos; no se reproduce como una secuencia cinematográfica cerrada.

**Contratos de diseño:** cada objeto declara qué estímulos acepta y qué efectos produce; las reacciones tienen límites deterministas de profundidad, duración y trabajo por tick; una misma causa no recompensa varias veces al mismo objetivo; las cadenas deben poder reconstruirse mediante eventos ordenados. Los efectos de presentación no son autoridad de la cadena.

#### 6.4 Fenómenos meteorológicos dinámicos

El clima puede modificar las condiciones de conducción, visibilidad y combate durante una expedición.

Fenómenos candidatos:

- Tormentas de arena que reducen la visibilidad.
- Lluvia que reduce el agarre.
- Viento lateral que afecta especialmente a vehículos ligeros.
- Tormentas eléctricas que interactúan con elementos conductores del escenario.
- Niebla que favorece aproximaciones y emboscadas.
- Olas de calor que alteran principalmente la presentación visual.

Una persecución puede cambiar de carácter al entrar en una tormenta: un chasis estable puede conservar mejor su trayectoria mientras otro pierde agarre, y una visibilidad reducida puede favorecer tanto al jugador como a sus perseguidores.

**Restricción no negociable:** cualquier fenómeno que afecte a la simulación debe estar representado en el estado autoritativo y reproducible. Sus transiciones, intensidades y efectos deben usar el RNG determinista existente o reglas deterministas; nunca depender del reloj, del renderer ni de aleatoriedad visual. Separar explícitamente clima jugable de efectos puramente cosméticos.

**Contratos de diseño:** comunicar el cambio antes de exigir una respuesta precisa; aplicar modificadores graduales y recuperables; evitar que clima y composición enemiga se acumulen hasta producir situaciones ilegibles; mantener equivalencia de resultados con la misma semilla e inputs.

#### 6.5 Rivalidades entre facciones — contenido recibido incompleto

La propuesta recibida comienza una idea de rivalidades entre facciones, pero el mensaje se interrumpe inmediatamente después del encabezado y las referencias visuales. No se inventan aquí sus reglas, ejemplos ni las restantes ideas de P6.

Como dirección pendiente de especificación, esta línea podría explorar conflictos entre grupos que tengan objetivos propios y puedan alterar el contexto del jugador; no se considera todavía una mecánica definida ni una recomendación aprobada.

#### Criterios de validación de P6

- Una situación puede iniciarse por condiciones explícitas del mundo, pero su desarrollo admite desenlaces distintos según las acciones del jugador y de los agentes.
- El jugador recibe señales suficientes para atribuir causas y tomar decisiones; no sufre emboscadas inevitables ni cambios meteorológicos arbitrarios.
- Las cadenas de entorno y las transiciones de situación son deterministas y reproducibles con la misma semilla e inputs.
- Convoyes, emboscadas y clima tienen límites explícitos de entidades, duración, distancia y coste por tick.
- Los eventos no generan recompensas duplicadas, estados bloqueados, persecuciones infinitas ni acumulaciones de presión sin salida.
- Los playtests comparan decisiones emergentes reales frente a encuentros guionizados equivalentes; contar eventos aleatorios no es una métrica de diversión.
- Los efectos visuales y sonoros comunican la situación, pero no deciden su resultado.


## 4. Secuencia recomendada de trabajo

La secuencia minimiza el riesgo de construir contenido encima de una conducción o un feedback que todavía no se sienten bien.

| Orden | Incremento | Resultado que debe demostrarse | Dependencias |
| --- | --- | --- | --- |
| 0 | Instrumentar baseline de diversión | Escenarios reproducibles de conducción, combate y encuentro; telemetría de eventos y métricas simples. | Ninguna |
| 1 | Prototipo de conducción | Derrape progresivo, conservación de energía y contraste entre superficies/chasis. | Baseline |
| 2 | Near Miss Drift | Regla de proximidad, ventana temporal, recompensa limitada y feedback. | Conducción |
| 3 | Feedback de impactos | Matriz de eventos/severidad y respuestas coordinadas usando los sistemas actuales. | Inventario de eventos |
| 4 | Interacciones sistémicas | Dos o tres cadenas robustas entre conducción, explosivos, electricidad y enemigos. | Conducción + eventos |
| 4b | Situaciones emergentes P6 | Prototipos acotados de emboscada y convoy; después cadenas ambientales y un fenómeno meteorológico determinista. | Interacciones + navegación/AI existentes |
| 5 | Composición táctica | Encuentros compuestos con roles existentes; prototipo de soporte/cazador solo si cubre un hueco real. | Roles y telegráficos |
| 6 | Mejoras de build | Un pequeño conjunto de módulos sinérgicos y prototipos de builds contrastadas. | Interacciones probadas |

No se recomienda desarrollar los seis incrementos en una sola PR. Cada uno debe ser una unidad pequeña, reversible, con pruebas y comparación jugable antes de pasar al siguiente.

## 5. Evaluación de diversión: cómo evitar decisiones basadas solo en intuición

Las pruebas automatizadas demuestran contratos técnicos; no demuestran por sí solas que el juego sea divertido. Cada prototipo debe combinar:

- **Pruebas deterministas:** mismas semillas e inputs producen el mismo estado, eventos, puntuación y resultado.
- **Pruebas de accesibilidad:** reduced motion y mute no alteran gameplay; el feedback funcional sigue siendo legible.
- **Pruebas de rendimiento:** coste de simulación, número de entidades, cadenas máximas y asignaciones en hot paths.
- **Playtests comparativos:** misma arena, semilla, chasis y arma antes/después; comparar control percibido, claridad, variedad de decisiones y ganas de repetir.
- **Vídeo/replay de referencia:** conservar escenarios cortos que permitan comparar sensación y legibilidad entre iteraciones.

Métricas auxiliares posibles (no objetivos de optimización aislados):

- Tiempo hasta el primer derrape satisfactorio.
- Porcentaje de derrapes controlados frente a derrapes accidentales.
- Número de near-misses válidos y proporción de falsos positivos.
- Variedad de soluciones utilizadas por encuentro.
- Frecuencia de activación de cadenas ambientales y número medio de eslabones.
- Diversidad de módulos/builds elegidos y rendimiento relativo.
- Daño recibido por telegráfico no leído frente a daño inevitable.

No convertir métricas de actividad en objetivos que incentiven spam, riesgo artificial o complejidad innecesaria.

## 6. Guardrails técnicos

- Mantener `FractureSimulation` como autoridad del estado de gameplay y respetar los límites ya documentados.
- No introducir aleatoriedad no determinista: usar los flujos RNG separados y preservar el replay.
- No permitir que VFX, audio, reduced motion o calidad gráfica alteren el resultado de simulación.
- Mantener el loop de simulación independiente del renderer.
- Reutilizar eventos, hit-stop, audio y VFX existentes; no crear un segundo orquestador temporal.
- Preservar el fixed-step, la estabilidad de colisiones y los pools en hot paths.
- Mantener la legibilidad de telegráficos, proyectiles y HUD; respetar accesibilidad.
- Añadir pruebas de regresión para cada interacción y para sus límites.
- No migrar a ECS ni añadir networking/rollback como parte de esta iniciativa sin una necesidad demostrada.

## 7. Fuera de alcance de esta propuesta

- Aumentar el número de enemigos, armas o biomas como objetivo independiente.
- Rehacer el motor de física o introducir simulación vehicular realista sin evidencia de necesidad.
- Añadir multijugador, rollback o snapshots intermedios.
- Cambiar el modelo de ownership del estado o migrar toda la simulación a ECS.
- Reemplazar el pipeline de VFX/audio/juice existente.
- Declarar terminada una mecánica por tener tipos, campos o efectos visuales: requiere comportamiento probado y validación jugable.

## 8. Estado y siguientes decisiones

Esta hoja captura los pilares 1–6 con el nivel de detalle disponible. P6 está parcialmente especificado: la propuesta se interrumpió durante el punto 5 (rivalidades entre facciones), y los puntos 6–10 y los pilares 7–8 siguen pendientes de recibir. No se han inventado sus contenidos.

Antes de implementar una mecánica nueva, realizar una revisión breve del código actual para responder:

1. ¿Qué comportamiento equivalente existe ya?
2. ¿Qué parte es estado autoritativo y qué parte es presentación?
3. ¿Qué eventos y sistemas existentes se pueden reutilizar?
4. ¿Qué nueva decisión jugable introduce?
5. ¿Cómo se demuestra que es más legible, divertida y no rompe determinismo/performance?

**Criterio de aceptación de esta hoja:** backlog de diseño trazable y priorizado; no implica que ninguna mecánica nueva se haya implementado ni que se haya validado mediante playtest.
