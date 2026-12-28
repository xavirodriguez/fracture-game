# ADR-004 — Replays deterministas antes de networking cooperativo

- **Estado:** Replays v4 implementados y probados; networking cooperativo pendiente (plan futuro)
- **Decisión efectiva:**
  1. Consolidar primero el determinismo local: RNG aislado (`gameplayRng` vs `presentationRng`), relojes explícitos (`simulationTick`), hash canónico v4 con las 4 palabras `uint32` de `SeededRandom`, invariantes estrictas (`totalTicks === inputs.length`, ticks crecientes) y `DivergenceDetector` (`npm test` en verde).
  2. Documentar explícitamente que el adaptador actual soporta **Record / Playback / Verify desde inicio**, no restore/seek intermedio, y que el checksum FNV-1a solo detecta corrupción accidental (no firma ni anticheat).
  3. Mantener el networking cooperativo (sin paquetes de red instalados en `package.json`) como fase futura independiente.
