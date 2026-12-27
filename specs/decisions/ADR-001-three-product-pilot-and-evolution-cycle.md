# ADR-001 — Proyecto piloto de tres productos y ciclo de evolución de Tiny Aster

- **Estado:** Aceptada
- **Fecha:** 2026-12-26
- **Contexto:** FRACTURE debe demostrar y fortalecer `xavirodriguez/ArcadeGames` (`@tiny-aster/*`). Un enfoque centrado únicamente en consumir el motor ocultaría carencias reales o terminaría acumulando soluciones temporales en el juego.
- **Decisión:** Tratar el proyecto como tres productos simultáneos: (1) **FRACTURE** (juego divertido), (2) **Tiny Aster** (motor reutilizable) y (3) **ArcadeGames** (ecosistema sin regresiones). Toda brecha real sigue el ciclo formal de 7 etapas en `specs/integration/engine-capability-evolution.md`, con PRs independientes al motor y verificación cruzada de consumidores.
- **Consecuencias:**
  - *Positivas:* Las mejoras beneficiarán a otros juegos (p. ej. `racing`, `geometrywars`, `hitandrun`), evitando código duplicado e infraestructura paralela.
  - *Costes:* Mayor disciplina documental y validación de regresiones antes de avanzar de fase.
- **Regla asociada:** Prohibido introducir en Tiny Aster abstracciones exclusivas de FRACTURE.
