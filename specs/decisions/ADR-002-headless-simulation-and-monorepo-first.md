# ADR-002 — Simulación headless desacoplada del renderer

- **Estado:** Implementado en applet web (2026-12-28)
- **Decisión efectiva:**
  1. Mantener la simulación pura y sin DOM/Canvas en `src/fracture/simulation.ts`, expuesta junto a utilidades agnósticas en `src/fracture/headless.ts`.
  2. Coordinar el paso fijo (60 Hz) mediante `FractureLoopCoordinator` (`src/fracture/loopCoordinator.ts`), independiente del montaje de Canvas/WebGL2 (`F-11`).
  3. Consumir `@arcadekernel/*@0.1.0` directamente desde `package.json` en lugar de mantener copias locales del motor.
- **Plan futuro separado:** La migración a un monorepo con `workspace:*` (referenciada originalmente como estrategia `@tiny-aster/*`) queda como opción futura externa y no forma parte del estado actual de este workspace.
