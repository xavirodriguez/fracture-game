# FRACTURE — Evolución de la diversión en la conducción

- **Identificador:** `SPEC-PROD-DRIVING-002`
- **Versión:** `1.0.0`
- **Estado:** Propuesta de diseño; pendiente de prototipado y validación con jugadores.
- **Fecha:** 2026-12-30
- **Alcance:** Experiencia de conducción arcade cenital de FRACTURE; no autoriza por sí misma cambios en el motor `@arcadekernel/*`.

## 1. Objetivo

Definir diez líneas concretas para aumentar la diversión, expresividad y profundidad de la conducción de FRACTURE. El objetivo no es convertir el juego en un simulador, sino conseguir una conducción **fácil de entender, satisfactoria desde los primeros segundos y con un techo de habilidad elevado**.

La hipótesis de producto recomendada es un modelo híbrido:

- **Accesibilidad arcade:** aceleración y respuesta inmediatas; maniobras legibles y recuperación razonable de errores.
- **Profundidad técnica:** la dirección, la inercia lateral, el ángulo de derrape, la contra-dirección, la adherencia y el momento de salida permiten mejorar mediante práctica.
- **Integración con el combate:** conducir bien crea oportunidades tácticas y recompensas, sin convertir el turbo o el derrape en requisitos obligatorios.

Esta es una dirección recomendada, no una decisión irreversible. Debe validarse mediante prototipos comparables y sesiones de juego.

## 2. Contexto y principios de diseño

El GDD ya define FRACTURE como un roguelite cenital de conducción, derrape y combate twin-stick. En particular:

- `GDR-001`: diversión perceptible durante los primeros 30 segundos.
- `GDR-002`: peso, sobreviraje controlado y salida del derrape con energía.
- `GDR-003`: apuntado twin-stick independiente del rumbo.
- `GDR-004`: identidad diferenciada de los tres chasis.
- `FR-002`: aceleración, freno/reversa, dirección dependiente de velocidad, derrape y turbo.
- `FR-003`: cámara reactiva.
- `FR-004`: colisiones legibles contra muros, obstáculos y límites.
- `FR-007`: respuesta audiovisual de derrape, impactos y motor.

Por tanto, esta propuesta amplía y concreta contratos existentes; no pretende presentar esos pilares como funcionalidades nuevas.

### Principios no negociables

1. **La simulación conserva la autoridad:** maniobras, detección de proximidad, superficies y recompensas de conducción se calculan en ticks fijos y con estado determinista.
2. **La presentación no altera gameplay:** cámara, partículas, audio, marcas de neumáticos y vibración son respuestas a eventos/estado autoritativo.
3. **No reescribir antes de medir:** caracterizar el manejo actual y capturar escenarios reproducibles antes de ajustar fuerzas o parámetros.
4. **No simular neumáticos completos:** priorizar un modelo arcade simplificado, parametrizable y comprensible.
5. **No penalizar la experimentación:** los errores deben ser legibles y recuperables; evitar pérdidas prolongadas de control por impactos menores.
6. **No crear APIs de motor por anticipado:** implementar primero necesidades específicas de FRACTURE. Extraer capacidades a ArcadeGames solo ante un consumidor adicional demostrado.
7. **Conservar twin-stick:** los cambios de conducción no deben acoplar la orientación de la torreta al rumbo del chasis.

## 3. Lectura del estado actual y límites de la evidencia

La implementación relevante se concentra en:

- `src/fracture/simulation.ts`: simulación autoritativa y actualización del vehículo en `FractureSimulation.updatePlayer()`; manejo de aceleración, frenada/reversa, dirección, velocidad longitudinal/lateral, velocidad angular, agarre, derrape, turbo, embestidas y proximidad/contacto.
- `src/fracture/types.ts`: contratos y estado tipado de jugador/vehículo.
- `src/fracture/inputFusion.ts`, `src/components/TouchControls.tsx` y `src/App.tsx`: combinación y captura de controles.
- `src/fracture/cameraMath.ts` y `src/fracture/loopCoordinator.ts`: conversión de coordenadas, cámara/input y ciclo de simulación.
- `src/fracture/playerRenderer.ts`, `src/fracture/renderer.ts` y `src/fracture/audio.ts`: presentación visual, cámara/render y audio.
- `tests/audit-suite.ts`: suite de auditoría existente.

La implementación ya dispone de velocidad longitudinal y lateral, velocidad angular, perfiles de agarre normal/derrape, derrape activado por input, generación de turbo asociada al derrape, embestidas, estelas visuales, anticipación de cámara y variación de audio del motor. Por ello, las propuestas se plantean como **evoluciones de sistemas existentes**, no como una sustitución completa.

Hay dos matices que deben conservarse al implementar:

- El comportamiento actual del derrape combina una activación explícita y umbrales de velocidad/ángulo. La propuesta busca que la calidad de la maniobra dependa más del control del jugador, no eliminar el control explícito sin pruebas.
- Existe lógica denominada `driftGraze`, pero no debe confundirse automáticamente con un Near Miss geométrico: una bonificación asociada al contacto durante el derrape no demuestra que exista detección de proximidad sin colisión. La nueva mecánica debe especificar y probar esa diferencia.

El GDD menciona zonas de agarre variado, pero eso no demuestra que todos los biomas o superficies tengan hoy perfiles físicos independientes. Debe verificarse en el código antes de declarar cobertura.

## 4. Las diez líneas de evolución

### 4.1. Drifting avanzado — prioridad P0

**Problema de diseño:** activar el derrape no debería equivaler a obtener una ventaja automática. El jugador debe poder mejorar la maniobra mediante su entrada, mantenimiento, corrección y salida.

**Propuesta:** modelar cuatro etapas conceptuales:

1. **Initiation:** iniciar el sobreviraje con dirección, aceleración/frenada y/o el control de derrape existente.
2. **Sustain:** mantener un ángulo útil sin perder innecesariamente velocidad ni control.
3. **Countersteer:** corregir el ángulo y controlar el desplazamiento lateral.
4. **Exit:** recuperar adherencia de forma estable y convertir una ejecución limpia en una bonificación limitada.

La calidad de derrape debe ser una señal continua o por bandas (deficiente, estable, excelente), calculada con variables físicas observables: ángulo de deslizamiento, velocidad, estabilidad, duración útil y correcciones. Evitar recompensar simplemente mantener pulsado el botón.

**Recompensas candidatas:** generación moderada de turbo, puntuación de estilo, ventana de combo y, solo para una salida de calidad, un impulso pequeño y acotado.

**Criterios de aceptación:**
- El jugador puede influir en el ángulo y la duración del derrape.
- La contra-dirección reduce o estabiliza el ángulo de forma predecible.
- Existe recuperación de adherencia sin saltos de velocidad o rotación.
- No se puede generar turbo infinito mediante oscilaciones o derrapes estacionarios.
- Los perfiles y umbrales se calibran por chasis.
- Los resultados son reproducibles con la misma semilla e inputs.

**Riesgos:** complejidad excesiva, pérdida de accesibilidad y oscilaciones de control. Mitigar con parámetros simples, visualización de telemetría y pruebas A/B frente al manejo actual.

### 4.2. Física arcade con más personalidad — prioridad P0

**Problema de diseño:** los cambios de dirección, frenada, aceleración e inercia deben producir decisiones distintas y legibles.

**Propuesta:**
- Curva de dirección no lineal en función de velocidad y perfil del chasis.
- Respuesta diferenciada al acelerar, frenar y girar simultáneamente.
- Transferencia de inercia lateral simplificada.
- Contra-dirección efectiva durante el sobreviraje.
- Distinción clara entre freno normal, frenada fuerte y freno de mano/derrape, si el esquema de input lo permite.
- Recuperación progresiva de adherencia tras soltar el derrape.

No introducir suspensión, simulación por rueda ni modelo de neumáticos completo salvo evidencia de que una limitación concreta no puede resolverse con el modelo arcade.

**Criterios de aceptación:**
- La dirección en reposo y a distintas velocidades es intencional y estable.
- Frenar, acelerar y contra-dirigir generan respuestas diferenciables.
- El vehículo no queda oscilando ni pierde energía de forma inexplicable.
- A igual input, la evolución es determinista.
- Los cambios no degradan el apuntado twin-stick independiente.

### 4.3. Superficies con perfiles físicos — prioridad P0

**Problema de diseño:** los biomas no deberían diferenciarse únicamente por arte, color o atmósfera; el terreno puede cambiar la forma de conducir.

**Propuesta:** definir perfiles de superficie propios de FRACTURE, por ejemplo:

| Superficie | Comportamiento buscado |
| --- | --- |
| Asfalto industrial | Respuesta precisa y adherencia alta. |
| Arena | Resistencia al avance y pérdida gradual de velocidad. |
| Aceite | Adherencia lateral baja y derrape prolongado. |
| Escoria | Agarre irregular o zonas de tracción variable. |
| Salmuera | Deslizamiento diferenciado y lectura visual clara. |
| Chatarra suelta | Resistencia, vibración visual/audio y desviación moderada. |

Los perfiles deben combinar pocos parámetros con significado claro (agarre longitudinal/lateral, resistencia, modificador de derrape y, si hace falta, irregularidad determinista). Evitar ruido aleatorio por frame.

**Criterios de aceptación:**
- Cada superficie se distingue por comportamiento medible y feedback, no solo por apariencia.
- Las transiciones entre superficies no producen impulsos ni discontinuidades.
- La consulta de superficie es determinista y eficiente.
- Las superficies no hacen imposible el control ni invalidan el diseño de rutas.
- Se prueban mezclas y límites de superficie.

**Límite de arquitectura:** comenzar en FRACTURE. Proponer una API de terreno en ArcadeGames solo si otro juego necesita la misma abstracción y existe un contrato reutilizable claro.

### 4.4. Near Miss y conducción al límite — prioridad P0

**Problema de diseño:** el jugador debería obtener reconocimiento por esquivar peligros por poco, no solo por sobrevivir o chocar mientras derrapa.

**Propuesta:** detectar proximidad sin contacto entre el vehículo y amenazas relevantes:
- Proyectiles enemigos.
- Enemigos móviles.
- Obstáculos del entorno.
- Ataques de embestida y zonas peligrosas.

La detección debe usar distancia mínima entre trayectorias durante el intervalo del tick (swept/segment distance cuando corresponda), con umbrales derivados del tamaño de colisión y la velocidad. No depender solo de la distancia entre posiciones finales.

**Recompensas candidatas:** puntuación, carga pequeña de turbo, extensión limitada de combo o evento de estilo. La recompensa debe tener cooldown/identidad por amenaza para evitar múltiples activaciones por el mismo objeto.

**Criterios de aceptación:**
- Un Near Miss no requiere colisión.
- Los proyectiles rápidos no atraviesan la ventana de detección por tunneling.
- Una misma amenaza no genera recompensas repetidas mientras permanece cerca.
- Se excluyen contactos reales, amenazas irrelevantes y estados de invulnerabilidad según reglas explícitas.
- Las bonificaciones no incentivan circular repetidamente junto a una amenaza inofensiva.
- Tests de borde para tangencia, cruce, velocidad alta, objetos estacionarios y tick consecutivo.

### 4.5. Maniobras especiales emergentes — prioridad P1

**Problema de diseño:** el repertorio de conducción puede ofrecer más expresión sin añadir una colección de botones dedicados.

**Maniobras candidatas:**
- **Handbrake Turn:** giro cerrado mediante frenada/derrape.
- **Power Slide:** derrape prolongado conservando velocidad.
- **J-Turn:** inversión rápida de orientación mediante transferencia de inercia.
- **Countersteer:** corrección controlada del sobreviraje.
- **Slalom:** cambios sucesivos de dirección entre obstáculos.
- **Drift Cancel:** recuperación deliberada del derrape.

Las maniobras deben emerger de los controles y la física existentes. Solo añadir un input nuevo si una prueba de usabilidad demuestra que la maniobra no puede expresarse de forma consistente con el esquema actual.

**Criterios de aceptación:**
- Las maniobras se reconocen por el resultado físico, no por animaciones que contradicen la simulación.
- No hay secuencias de input excesivamente estrictas.
- Cada maniobra tiene una utilidad contextual (evasión, reposicionamiento, salida de curva o estilo).
- Se mantienen accesibles con teclado, gamepad y controles táctiles.

### 4.6. Turbo basado en riesgo, dominio y flujo — prioridad P1

**Problema de diseño:** el turbo debe reforzar la conducción habilidosa, no ser una fuente ilimitada ni una obligación para moverse con fluidez.

**Propuesta:**
- Mantener el turbo normal como recurso controlado por el jugador.
- Añadir bonificación acotada por salida limpia de derrape.
- Añadir una bonificación de flujo por encadenar maniobras distintas (derrape, Near Miss, esquiva, slalom).
- Hacer que el uso del turbo exija cierta anticipación y control, sin convertirlo en una penalización difícil de entender.

**Criterios de aceptación:**
- Existe un límite claro de energía y de generación por tick/encuentro.
- Repetir una única maniobra no supera la eficiencia de una conducción variada.
- El turbo sigue siendo opcional y no es necesario para mantener una velocidad normal.
- Las bonificaciones se calculan en simulación determinista.
- El balance se valida por chasis y por duración de expedición.

### 4.7. Colisiones con masa, inercia y destrucción legible — prioridad P1

**Problema de diseño:** los impactos deben tener consecuencias físicas satisfactorias y diferenciadas, sin quitar al jugador el control durante demasiado tiempo.

**Propuesta:**
- Perfiles de respuesta por material: hormigón, metal, chatarra y objetos destructibles.
- Diferenciar impacto frontal y tangencial.
- Transferir impulso según masa/clase de vehículo y objeto.
- Añadir destrucción progresiva solo a obstáculos seleccionados.
- Permitir recuperar trayectoria mediante input después de un impacto.
- Coordinar respuesta visual/audio con el evento físico, sin duplicar la autoridad.

**Criterios de aceptación:**
- El impacto tangencial no se comporta como un choque frontal.
- La masa modifica el desplazamiento de forma consistente.
- No aparecen rebotes que generen energía o velocidad no acotadas.
- El jugador no queda atrapado en geometría ni bloqueado tras un roce menor.
- Destrucción, colisión y recompensas se resuelven una sola vez y en orden determinista.

### 4.8. Identidad de conducción por chasis — prioridad P1

**Problema de diseño:** las diferencias estadísticas solo importan si se perciben al conducir.

**Dirección propuesta:**

| Dimensión | Interceptor K-4 | Asedio B-9 | Arponero V-2 |
| --- | --- | --- | --- |
| Carácter | Ágil y nervioso, pero predecible | Pesado y estable | Equilibrado y fluido |
| Entrada en curva | Rápida | Progresiva | Intermedia |
| Derrape | Corto y reactivo | Amplio y con inercia | Largo y controlable |
| Recuperación | Rápida | Más lenta | Intermedia-rápida |
| Embestida | Débil | Muy potente | Intermedia |
| Identidad de turbo | Cambios rápidos de trayectoria | Impulso de masa/embestida | Buena conversión de derrape en turbo |

Son objetivos cualitativos, no valores numéricos aprobados. Deben contrastarse con las estadísticas y el código actuales antes de ajustar parámetros.

**Criterios de aceptación:**
- Cada chasis se identifica en pruebas ciegas por su manejo.
- Ningún chasis es objetivamente superior en todos los desafíos.
- Cada perfil mantiene una respuesta predecible y recuperable.
- La diferenciación no depende solo de velocidad máxima, salud o daño.

### 4.9. Cámara, audio y feedback de conducción — prioridad P1

**Problema de diseño:** el jugador debe percibir velocidad, adherencia, derrape, turbo y contacto con el entorno sin depender de un HUD saturado.

**Propuesta:**
- Cámara con zoom suave y límites según contexto; anticipación mayor a velocidad alta.
- Anticipación de salida de curva y ajuste sutil durante derrape, sin ocultar amenazas ni apuntado twin-stick.
- Audio de neumáticos dependiente del deslizamiento y de la superficie.
- Motor dependiente de velocidad/carga, no solo de velocidad absoluta.
- Señales de recuperación de tracción, contacto con material y turbo de salida.
- Polvo, chispas y marcas de neumáticos según superficie y maniobra.
- Vibración/háptica opcional en dispositivos compatibles.
- Respeto a `reducedMotion`, opciones de intensidad y accesibilidad auditiva/visual.

**Criterios de aceptación:**
- Los efectos reflejan el estado físico y no lo sustituyen.
- La presentación no modifica el hash autoritativo.
- La cámara no provoca mareo ni perjudica el twin-stick.
- Los cues de audio son distinguibles sin resultar repetitivos.
- Canvas y futuros renderizadores mantienen semántica equivalente.

### 4.10. Desafíos de dominio y conducción — prioridad P2

**Problema de diseño:** la conducción debe ofrecer objetivos propios, más allá de destruir enemigos.

**Modos candidatos:**
- **Time Trial:** completar un recorrido en el menor tiempo.
- **Drift Challenge:** conseguir puntuación por derrapes y salidas.
- **Slalom:** atravesar una secuencia de puertas/obstáculos.
- **Survival Drive:** sobrevivir a peligros progresivos.
- **Precision Driving:** completar maniobras sin colisionar.

**Replays:** aprovechar grabación/reproducción determinista y fantasmas existentes para comparar ejecuciones, competir contra el mejor tiempo propio y compartir semillas/desafíos. No asumir seek/rollback intermedio: esa capacidad sigue siendo trabajo futuro hasta que exista snapshot restaurable.

**Criterios de aceptación:**
- Cada desafío define reglas, puntuación y condición de finalización explícitas.
- El resultado es reproducible para una misma semilla y replay.
- El fantasma es presentación no física y no altera colisiones ni simulación.
- Los desafíos enseñan técnicas aplicables a las expediciones normales.

## 5. Priorización recomendada

| Orden | Línea | Prioridad | Motivo |
| --- | --- | --- | --- |
| 1 | Characterization tests y telemetría de manejo | P0 habilitador | Evita ajustar la física a ciegas. |
| 2 | Drifting avanzado | P0 | Centro expresivo de la conducción. |
| 3 | Física arcade con más personalidad | P0 | Hace que el control sea consistente y profundo. |
| 4 | Superficies físicas | P0 | Convierte los territorios en decisiones de conducción. |
| 5 | Near Miss | P0 | Une habilidad de conducción y combate. |
| 6 | Identidad por chasis | P1 | Multiplica la variedad de manejo. |
| 7 | Turbo de flujo | P1 | Conecta las maniobras en un ciclo de dominio. |
| 8 | Colisiones y destrucción | P1 | Aumenta interacción y espectáculo. |
| 9 | Cámara/audio/feedback | P1 | Hace legibles y satisfactorias las mejoras físicas. |
| 10 | Maniobras especiales | P1 | Amplía expresión una vez estable el manejo base. |
| 11 | Desafíos de conducción | P2 | Da objetivos y rejugabilidad al dominio. |

P0/P1/P2 expresa prioridad de producto, no severidad de bugs. El orden de implementación concreto debe respetar dependencias y resultados de prototipos.

## 6. Plan de entrega incremental

No implementar las diez líneas en un único PR. Propuesta de secuencia:

| Incremento | Alcance | Entregable y gate |
| --- | --- | --- |
| **DRIVE-00** | Caracterización del manejo actual | Escenarios reproducibles, métricas base y tests para aceleración, frenada, giro, reversa, derrape, turbo, recuperación, colisiones y chasis. |
| **DRIVE-01** | Handling & Steering V2 | Ajustes de respuesta longitudinal/lateral, dirección y contra-dirección; sin nuevas mecánicas de puntuación. |
| **DRIVE-02** | Drift Mastery | Etapas y calidad de derrape; balance y anti-farming del turbo. |
| **DRIVE-03** | Surface Physics | Perfiles de superficie deterministas y transiciones. |
| **DRIVE-04** | Near Miss & Driving Combos | Detección swept, identidad de amenaza, cooldown y recompensas acotadas. |
| **DRIVE-05** | Chassis Identity | Ajustes y pruebas comparativas de los tres chasis. |
| **DRIVE-06** | Collision Feel | Materiales, transferencia de impulso y destructibilidad selectiva. |
| **DRIVE-07** | Driving Feedback | Cámara, audio, polvo, estelas y accesibilidad. |
| **DRIVE-08** | Maneuvers & Challenges | Maniobras emergentes y prototipos de desafíos; dividir si el alcance lo exige. |

Cada incremento debe ser pequeño, reversible y revisable. No combinar una reescritura de física con el sistema de puntuación o una renovación audiovisual en el mismo PR.

## 7. Validación y métricas de diversión

La cantidad de mecánicas implementadas no es una métrica de diversión. Cada prototipo debe probarse con jugadores que no hayan recibido instrucciones detalladas.

### Preguntas de observación

- ¿El jugador derrapa voluntariamente aunque no sea obligatorio?
- ¿Puede explicar cómo mejorar una curva o recuperar el vehículo?
- ¿Utiliza contra-dirección y freno de manera intencional?
- ¿Prueba superficies, rutas y chasis diferentes?
- ¿Reconoce por qué ha recibido una recompensa?
- ¿Quiere repetir el desafío o iniciar otra expedición?

### Telemetría de prototipo

Registrar en sesiones de prueba, sin introducir dependencias de presentación en la simulación:

- Velocidad y aceleración longitudinal/lateral.
- Ángulo de deslizamiento y duración de derrape.
- Tiempo hasta recuperar adherencia.
- Correcciones de dirección y contra-dirección.
- Uso de freno, turbo y cambios de superficie.
- Colisiones por tipo, severidad y ángulo.
- Near Miss válidos y recompensas emitidas.
- Tiempo de control perdido y situaciones de bloqueo.
- Selección de chasis y resultados por desafío.

No optimizar exclusivamente por duración de derrape, número de Near Miss o tiempo de juego: esas métricas pueden fomentar farming y no necesariamente indican diversión.

### Protocolo de comparación

1. Capturar una línea base del manejo actual.
2. Probar una sola modificación principal cada vez.
3. Comparar con el baseline usando la misma semilla, recorrido y condiciones.
4. Realizar pruebas con teclado, gamepad y táctil.
5. Recoger observación cualitativa y telemetría.
6. Conservar, iterar o descartar la modificación según evidencia.

## 8. Suite de regresión mínima

Los tests nuevos deben cubrir, como mínimo:

- Determinismo tick a tick para misma semilla e inputs.
- Límites de velocidad, aceleración, rotación y energía de turbo.
- Recuperación estable de tracción tras derrape.
- Efectividad de contra-dirección.
- Ausencia de turbo infinito o farming por oscilación.
- Diferencias medibles entre chasis.
- Efectos deterministas de cada superficie y de sus transiciones.
- Near Miss sin colisión, con cruce de trayectorias rápidas y sin doble recompensa.
- Resolución de impactos frontales/tangenciales y prevención de bloqueo.
- Hash autoritativo idéntico con `reducedMotion`/audio activados o desactivados.
- Replays consistentes tras los cambios de simulación.
- Paridad de presentación Canvas/Skia cuando exista el host Skia.

Los tests deben integrarse en la suite real existente; no declarar un gate como PASS hasta ejecutarlo.

## 9. Límites de arquitectura y evolución de ArcadeGames

- `FractureSimulation` sigue siendo el propietario del estado autoritativo del vehículo y de las reglas específicas de conducción.
- `FractureLoopCoordinator` mantiene el avance fijo y la separación respecto al renderer.
- Los eventos de gameplay pueden alimentar presentación/audio, pero la presentación no escribe física.
- La entrada debe seguir siendo semántica y compatible con teclado, gamepad y táctil.
- No añadir `any`, casts inseguros, aleatoriedad no determinista ni lecturas de reloj de pared en la simulación.
- Evitar asignaciones nuevas en hot paths.
- No romper formato ni compatibilidad de replays existentes sin una migración versionada.
- Las necesidades de API del motor se registran en la matriz de evolución de capacidades, pero no se implementan como parte de esta especificación.

La extracción al motor se justifica únicamente cuando: (1) existe al menos otro consumidor real, (2) el contrato es independiente de FRACTURE, (3) se definen defaults retrocompatibles y (4) se añaden pruebas de regresión para consumidores existentes.

## 10. Fuera de alcance

Esta especificación no autoriza:

- Reescribir todo el subsistema de física.
- Convertir FRACTURE en simulador de conducción.
- Añadir suspensión/neumáticos por rueda sin evidencia de necesidad.
- Añadir nuevos chasis antes de validar los tres existentes.
- Introducir networking/cooperativo como dependencia de la conducción.
- Añadir HUD, partículas o cámara que oculten peligros o interfieran con twin-stick.
- Extraer automáticamente cada sistema a `@arcadekernel/*`.
- Declarar diversión validada sin sesiones con jugadores.

## 11. Referencias relacionadas

- [GDD — Diseño de Producto y Juego](game-design.md)
- [ADR-003 — Conducción y entrada twin-stick](../decisions/ADR-003-vehicle-steering-and-twin-stick-input.md)
- [Arquitectura de Juego](../architecture/game-architecture.md)
- [Criterios de Aceptación](../testing/acceptance-criteria.md)
- [Evolución de capacidades del motor](../integration/engine-capability-evolution.md)
- Código: `src/fracture/simulation.ts`, `src/fracture/types.ts`, `src/fracture/inputFusion.ts`, `src/fracture/playerRenderer.ts`, `src/fracture/audio.ts`, `tests/audit-suite.ts`.

## 12. Definición de terminado de esta especificación

Esta especificación queda lista para implementación cuando:
1. Los diez ámbitos, prioridades y límites están revisados.
2. DRIVE-00 establece una línea base con evidencia ejecutable.
3. Cada PR posterior tiene alcance único, criterios de aceptación y pruebas.
4. Los resultados de pruebas de juego se registran y se usan para ajustar o descartar propuestas.
5. Las necesidades de ArcadeGames se separan de los cambios específicos de FRACTURE.
