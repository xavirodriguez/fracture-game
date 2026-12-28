# Arquitectura de Juego — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes reales:** `@arcadekernel/*@0.1.0`
- **Estado:** Implementado en React 19 + Vite + TypeScript; núcleo headless exportado en `src/fracture/headless.ts`.

## Capas principales

```text
src/App.tsx + src/components/* (UI, Garaje, Guía, Controles táctiles)
        │
        ▼
FractureLoopCoordinator (src/fracture/loopCoordinator.ts)
  · Bucle fijo 60 Hz vía FractureGameLoop (1/60s)
  · InputProvider puro usando cameraMath.screenToWorldPoint (sin depender de Canvas)
  · Renderer opcional attachRenderer / detachRenderer
        │
        ▼
FractureSimulation (src/fracture/simulation.ts)
  · Propietario único del estado autoritativo
  · gameplayRng aislado de presentationRng
  · Relojes: applicationStep, presentationTick, simulationTick
  · HitStop central único vía @arcadekernel/gameplay-kit
  · subscribe() con diagnóstico no fatal de errores de listeners
        │
        ├── Render web: renderer.ts, enemyRenderer.ts, proceduralTextures.ts, webglLighting.ts
        ├── Audio web: audio.ts sobre recetas puras de audioRecipes.ts
        └── Persistencia / replays: storage.ts (StorageResult) + replay.ts (v4 FR4-...)
```

## Módulos excluidos del barril headless (`src/fracture/headless.ts`)

- `renderer.ts`, `enemyRenderer.ts`, `proceduralTextures.ts`, `webglLighting.ts`, `audio.ts`.

## Estado futuro separado

- Reemplazo de renderers web por Skia nativo en Expo Android (`specs/EXPO_ANDROID_PORT.md`).
- Audio nativo con `expo-audio`/`expo-av` usando `audioRecipes.ts`.
- Seek/rollback intermedio y red cooperativa 2–4 jugadores.
