# Puertas de Integración y Verificación — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes:** `@arcadekernel/*@0.1.0`

## Comandos reales disponibles en `package.json`

| Comando | Propósito | Resultado verificado (2026-12-28) |
| --- | --- | --- |
| `npm test` (`tsx tests/audit-suite.ts`) | Suite headless reproducible para contratos F-01..F-15 (sin DOM ni Canvas) | **PASS** (`ALL_FRACTURE_AUDIT_TESTS_PASSED (F-01..F-15)`) |
| `npm run lint` (`tsc --noEmit`) | Verificación estricta de tipos TypeScript | **PASS** (`exit code 0`) |
| `npm run build` (`vite build`) | Empaquetado de producción del cliente web | **PASS** (`Build succeeded`) |

## Nota sobre CI externo

En el árbol del workspace inspeccionado no hay workflows de CI versionados (p. ej. `.github/workflows/`). No se descarta la existencia de pipelines externos gestionados por la plataforma o por un repositorio espejo.

## Criterios mínimos antes de cada entrega

1. `npm test` termina con código 0.
2. `npm run lint` termina con código 0.
3. `npm run build` termina con código 0.
4. Ningún cambio en simulación introduce imports de DOM, Canvas, WebGL2 o Web Audio en `src/fracture/headless.ts`.
