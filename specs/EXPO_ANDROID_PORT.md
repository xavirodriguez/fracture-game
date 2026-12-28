# Guía de portado de FRACTURE a Android (React Native + Expo)

El núcleo de FRACTURE ya está desacoplado de las APIs exclusivas del navegador. Todo lo necesario para ejecutar la física, la IA, los jefes, la progresión, los replays deterministas `v4` (`FR4-...`), las recetas de audio y la fusión de controles táctiles vive detrás del export puro:

```ts
import {
  FractureSimulation,
  FractureGameLoop,
  FractureReplaySession,
  fuseControlInput,
  reduceProgressForEvent,
  mapEventToSoundCue,
  mapEventToHaptic,
  loadProgressAsync,
  saveProgressAsync,
  loadSavedReplaysAsync,
  saveReplayEntryAsync,
  deleteSavedReplayAsync,
  computeAdaptiveViewScale,
  buildTrailRibbonGeometry,
} from './fracture/headless';
```

## 1. Qué se reutiliza sin cambios (100 % compatible con Hermes)

| Módulo | Función | Dependencias de DOM |
| --- | --- | --- |
| `src/fracture/headless.ts` | Barril público puro para Expo / React Native | Ninguna |
| `src/fracture/simulation.ts` | Simulación fija a 60 Hz, IA, jefes, armas, colisiones | Ninguna |
| `src/fracture/types.ts`, `biomes.ts`, `mutators.ts`, `palette.ts` | Datos y contratos de chasis, armas, sectores y biomas | Ninguna |
| `src/fracture/seed.ts` | `sanitizeSeed`, `hashSeedToUint32`, `generateRandomSeed` | Ninguna |
| `src/fracture/encoding.ts` | UTF-8 y Base64URL en JS puro (sin `Buffer`, `btoa`, `atob` ni `TextEncoder`) | Ninguna |
| `src/fracture/replay.ts` | Grabación, verificación, códigos `FR4-...`, fantasmas y variantes `Async` | Ninguna (almacenamiento inyectable) |
| `src/fracture/storage.ts` | `sanitizeProgress` + `loadProgress(Async)` / `saveProgress(Async)` | Ninguna (almacenamiento inyectable) |
| `src/fracture/platform.ts` | Interfaces `PlatformRuntime`, `HapticsAdapter`, `ClipboardAdapter`, `AppLifecycleAdapter` | Solo en `createWebPlatformRuntime()` |
| `src/fracture/inputFusion.ts` | `clampStickVector` y `fuseControlInput` (cuantizado para determinismo v4) | Ninguna |
| `src/fracture/progressReducer.ts` | `reduceProgressForEvent` | Ninguna |
| `src/fracture/gameLoop.ts` | `FractureGameLoop` (paso fijo 60 Hz con acumulador acotado) | Ninguna |
| `src/fracture/cameraMath.ts` | `computeAdaptiveViewScale`, `screenToWorldPoint`, `worldToScreenPoint` | Ninguna |
| `src/fracture/trailParity.ts` | `buildTrailRibbonGeometry` (polígonos de estelas listos para Skia) | Ninguna |
| `src/fracture/audioCues.ts` | `FRACTURE_SOUND_IDS`, `mapEventToSoundCue`, `FractureAudioSink` (sin `wavefile`) | Ninguna |
| `src/fracture/audioRecipes.ts` | `FRACTURE_RECIPES`, `buildRecipeSummaries` (solo Web y build de `.wav` en Node) | Arrastra `wavefile` |
| `src/fracture/voronoi.ts` | Fracturas, cráteres y metralla determinista | Ninguna |

## 2. Módulos que requieren reemplazo nativo en Android

Existen **5 archivos específicos de web** (excluidos de `headless.ts`), además de `audioRecipes.ts` para evitar `wavefile` en Hermes:

1. `src/fracture/renderer.ts` -> Renderizador `@shopify/react-native-skia` usando `computeAdaptiveViewScale` y `buildTrailRibbonGeometry`.
2. `src/fracture/enemyRenderer.ts` -> Primitivas Skia para enemigos y jefes (extraído de Canvas 2D).
3. `src/fracture/proceduralTextures.ts` -> `Skia.Surface.MakeOffscreen` (o assets PNG cacheados por bioma).
4. `src/fracture/webglLighting.ts` -> Opcional en Android (shaders SkSL con `Skia.RuntimeEffect` para viñeta/glow o desactivable en gama baja).
5. `src/fracture/audio.ts` -> Implementación de `FractureAudioSink` con `expo-audio` reproduciendo los `.wav` pre-renderizados desde `FRACTURE_RECIPES` (`scripts/generate-audio-assets.ts`) y enrutados mediante `mapEventToSoundCue`.

## 3. Adaptadores recomendados para Expo SDK

Instala en el proyecto Expo:

```bash
npx expo install @react-native-async-storage/async-storage expo-haptics expo-clipboard expo-linking expo-screen-orientation react-native-safe-area-context react-native-gesture-handler @shopify/react-native-skia
```

### Mapa rápido de adaptadores

- **Almacenamiento**: `@react-native-async-storage/async-storage` satisface `AsyncKeyValueStorage` directamente (`loadProgressAsync`, `saveProgressAsync`, `loadSavedReplaysAsync`, `saveReplayEntryAsync`, `deleteSavedReplayAsync`). Si prefieres lectura síncrona ultrarrápida, usa `react-native-mmkv` adaptándolo a `SyncKeyValueStorage`.
- **Háptica (`HapticsAdapter`)**: conecta `mapEventToHaptic(payload)` con `expo-haptics` (`impactAsync(Light/Medium/Heavy)` y `notificationAsync(Success)`).
- **Portapapeles (`ClipboardAdapter`)**: `expo-clipboard` (`setStringAsync(text)`).
- **Ciclo de vida y enlaces (`AppLifecycleAdapter`)**:
  - `onBackground`: `AppState.addEventListener('change', (s) => s !== 'active' && listener())` para pausar y limpiar inputs al recibir llamadas o cambiar de app.
  - `prefersReducedMotion`: `AccessibilityInfo.isReduceMotionEnabled()`.
  - `getInitialSeedParam`: `Linking.parse(initialUrl).queryParams?.seed`.
  - `getBaseShareUrl`: `Linking.createURL('play')`.
- **Controles táctiles**: sustituye los `onPointer*` de `TouchControls.tsx` por `Gesture.Pan()` de `react-native-gesture-handler`, reutilizando `clampStickVector` y `DEFAULT_AIM_FIRE_THRESHOLD` de `inputFusion.ts`. Recuerda limpiar los sticks en `onFinalize` (equivalente a `onPointerCancel` / `onLostPointerCapture`).
- **Botón atrás de Android**: suscribe `BackHandler.addEventListener('hardwareBackPress', ...)` para alternar `PLAYING <-> PAUSED`.

## 4. Configuración recomendada en `app.json` (Android)

```json
{
  "expo": {
    "orientation": "landscape",
    "scheme": "fracture",
    "android": {
      "edgeToEdgeEnabled": true,
      "softwareKeyboardLayoutMode": "pan"
    },
    "plugins": [
      [
        "expo-screen-orientation",
        {
          "initialOrientation": "LANDSCAPE"
        }
      ]
    ]
  }
}
```

## 5. Verificación de paridad Web <-> Android

1. Comparte la misma semilla (p. ej. `FR-4026`), chasis y arma.
2. Exporta un código `FR4-...` desde Web e impórtalo en Android con `importReplayCode(code)`.
3. Debe verificarse con **0 divergencias** gracias a `encoding.ts` puro, `inputFusion.ts` cuantizado y el paso fijo de `FractureGameLoop` (`1/60s`).
