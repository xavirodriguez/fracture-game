# FRACTURE — Plan de Integración y Migración a `xavirodriguez/ArcadeGames`

- **Identificador:** `SPEC-MIG-001`
- **Versión:** `1.0.0`
- **Línea base:** `xavirodriguez/ArcadeGames` · `master@c3ed1467`
- **Estrategia principal:** **Monorepo-first desde la Fase 1** (rama o git worktree dentro de `ArcadeGames`, consumiendo `workspace:*`). La migración deja de ser un proyecto tardío y se convierte en integración incremental continua.

## 1. Estrategia recomendada frente a alternativa temporal

- **Opción A (Recomendada — Monorepo-first):** Crear una rama `feat/fracture-sdd` o `feat/fracture-core` en `xavirodriguez/ArcadeGames` a partir de `master`, copiando inicialmente la carpeta `specs/` (o `docs/games/fracture/specs/` según convención acordada). Todos los paquetes `@tiny-aster/*` se consumen vía `workspace:*` y se ejecutan TypeScript, ESLint, Jest y `check:agent-guardrails` reales desde el día uno.
- **Opción B (Si se mantiene repositorio Git independiente):** Prohibido duplicar o simular `@tiny-aster/*`. Cualquier repositorio separado debe fijar una dependencia verificable a un commit concreto de `ArcadeGames` (submódulo/paquetes publicados/tarballs), ejecutar las mismas validaciones de contrato y garantizar que el layout de carpetas encaje directamente en el monorepo sin reescritura.

## 2. Mapa exacto de ubicación destino en `ArcadeGames`

| Elemento de FRACTURE | Ruta destino en `xavirodriguez/ArcadeGames` | Convención real seguida |
| :--- | :--- | :--- |
| **Especificaciones SDD** | `specs/` (si repo piloto) o `docs/games/fracture/` (tras integración) | Evitar colisiones con `docs/agents/` y `docs/` raíz. |
| **Simulación pura (headless)** | `packages/games/src/fracture/` | Patrón ADR-015 de `packages/games/src/geometrywars/` (`FractureGame`, `config/`, `entities/`, `scenes/`, `systems/`, `types/`, `__tests__/`). |
| **Re-export público** | `packages/games/src/index.ts` | Todos los símbolos con prefijo `Fracture*` para evitar alias de desambiguación. |
| **Registro de `GameId`** | `packages/core/src/runtime/GameDefinition.ts` | Vía PR independiente `ECE-001`. |
| **Subclase cliente y presentación** | `src/games/fracture/` | Patrón de `src/games/geometrywars/` (`FractureGameClient.ts`, `rendering/`, `audio/`, `presentation/`, `netcode/`, `mods/`, `__tests__/`). |
| **Recetas de audio** | `packages/arcade-sound-kit/src/design/` + assets generados en `assets/` | Reutilizar `racingPack` / `racingExtraPack`; añadir pack nuevo sin romper hashes golden existentes. |
| **Servidor cooperativo (Fase 7)** | `server/src/FractureRoom.ts` + `server/src/schema/FractureState.ts` | Patrón de `server/src/GeometryWarsRoom.ts` extendiendo `BaseRoom`. |
| **Pruebas E2E** | `e2e/fracture.spec.ts` | Patrón de `e2e/games.spec.ts` y `e2e/hitandrun.spec.ts`. |

## 3. Dependencias externas y configuración

- **Dependencias de workspace requeridas:** `@tiny-aster/core`, `@tiny-aster/gameplay-kit`, `@tiny-aster/games`, `@tiny-aster/renderer-canvas`, `@tiny-aster/arcade-sound-kit`; en Fase 6: `@tiny-aster/renderer-skia`, `@tiny-aster/react-native`; en Fase 7: `@tiny-aster/network`, `@tiny-aster/network-colyseus`, `@colyseus/sdk`.
- **Dependencias externas nuevas previstas:** **ninguna** para Fases 1–7. Reutilizar `zod`, `msgpackr`, `@colyseus/sdk`, `wavefile` y tooling ya presentes en el monorepo.
- **Configuración que debe actualizarse con cautela:**
  - `GameId` en `packages/core/src/runtime/GameDefinition.ts` (`ECE-001`).
  - `jest.config.cjs` / `src/games/fracture/jest.config.cjs` (seguir patrón de `src/games/geometrywars/jest.config.cjs`).
  - Registro del juego en la navegación de la app Expo y en el selector de juegos.
  - Ningún cambio a `eas.json`, `app.json` ni identificadores nativos heredados (`asteroides`), respetando `docs/PROJECT_IDENTITY_AND_NAMING.md`.

## 4. Guardrails y posibles conflictos a vigilar

- **`check:color-literals` (ratchet):** no introducir colores hexadecimales sueltos en código; definir la paleta solarizada en `VisualTheme` / tokens semánticos.
- **`check:ratchet` (`typecast-ratchet.ts`):** cero casts inseguros y cero `any` nuevos.
- **`check:duplication` (`jscpd`):** reutilizar `VehicleSteeringSystem`, `CombatSystem`, `SpawnDirectorSystem`, `HitStopSystem` y `SegmentGenerator` antes de escribir utilidades parecidas.
- **`check:core-barrel` / `check:core-boundaries` / `check:simulation-boundary`:** respetar el aislamiento de `./simulation` y las fronteras entre paquetes.
- **`check:gameplayfreeze-ownership`:** únicamente `HitStopSystem` controla el freeze por Juice.
- **`check:basegame-lifecycle` / `check:cached-world-references`:** respetar contratos de montaje/desmontaje y evitar cachear referencias de `World`.
- **`check:canvas-slot-contract` / `check:viewport-ownership`:** delegar el viewport a `CanvasRenderer`/`SkiaRenderer`.
- **Riesgo de dependencias implícitas:** `@tiny-aster/network` re-exporta tipos de `@tiny-aster/core` sin declararlo en `dependencies` de su `package.json`; verificar en Fase 7.
- **PRs concurrentes en el repo:** revisar siempre `master` antes de abrir rama (p. ej., PR #1328 en `flappybird` y cambios recientes en `asteroids`, `tower-defense` y `outrun`).

## 5. Procedimiento de validación tras cada integración

1. `git fetch origin && git rebase origin/master` (en rama de trabajo).
2. `pnpm run build:core && pnpm --filter=@tiny-aster/gameplay-kit build && pnpm --filter=@tiny-aster/games build`.
3. `pnpm run check:agent-guardrails`.
4. `pnpm run architecture:check`.
5. `pnpm exec jest --runInBand packages/games/src/fracture src/games/fracture`.
6. Suites de consumidores afectados según [`../integration/consumer-regression-matrix.md`](../integration/consumer-regression-matrix.md).
7. `pnpm run ci`.
8. Actualizar `specs/integration/package-usage-matrix.md` y `specs/traceability.md` con los resultados reales.

## 6. Criterio de éxito de migración

Cero archivos temporales, cero imports rotos o relativos al repositorio anterior, cero adaptadores falsos y los tres niveles de validación en verde.
