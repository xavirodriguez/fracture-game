# FRACTURE — Diseño de Producto y Juego (GDD)

- **Identificador:** `SPEC-PROD-001`
- **Versión:** `1.0.0`
- **Estado:** Borrador aprobado para Fase 0
- **Paquetes reales integrados:** `@arcadekernel/core@0.1.0`, `@arcadekernel/gameplay-kit@0.1.0`, `@arcadekernel/renderer-canvas@0.1.0`, `@arcadekernel/arcade-sound-kit@0.1.0`

## 1. Objetivo

Definir la visión de producto, el bucle jugable, los pilares de diseño, la dirección artística de **yermo industrial solarizado** y los requisitos funcionales (`FR-*`) y de diseño (`GDR-*`) de **FRACTURE** antes de iniciar la implementación.

## 2. Problema que resuelve

Evitar que el desarrollo técnico alrededor de `@arcadekernel/*` produzca una demo de motor carente de diversión, y garantizar que cada necesidad jugable (derrape táctico, torreta twin-stick, lectura de telegrafiados, rejugabilidad por semilla) se traduzca en contratos claros que guíen tanto al juego como a la evolución del motor.

## 3. Concepto y premisa

- **Género:** Acción roguelite cenital 2D de conducción, derrape y combate twin-stick.
- **Premisa:** El juego transcurre en un valle industrial aislado por un protocolo de cuarentena conocido como **La Fractura**. Décadas atrás se declaró una evacuación; en realidad, el complejo activó una cuarentena interna para detener una reacción industrial en cadena. Los asentamientos sobreviven conectados por rutas industriales hostiles. Vela, antigua escolta de convoyes reconvertida en recuperadora, regresa al Salar tras captar la voz de Ilan, el único superviviente confirmado de su antigua escuadra. Hace un año, Vela cerró deliberadamente una compuerta dejando a Ilan dentro para proteger la Cuenca Baja y después ocultó su responsabilidad. El núcleo sigue descargando energía por una línea que Ilan interrumpe manualmente. Durante la campaña, Vela debe reunir acceso, apoyo y capacidad de evacuación para alcanzar la compuerta y decidir entre abrirla para rescatar a Ilan, permitiendo que una nueva descarga llegue a la Cuenca, o destruir la línea de forma irreversible con la llave de K-9, condenándolo para proteger a quienes siguen allí. El canon y la progresión de los seis capítulos se detallan en [la biblia narrativa](../../docs/NARRATIVE_BIBLES.md).
- **Perspectiva y controles:** Cámara cenital 2D con seguimiento predictivo hacia la dirección de movimiento/apuntado. El chasis se conduce con aceleración, dirección, derrape y turbo; la torreta apunta y dispara de forma independiente (ratón/teclado o doble stick táctil/gamepad).

## 4. Bucle principal (8 etapas)

1. **Seleccionar vehículo y carga inicial** (chasis + arma primaria + módulo base).
2. **Preparar expedición** (semilla opcional, mutadores activos y modo: Solitario, Carrera Fantasma o Cooperativo planificado en Fase 7).
3. **Atravesar territorios hostiles** (sectores fragmentados con zonas de agarre variado, escombros, puentes y atajos).
4. **Combatir enemigos y estructuras defensivas** (drones, torretas, embestidores y baterías de zona).
5. **Descubrir rutas y eventos** (encrucijadas de riesgo/recompensa: ruta rápida con alta amenaza frente a rodeo industrial con recursos).
6. **Obtener recursos y mejoras** (chatarra, núcleos, barriles reactivos y módulos combinables entre sectores).
7. **Enfrentarse a jefes por fases** (patrones telegráficos, puntos débiles y cambios de arena).
8. **Regresar, guardar replay determinista, desbloquear capacidades y preparar la siguiente expedición.**

## 5. Pilares de diseño y reglas jugables (`GDR-*`)

- **`GDR-001` — Diversión en los primeros 30 segundos:** En los primeros 30 s tras pulsar `"Iniciar expedición"`, el jugador debe experimentar aceleración con respuesta inmediata, al menos un derrape controlado con estela y polvo, y un enfrentamiento legible contra enemigos básicos con impacto audiovisual claro.
- **`GDR-002` — Conducción con peso y derrape expresivo:** El chasis debe diferenciar claramente tracción normal, sobreviraje controlado al derrapar (conservando energía angular para salir en turbo) y retroceso más lento que la marcha adelante.
- **`GDR-003` — Twin-stick real e independiente:** El ángulo de la torreta no debe depender del rumbo del chasis; disparar en plena curva o marcha atrás debe resultar preciso y predecible.
- **`GDR-004` — Diferenciación clara de vehículos y armas:**
  - *Vehículos (3 arquetipos iniciales):*
    1. **Interceptor K-4:** ligero, alta velocidad punta y derrape ágil, blindaje bajo.
    2. **Asedio B-9:** pesado, gran integridad y embestida, giro contenido, capacidad de doble módulo defensivo.
    3. **Arponero V-2:** equilibrado, recarga de turbo rápida al derrapar prolongadamente y bonificación de daño lateral.
  - *Armas (3 iniciales para Fase 3):*
    1. **Cañón rotativo de chatarra:** cadencia alta, dispersión moderada, ideal para enjambres de drones.
    2. **Lanza de arco (rail):** perforante, cadencia baja, telegrafiado de carga breve, rompe armadura de torretas y jefes.
    3. **Mortero de fragmentación:** proyectil de área que activa detonaciones en cadena y controla zonas.
- **`GDR-005` — Riesgo y recompensa en rutas:** Cada sector debe ofrecer al menos dos opciones de ruta con contraste explícito (ej. atajo minado con núcleo garantizado frente a viaducto de mantenimiento con menor daño potencial y chatarra).
- **`GDR-006` — Enemigos que obligan a variar estrategia:**
  - **Dron enjambre:** flanquea en grupo y castiga quedarse quieto.
  - **Torreta de pivote:** telegrafía un haz ámbar antes de disparar ráfaga; vulnerable tras giro o cobertura.
  - **Embestidor hidráulico:** carga en línea recta con aviso en el suelo; premiado esquivar con derrape para exponer su flanco.
  - **Artillero de escoria:** niega área con proyectiles lentos para forzar cambios de trazada.
- **`GDR-007` — Jefes memorables por fases:** Al menos 2–3 fases distintas con ataques telegráficos claros, puntos débiles visibles y cambios de estado del terreno (ej. **Núcleo Dragador Mk-III**: fase 1 de barrido láser y drones, fase 2 de bombardeo perimetral y placas destructibles, fase 3 de sobrecarga con núcleos expuestos).
- **`GDR-008` — Sin estado crítico codificado solo por color:** Toda señal de daño, peligro ambiental, recarga o fase de jefe combina color, forma/animación, texto corto o cifra.

## 6. Dirección visual y presentación — Yermo industrial solarizado

Disciplina cromática **60-30-10** pensada para legibilidad inmediata a alta velocidad:

- **60% lienzo dominante (arena/suelo):** Ocre y polvo industrial desaturado con variaciones sutiles de hormigón fracturado y grietas, de luminancia media-baja para evitar deslumbramiento y hacer destacar proyectiles y sombras.
- **30% superficies estructurales:** Óxido tostado, chapa remachada, muros brutalistas, restos de maquinaria y paneles de HUD en pizarra oscura neutra con divisores finos de `1px` sin tarjetas anidadas.
- **10% acentos de acción:** Cian máquina de alto contraste para energía de IA, turbo, escudo y proyectiles aliados; ámbar industrial para peligros ambientales, chispas de derrape y ataques enemigos telegráficos.
- **Tipografía (2+1):** Display industrial condensada (`Archivo` / `Barlow Condensed`) para títulos y números de impacto; sans legible (`Plus Jakarta Sans` / `Manrope`) para menús y descripciones; `IBM Plex Mono` con `tabular-nums` para HUD, semillas, tiempos de replay y tablas de resultados.
- **Estados de interfaz:** `Menú inicial` → `Garaje / Preparación` → `Expedición` → `Encrucijada / Módulo` → `Jefe` → `Resumen / Reintento` (con pausa limpia y etiquetas en lenguaje natural: `"Iniciar expedición"`, `"Pausar"`, `"Reintentar"`, `"Guardar replay"`).

## 7. Requisitos funcionales (`FR-*`)

| ID | Requisito | Fase | Criterio de aceptación resumido |
| :--- | :--- | :--- | :--- |
| `FR-001` | Arranque, pausa y reinicio limpio del ciclo de juego sin recargar la página ni dejar timers huérfanos. | Fase 1 | `TEST-001` |
| `FR-002` | Conducción cenital con aceleración, freno/reversa diferenciada, dirección dependiente de velocidad, derrape y turbo. | Fase 2 | `TEST-002` |
| `FR-003` | Cámara 2D reactiva con adelanto por velocidad/apuntado, límites de arena y sacudida amortiguada. | Fase 2 | `TEST-003` |
| `FR-004` | Colisiones físicas consistentes contra muros, obstáculos y límites con respuesta de rebote/fricción legible. | Fase 2 | `TEST-004` |
| `FR-005` | Apuntado y disparo twin-stick independiente con soporte para 3 armas diferenciadas y cooldowns visibles. | Fase 3 | `TEST-005` |
| `FR-006` | Enemigos básicos diferenciados con IA de persecución/evasión/telegrafiado y salud/daño por facciones. | Fase 3 | `TEST-006` |
| `FR-007` | Respuesta audiovisual coordinada: hit-stop, partículas, estelas de derrape, explosiones en cadena y audio procedural de motor/derrape/combate. | Fase 3 | `TEST-007` |
| `FR-008` | Generación determinista de sectores por semilla con rutas bifurcadas, obstáculos, barriles reactivos y eventos. | Fase 4 | `TEST-008` |
| `FR-009` | Grabación y reproducción de replays deterministas (`InputFrame` + `SnapshotHash`) con detección de divergencias y avatar fantasma no físico. | Fase 5 | `TEST-009` |
| `FR-010` | Garaje con selección de 3 chasis, módulos combinables/mutadores y persistencia local de desbloqueos y mejores marcas. | Fase 5 | `TEST-010` |
| `FR-011` | Combate contra jefe por fases con máquina de estados, ataques telegráficos y puntos débiles destruibles. | Fase 4–5 | `TEST-011` |
| `FR-012` | Paridad visual y de input táctil twin-stick entre Web Canvas y React Native Skia. | Fase 6 | `TEST-012` |
| `FR-013` | Modo cooperativo de 2–4 jugadores con servidor autoritativo Colyseus, predicción local e interpolación remota. | Fase 7 | `TEST-013` |

## 8. Requisitos no funcionales (`NFR-*`)

- **`NFR-001` — Rendimiento:** Simulación fija a 60 Hz (`deltaTime` acotado) y render estable a 60 FPS en desktop; evitar asignaciones por frame en hot paths (uso de pools).
- **`NFR-002` — Determinismo estricto:** Prohibido `Math.random()`, `Date.now()` o iteraciones no deterministas dentro de la simulación pura; toda aleatoriedad usa `RandomService`.
- **`NFR-003` — Accesibilidad y legibilidad:** Contraste WCAG AA en HUD y menús, reducción de movimiento/baja estimulación respetada en VFX (`low-stimulation` / `prefers-reduced-motion`) y estados no dependientes solo del color.
- **`NFR-004` — Seguridad de tipos y guardrails:** TypeScript estricto, cero `any` nuevos, cero casts inseguros y cumplimiento del ratchet de literales de color del monorepo.
- **`NFR-005` — Portabilidad multiplataforma:** La simulación no importa DOM, React, Canvas ni Skia; el mismo núcleo ejecuta en web, Node (tests/servidor) y Expo/RN.

## 9. Contratos y dependencias

Ver [`../architecture/engine-capabilities.md`](../architecture/engine-capabilities.md) y [`../integration/package-usage-matrix.md`](../integration/package-usage-matrix.md).

## 10. Casos límite

- Pérdida de foco del navegador/app durante un turbo o derrape prolongado (limpiar inputs retenidos y activar pausa automática).
- Disparo simultáneo a la muerte del jefe o detonación en cadena múltiple en el mismo tick (orden determinista y sin doble recompensa).
- Colisión de alta velocidad contra esquinas o costuras entre segmentos generados (resolución SAT / límites sin *tunneling*).
- Semilla inválida o replay de una versión de esquema anterior (rechazo controlado con mensaje claro, sin corrupción de guardado).
- Cambio de tamaño de viewport o rotación en móvil durante una expedición.

## 11. Riesgos de producto

- **Exceso de alcance técnico:** Priorizar siempre que la Fase 2 (conducción sola) sea divertida antes de avanzar a combate o red.
- **Saturación visual:** El polvo solarizado y los efectos cian/ámbar pueden ocultar proyectiles enemigos si se abusa de partículas aditivas.
- **Deriva hacia "demo de motor":** Evaluar cada incremento con pruebas de diversión y legibilidad, no por cantidad de paquetes importados.

## 12. Definición de terminado (DoD) de producto

Un incremento de producto solo está terminado cuando: (1) cumple sus `FR-*` y `GDR-*` asociados, (2) supera los escenarios `TEST-*` y gates de [`../testing/engine-integration-gates.md`](../testing/engine-integration-gates.md), (3) mantiene intactos los 30 s iniciales de diversión, y (4) actualiza la matriz de trazabilidad.
