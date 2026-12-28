# ADR-001 — Ecosistema modular y evolución verificada del motor

- **Estado:** Actualizado al estado real (2026-12-28)
- **Paquetes reales:** `@arcadekernel/*@0.1.0`
- **Decisión:** Mantener una separación clara entre la lógica específica de FRACTURE (`src/fracture/*`) y las utilidades reutilizables consumidas desde `@arcadekernel/core`, `@arcadekernel/gameplay-kit`, `@arcadekernel/renderer-canvas` y `@arcadekernel/arcade-sound-kit`. No introducir lógica exclusiva de FRACTURE en los paquetes base.
- **Nota histórica:** La versión original de este ADR fue redactada cuando se evaluaba la familia `@tiny-aster/*`; hoy el consumo efectivo corresponde a `@arcadekernel/*@0.1.0`.
