# ADR-005 — Paridad dual Canvas/Skia y perfiles visuales VFX extensibles

- **Estado:** Propuesta para Fase 3 y Fase 6
- **Contexto:** La auditoría verificó dos limitaciones en presentación:
  1. `packages/renderer-canvas/src/CanvasTrailDrawer.ts` expone `drawTrailRibbon`, mientras que `packages/renderer-skia/src/index.ts` no exporta un drawer de estelas equivalente (`ECE-004`).
  2. `packages/gameplay-kit/src/juice/JuiceSpawner.ts` define `VFXVisualProfileId` como la unión cerrada `"arcade-neon" | "sumi-e"`, que no representa el yermo industrial solarizado de FRACTURE (`ECE-005`).
- **Decisión:**
  1. Usar `@tiny-aster/renderer-canvas` como backend primario desde la Fase 1–2 sin crear ningún renderer paralelo.
  2. En Fase 3, proponer `ECE-005` para soportar perfiles visuales extensibles basados en datos (`VisualTheme` / tokens), preservando intactos `"arcade-neon"` y `"sumi-e"`.
  3. En Fase 6, proponer `ECE-004` para añadir `SkiaTrailDrawer` en `@tiny-aster/renderer-skia` y validar paridad visual con pruebas automatizadas.
- **Consecuencias:**
  - *Positivas:* Mantiene consistencia real entre web y móvil y permite identidades visuales distintas sin romper `check:color-literals` ni a `hitandrun`/`geometrywars`.
  - *Costes:* Requiere pruebas de regresión sobre `hitandrun` (`sumi-e`) y `geometrywars` (`arcade-neon`).
