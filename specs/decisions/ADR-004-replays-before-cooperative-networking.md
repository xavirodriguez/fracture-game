# ADR-004 — Replays deterministas (Fase 5) antes de cooperativo Colyseus (Fase 7)

- **Estado:** Aceptada
- **Fecha:** 2026-12-26
- **Contexto:** Incorporar sincronización autoritativa Colyseus, predicción y reconciliación desde el inicio condiciona todas las decisiones de gameplay y eleva drásticamente la complejidad antes de comprobar siquiera si el juego es divertido. Sin embargo, el determinismo sí debe cuidarse desde el primer día.
- **Decisión:** Mantener la simulación pura y determinista desde la Fase 1 (`RandomService`, `Simulation.step`, timestep fijo, `WorldCommandBuffer`). Implementar y validar primero **replays deterministas y avatares fantasma** (`DeterministicReplayRecorder`/`Player`, `DivergenceDetector`) en la **Fase 5**, y posponer **networking cooperativo** (`@tiny-aster/network`, `@tiny-aster/network-colyseus`, `FractureRoom`) a la **Fase 7**.
- **Consecuencias:**
  - *Positivas:* Validación temprana de determinismo con mucho menor coste y riesgo; el juego solitario alcanza su vertical slice y diversión mucho antes; los replays sirven como prueba de regresión y como feature jugable (carrera fantasma).
  - *Costes:* La capa cooperativa real se valida más tarde, aunque la arquitectura base ya respeta el contrato `Simulation` consumido por `BaseRoom`.
