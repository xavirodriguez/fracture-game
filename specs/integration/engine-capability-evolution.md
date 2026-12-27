# Engine Capability Evolution — Proceso de Evolución de Tiny Aster

- **Identificador:** `SPEC-INT-002`
- **Versión:** `1.0.0`
- **Estado:** Activo desde Fase 0
- **Propósito:** Establecer el mecanismo formal mediante el cual las necesidades reales de **FRACTURE** se convierten en mejoras **genéricas, reutilizables, probadas y libres de regresiones** para **Tiny Aster** y el ecosistema **ArcadeGames**.

## 1. Regla fundamental

FRACTURE puede **justificar** una evolución de Tiny Aster, pero **no debe introducir en Tiny Aster abstracciones diseñadas exclusivamente para FRACTURE**.

Si una necesidad solo tiene sentido para FRACTURE (p. ej., la fórmula de recompensa de la chatarra o la fase 3 del jefe *Núcleo Dragador Mk-III*), permanece dentro del código del juego (`packages/games/src/fracture/` o `src/games/fracture/`).

## 2. Ciclo formal de 7 etapas

```text
1. Detectar necesidad jugable en FRACTURE
        │
        ▼
2. Auditar capacidad existente en Tiny Aster (código, exports, consumidores, tests)
        │
        ▼
3. Clasificar problema:
   [Falta funcionalidad | API insuficiente | Bug del motor | Específico del juego | Problema de renderer]
        │
        ├──► Si es "Específico del juego" → implementar en FRACTURE (sin tocar el motor)
        │
        ▼
4. Diseñar mejora reutilizable (spec mínima, contrato público, compatibilidad, plan de regresión)
        │
        ▼
5. Implementar en ArcadeGames (PR pequeña e independiente del juego + CI del ecosistema)
        │
        ▼
6. Consumir la API definitiva desde FRACTURE (retirar cualquier solución temporal)
        │
        ▼
7. Actualizar documentación (engine-capabilities, consumer-regression-matrix, ADR, traceability)
```

## 3. Reglas de ejecución de PRs de motor

- Una PR de evolución del motor debe ser **pequeña, independiente y autocontenida**.
- No mezclar cambios de contrato público de `@tiny-aster/core` o `@tiny-aster/gameplay-kit` con features grandes de FRACTURE.
- Toda modificación debe incluir:
  - Test unitario/integración en el paquete modificado.
  - Verificación de consumidores afectados según [`consumer-regression-matrix.md`](consumer-regression-matrix.md).
  - Entrada actualizada en el ledger correspondiente de `docs/agents/` cuando aplique (p. ej. `vfx-evolution-ledger.md`, `game-feel-architecture-ledger.md`, `mp-02-input-pipeline-execution-plan.md`).
- Prohibido ocultar incompatibilidades con casts inseguros, `any` o fallbacks silenciosos.

## 4. Candidatos reales pre-identificados (`ECE-*`, `master@c3ed1467`)

Todos los candidatos siguientes proceden de **evidencia directa leída del código fuente**, no de especulación:

| ID | Necesidad de FRACTURE | Evidencia en `master@c3ed1467` | Clasificación | Paquete destino | Propuesta de mejora genérica (no exclusiva de FRACTURE) | Fase objetivo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`ECE-001`** | Registrar FRACTURE en `GameDefinitionRegistry` con tipado estricto. | `packages/core/src/runtime/GameDefinition.ts` define `GameId` como unión cerrada de 10 juegos sin `"fracture"`. | API insuficiente | `@tiny-aster/core` | Añadir `"fracture"` a `GameId` (o evaluar si `GameId` debe ser extensible vía *module augmentation* / constante de registro, manteniendo compatibilidad total). | Fase 1 | Detectado |
| **`ECE-002`** | Capturar y reproducir en replay/red conducción (throttle + steering) **y** puntería twin-stick (`aimX`, `aimY`) simultáneamente. | `packages/core/src/input/InputFrame.ts`: `CompactInputFrame.a` es una tupla estricta de solo 2 ejes (`a?: [number, number]`). | API insuficiente | `@tiny-aster/core` (+ `@tiny-aster/network`) | Extender de forma retrocompatible `CompactInputFrame` (y su serializador/validador) para soportar ejes analógicos adicionales opcionales (ej. vector de apuntado / secondary stick) preservando los replays existentes de 2 ejes. | Fase 1 (diseño) / Fase 5–7 (red) | Detectado |
| **`ECE-003`** | Conducción arcade táctil y satisfactoria: giro dependiente de velocidad, freno/arrastre longitudinal, reversa más lenta, turbo y estado observable de derrape para VFX/audio. | `packages/core/src/physics/vehicles/VehicleSteeringSystem.ts` rota a ritmo constante incluso a velocidad `0`, no amortigua `vLong`, limita avance y reversa simétricamente a `maxSpeed`, no tiene multiplicador de boost y no expone `slipAngle`/`isDrifting`. | API insuficiente | `@tiny-aster/core` | Auditar `RacingGame` primero; luego proponer opciones **retrocompatibles** en `VehicleSteeringOptions`/`VehicleSteeringComponent` (valores por defecto idénticos al comportamiento actual) y estado opcional de telemetría de derrape consumible por VFX y audio. | Fase 2 | Detectado |
| **`ECE-004`** | Estelas de derrape y estelas de proyectiles consistentes en Web Canvas y React Native Skia. | `packages/renderer-canvas/src/CanvasTrailDrawer.ts` exporta `drawTrailRibbon`; `packages/renderer-skia/src/index.ts` solo exporta `SkiaRenderer`, `SkiaShapeDrawers` y `SkiaSpriteDrawer`. | Problema de renderer / Falta funcionalidad | `@tiny-aster/renderer-skia` | Implementar `SkiaTrailDrawer` compatible con `TrailComponent` y las mismas opciones geométricas/discontinuidad que `CanvasTrailDrawer`, con pruebas de paridad visual. | Fase 6 | Detectado |
| **`ECE-005`** | Identidad visual de yermo industrial solarizado (óxido, ocre, cian máquina) en VFX/Juice sin forzar el perfil neón ni sumi-e. | `packages/gameplay-kit/src/juice/JuiceSpawner.ts` declara `export type VFXVisualProfileId = "arcade-neon" \| "sumi-e";`. | API insuficiente | `@tiny-aster/gameplay-kit` | Sustituir o ampliar la unión cerrada por un registro extensible de perfiles visuales basado en datos (`VisualTheme` / tokens) que preserve `"arcade-neon"` y `"sumi-e"` como perfiles integrados. | Fase 3 | Detectado |
| **`ECE-006`** | Guardar desbloqueos de garaje, mejores tiempos/replays fantasma y resultados entre sesiones en web y móvil. | No existe un paquete `@tiny-aster/persistence` bajo `packages/`; solo existen `WorldSnapshot`/`SnapshotSerializer` en `core` y `DailyLeaderboardStore` en `server/`. | Falta funcionalidad | Por decidir (adaptador host vs paquete/módulo ligero en `core`) | Evaluar primero si un contrato pequeño `StorageAdapter` (get/set/remove/list con esquema versionado Zod y `SnapshotHash`) en el host o en `@tiny-aster/core` resuelve el caso de forma general para todos los juegos con meta-progresión o replays locales. | Fase 5 | En análisis |

## 5. Plantilla para nuevos candidatos `ECE-*`

Cada nueva brecha descubierta debe registrarse con:

1. **ID y fecha** (`ECE-XXX`).
2. **Necesidad concreta de FRACTURE** (enlazada a `FR-*` o `GDR-*`).
3. **Evidencia exacta en el repositorio** (ruta, símbolo y comportamiento actual).
4. **Clasificación** (falta funcionalidad / API insuficiente / bug / específico de juego / renderer).
5. **Impacto en consumidores** (enlace a `consumer-regression-matrix.md`).
6. **Contrato propuesto y plan de compatibilidad hacia atrás**.
7. **Pruebas unitarias y de regresión requeridas**.
8. **PR independiente asociada y estado final**.
