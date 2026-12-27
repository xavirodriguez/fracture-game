# ADR-002 — Simulación pura ADR-015 e integración temprana en monorepo

- **Estado:** Aceptada
- **Fecha:** 2026-12-26
- **Contexto:** Desarrollar FRACTURE como una app Vite + React aislada y migrar al final retrasa el descubrimiento de conflictos con `GameId`, `check:agent-guardrails`, `Jest`, `TypeScript` y los paquetes `workspace:*`. Además, `xavirodriguez/ArcadeGames` ya establece el patrón ADR-015 (simulación pura en `@tiny-aster/games` + `*GameClient` en `src/games/` + `*Room` en `server/src/`).
- **Decisión:**
  1. Separar estrictamente `FractureGame` (simulación pura en `@tiny-aster/games`) de `FractureGameClient` (presentación).
  2. A partir de la Fase 1, desarrollar FRACTURE en una rama o git worktree de `xavirodriguez/ArcadeGames` consumiendo los paquetes reales vía `workspace:*` (o, si se mantiene repo separado, contra un commit fijado real — nunca mediante copias o mocks de `@tiny-aster/*`).
- **Consecuencias:**
  - *Positivas:* La migración deja de ser un riesgo final; las guardrails se validan en cada incremento.
  - *Costes:* La Fase 1 no puede ejecutarse dentro del entorno standalone Vite actual sin enlazar el monorepo real.
