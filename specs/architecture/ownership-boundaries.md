# Contratos de Propiedad y Fronteras de Sistema — FRACTURE

- **Commit:** `N/A — entorno sin .git`
- **Paquetes:** `@arcadekernel/*@0.1.0`

## 1. Autoridad de estado

| Categoría | Propietario | Qué incluye | Regla |
| --- | --- | --- | --- |
| **Gameplay autoritativo** | `FractureSimulation` | Jugador, enemigos, proyectiles, armas, minas, zonas eléctricas, jefe, barriles, pickups, obstáculos, puntuación, scrap, contadores, `gameplayRng` | Ninguna variable visual debe afectar estos valores. |
| **Presentación** | `FractureSimulation` (`presentationRng`), `renderer.ts`, `enemyRenderer.ts`, `webglLighting.ts`, `audio.ts` | Partículas, chispas, cámara, shake, trails, textos flotantes, arcos Tesla visuales, calidad visual, audio | Puede variar por FPS, `reducedMotion`, `muted` o desmontaje del renderer sin alterar gameplay. |
| **Derivados** | `getHudSnapshot()` | Vistas de lectura para HUD y UI React | Siempre recalculables desde el estado autoritativo. |
| **Persistencia** | `storage.ts`, `replay.ts` | Progreso guardado y biblioteca de replays v4 | Nunca mutan silenciosamente una sesión ya iniciada; errores tipados sin banners en UI. |

> La clasificación es **causal**, no por nombre de clase. `World` de `@arcadekernel/core` actúa exclusivamente como servicio de reloj, `EventBus` e `HitStopSystem`.

## 2. Contrato mínimo de determinismo

```text
same(initialState, inputFrames, fixedDt, simulationVersion) => same(authoritativeState)
```

- `computeDeterministicHash()` calcula un resumen FNV-1a de 64 bits (dos carriles de 32 bits) sobre `getAuthoritativeDomainSnapshot()`.
- Incluye las 4 palabras `uint32` de `gameplayRng.getState()`, estado completo del jugador, jefe/nodos débiles, colecciones ordenadas por `id` (obstáculos, barriles, enemigos, proyectiles activos, minas, zonas eléctricas, pickups) y contadores/mutadores/módulos.
- Es independiente de DOM, Canvas, audio, FPS y `reducedMotion`.

## 3. Tiempo, relojes y pausa

- **`applicationStep`:** avanza en cada invocación de `step()`, incluso en menús o pausa.
- **`presentationTick` (alias `tickCount`):** avanza para animaciones visuales.
- **`simulationTick` (alias `simTick`):** avanza **únicamente** en `PLAYING` o `REPLAY`. Los replays registran inputs asociados a ticks de simulación.
- **`FractureLoopCoordinator`:** gestiona el acumulador fijo de `1/60s` independientemente de si hay Canvas/renderer montado (`attachRenderer` / `detachRenderer`).

## 4. Capacidades y modelo de confianza de replays (v4 / `FR4-...`)

| Capacidad | Soportado hoy | Detalle |
| --- | --- | --- |
| **Record** | Sí | Captura metadatos bootstrap e inputs compactos por tick de simulación. |
| **Playback** | Sí | Reinicia desde tick 0 vía `createBootstrapSnapshot()` y reproduce `inputs`. |
| **Verify** | Sí | Re-simula con `reducedMotion: false`, valida `totalTicks === inputs.length` y ticks estrictamente crecientes, y ejecuta `DivergenceDetector`. |
| **Restore / seek intermedio** | **No** | `FractureReplayAdapter.snapshot()` emite `entities: []` y solo configuración inicial. |

**Modelo de confianza del checksum (F-14):** el checksum FNV-1a de 32 bits detecta **corrupción accidental** (p. ej. truncado o error de copia). **No** es una firma criptográfica, **no** autentica al autor y **no** actúa como mecanismo anticheat frente a manipulación deliberada.

## 5. Autoridad de hit-stop

- Autoridad única: `HitStopSystem` registrado en `World` (`@arcadekernel/gameplay-kit`).
- `requestHitStopWithOutcome()` devuelve `'accepted' | 'rejected-by-policy' | 'system-unavailable'`.
- Prohibido cualquier timer de congelación local de respaldo cuando el sistema central rechaza o no está registrado.

## 6. Ciclo de vida y observabilidad de fallos

- Inicio/parada de loop y pausa automática por pérdida de foco/visibilidad gestionados vía `FractureLoopCoordinator` y `runtime.lifecycle.onBackground`.
- Desmontaje/remontaje de renderer tolerado sin detener el avance de ticks fijos ni la reproducción de replays.
- Errores de listeners del `EventBus` capturados individualmente mediante `FractureSimulation.subscribe()` (que envuelve el `catch (_e) {}` interno de `@arcadekernel/core`) y enviados a `onListenerError` o `console.warn`.
- Fallos de persistencia clasificados (`missing`, `corrupt`, `unsupported-version`, `storage-unavailable`, `quota-exceeded`) y registrados por `console.warn` sin confirmar guardados fallidos.
- WebGL2 degrada silenciosamente a Canvas 2D cuando el contexto no está disponible; errores en render/HUD se aíslan en `FractureLoopCoordinator` y se reportan por `onError`/`console.warn`.
