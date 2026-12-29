# Sistema visual de FRACTURE

Fuente única de verdad de tokens en TypeScript: `FRACTURE_UI_TOKENS` en `src/fracture/palette.ts` (reexportado por `src/fracture/headless.ts` para `apps/mobile/src/theme.ts`). Los colores tácticos de combate en arena (`FRACTURE_PALETTE`) permanecen separados para no afectar la legibilidad ni la física visual.

## Paleta unificada

| Token | Hex | Uso |
| --- | --- | --- |
| `bg` | `#0B0C0F` | Fondo raíz, cabecera superior y texto sobre acentos |
| `surface` | `#17191F` | Paneles y overlays principales |
| `surfaceElevated` | `#22252D` | Estados seleccionados, activos y pistas de barra |
| `border` | `#2E323C` | Líneas divisorias sutiles |
| `borderStrong` | `#454A58` | Énfasis estructural y marcos de minimapa |
| `text` | `#F4F3EF` | Texto y cifras principales |
| `textSecondary` | `#9296A1` | Texto secundario, etiquetas y estados deshabilitados (WCAG AA sobre las 3 superficies) |
| `accent` | `#FF633D` | Acciones principales y estados críticos de interacción (**texto siempre oscuro `#0B0C0F`**) |
| `success` | `#3DDC97` | Victoria, replays verificados, contratos integrados e hitos completados |
| `error` | `#FF4D6D` | Integridad crítica, divergencias de replay, contratos bloqueados y errores |
| `warning` | `#E8C15D` | Chatarra, multiplicador, riesgo y fases iniciales de jefe |

## Tipografía

- **Títulos y wordmark**: `Space Grotesk` (`500`, `600`, `700`)
- **Interfaz y lectura**: `Inter` (`400`, `500`, `600`)
- **Cifras y códigos**: `Space Mono` (`400`, `700`, `font-variant-numeric: tabular-nums`)

## Principios de dirección visual

- **Fractura con moderación**: el corte diagonal (`clip-fracture-sm`, `clip-fracture-md` y el trazo inclinado en el wordmark) se reserva para el menú de título, pausa, elección de ruta, fin de partida y acciones principales.
- **El área de juego manda**: franjas de HUD translúcidas (`rgba(11, 12, 15, 0.82)`), sin tarjetas innecesarias ni ruido visual.
- **Sin antipatrones**: sin etiquetas en mayúsculas sobre títulos, sin numeración artificial (`01/02`), sin muros de tarjetas idénticas y sin glitch permanente.
- **Movimiento respetuoso**: todas las transiciones (`<= 260 ms`, solo `transform` y `opacity`) están condicionadas a `@media (prefers-reduced-motion: no-preference)` y al ajuste `data-reduced-motion="false"`.

## Accesibilidad

- Contraste mínimo WCAG AA (`>= 4.5:1`) en etiquetas, texto secundario y botones sobre acento (`#0B0C0F` sobre `#FF633D` ≈ `6.7:1`).
- Foco visible unificado mediante `.fracture-focus:focus-visible`.
- Overlays con `role="dialog"`, `aria-modal="true"` y `aria-labelledby`.
- Avisos de bioma y eventos con `role="status"` y `aria-live="polite"`.
- Filas seleccionables en `ContractsView` navegables con `Tab`, `Enter` y `Espacio`.

## Propuestas futuras (fuera de alcance en esta entrega)

No implementadas por respetar el alcance de no añadir funciones nuevas:

1. **Soporte nativo de Gamepad API** con indicadores de botones dinámicos.
2. **Atajos visibles dentro del modal de pausa** y control de volumen continuo.
3. **Verificación automática de tipos e instalación de fuentes** (`Space Grotesk`, `Inter`, `Space Mono`) dentro de `apps/mobile` vía `expo-font`.
