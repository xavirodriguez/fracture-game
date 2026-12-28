# ADR-005 — Paridad de renderizado Web y futura ruta Skia

- **Estado:** Render Web implementado (`@arcadekernel/renderer-canvas@0.1.0` + Canvas 2D + WebGL2 opcional); Skia nativo es plan futuro
- **Decisión efectiva:**
  1. Usar `@arcadekernel/renderer-canvas@0.1.0` (`drawTrailRibbon`, `FrameTimeMeter`) dentro de `src/fracture/renderer.ts`, junto al pase opcional de iluminación PBR WebGL2 (`src/fracture/webglLighting.ts`).
  2. Extraer la geometría y matemáticas de cámara a módulos puros (`src/fracture/cameraMath.ts`, `src/fracture/trailParity.ts`) incluidos en `src/fracture/headless.ts` para facilitar paridad futura.
  3. Mantener el backend `@shopify/react-native-skia` para Android como plan futuro documentado en [`../EXPO_ANDROID_PORT.md`](../EXPO_ANDROID_PORT.md).
