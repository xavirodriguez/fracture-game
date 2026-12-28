# Plan de Migración (Histórico y Futuro) — FRACTURE

- **Estado actual:** El juego vive en este applet React + Vite consumiendo `@arcadekernel/*@0.1.0` como dependencias publicadas.
- **Commit:** `N/A — entorno sin .git`

## Separación clara

- **Implementado hoy:** núcleo headless puro (`src/fracture/headless.ts`), simulación fija 60 Hz, replays v4 (`FR4-...`), persistencia tipada, `FractureLoopCoordinator` y suite reproducible `npm test`.
- **Futuro (no ejecutado):**
  1. Portado a Android usando React Native + Expo + Skia siguiendo [`../EXPO_ANDROID_PORT.md`](../EXPO_ANDROID_PORT.md).
  2. Eventual integración en un monorepo externo si se decide publicar o compartir `src/fracture/headless.ts` como paquete independiente.
  3. Networking cooperativo y seek/rollback intermedio de replays.
