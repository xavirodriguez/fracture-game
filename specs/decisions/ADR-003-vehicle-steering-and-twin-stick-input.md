# ADR-003 — Conducción `VehicleSteeringSystem` e input twin-stick multi-eje

- **Estado:** Propuesta para Fase 1–2 (basada en evidencia directa en `master@c3ed1467`)
- **Contexto:** La auditoría del código fuente detectó dos brechas reales:
  1. `VehicleSteeringSystem.ts` gira a velocidad constante incluso en reposo, no amortigua la velocidad longitudinal (`vLong`), limita avance y reversa simétricamente a `maxSpeed`, no soporta multiplicador de turbo ni expone telemetría de derrape.
  2. `CompactInputFrame.a` en `InputFrame.ts` solo admite 2 ejes (`[number, number]`), insuficiente para conducir (2 ejes) y apuntar una torreta twin-stick independiente (2 ejes) simultáneamente.
- **Decisión:**
  1. Auditar primero `src/games/racing/RacingGame.ts` para entender cómo compensa hoy esos límites.
  2. Proponer dos PRs pequeñas y retrocompatibles: `ECE-003` (opciones opcionales en `VehicleSteeringOptions` y estado de derrape observable, manteniendo los defaults actuales) y `ECE-002` (extensión retrocompatible de ejes analógicos opcionales en `CompactInputFrame` y serializador).
- **Consecuencias:**
  - *Positivas:* `FRACTURE` obtiene conducción táctil y twin-stick determinista sin romper `racing` ni los replays históricos de 2 ejes.
  - *Costes:* Exige ejecutar la suite de `racing`, `test:replays`, `test:snapshots` y `check:input-contract` antes de consumir los cambios.
