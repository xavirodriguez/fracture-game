# LAST_SIGNAL_IMPLEMENTATION_CONTRACT.md

> **Rol:** Technical Lead y arquitectura de software senior  
> **Repositorio:** `xavirodriguez/fracture-game`  
> **Alcance del contrato:** Ejecución técnica verificable de *The Last Signal* (**P0 + P1 + P2**)  
> **Estado de entrega:** **Contrato previo a implementación** — este documento **no modifica código de juego ni pruebas**.  
> **Fuente de canon prevaleciente:** `docs/NARRATIVE_BIBLES.md` (sustituye esquemas narrativos previos que la contradigan).

---

## 1. Diagnóstico del estado actual (referencias verificadas `archivo:línea`)

El repositorio ya incluye una primera implementación compilable y con pruebas en verde (`npm test` incluye `NARR-01`, `OPS-01`, `CANON-01`, `P0P1P2-01`) de los bloques P0+P1+P2. Sin embargo, al contrastar el código real con el canon de `docs/NARRATIVE_BIBLES.md` y con las restricciones ejecutivas de este contrato, existen **contradicciones bloqueantes** y **deudas de paridad/determinismo** que deben cerrarse antes de dar el arco por definitivo.

| Área | Estado actual verificado | Referencia `archivo:línea` | Severidad | Contradicción / Brecha frente al contrato |
|---|---|---|---|---|
| **Final de campaña (K-9)** | Al derrotar a `voltaic_guardian` en sector `>= 6` de campaña se asigna `this.phase = 'VICTORY'` y se emite `campaignVictory` inmediatamente. | `src/fracture/simulation.ts:5237-5242` | **CRÍTICA** | Omite la máquina de estados del desenlace. Emite `campaignVictory` antes de conversación con Ilan, confesión, decisión física, escena ilustrada y epílogo. |
| **Desbloqueo prematuro del cap. 6 y `warden_opened`** | `bossDefeated` (`voltaic_guardian`) desbloquea `chapter_6`, añade `warden_opened`, y `campaignVictory` repite ambos y fija `lastOutcome: 'victory'`. | `src/fracture/narrative.ts:1157-1189`, `src/fracture/progressReducer.ts:57-67` | **CRÍTICA** | `warden_opened` se escribe antes de que el jugador elija entre `open` y `seal` (y también si eligió `seal`). `campaignWins` se incrementa antes de completar el desenlace. |
| **Progresión de capítulos por derrota / repetición / ops** | `gameOver` desbloquea `chapter_2` y sube `episodeNumber`; `advanceOpStep` desbloquea `chapter_2/4/5`; `waveStarted >= 2`, `storyPropScanned/Destroyed`, `sectorEventResolved`, `fragmentRecovered` (2→Ch.2, 4→Ch.5), `logs.length >= 4` (→Ch.4) y `resolvedDilemmas >= 3` (→Ch.5) desbloquean capítulos por vías paralelas. | `src/fracture/narrative.ts:979-986`, `990-1008`, `1014-1036`, `1067-1087`, `1099-1194` | **CRÍTICA** | Viola la regla de progresión única: los 6 capítulos son la historia y los 4 episodios son su presentación por radio; no debe haber adelantos por derrotas, expediciones repetidas u operaciones opcionales. |
| **Test `CANON-01` alineado al modelo antiguo** | El test existente afirma que `gameOver` desbloquea `chapter_2` y que `valveFactionId === 'iron_nomads'`. | `tests/audit-suite.ts:2076`, `tests/audit-suite.ts:2102` | **ALTA** | Deberá actualizarse junto con la ejecución del Bloque 2 para validar el contrato nuevo (sin debilitar cobertura). |
| **Rotación de jefes en modo infinito** | `getBossSpecForSector` usa `(sector / 3) % 2` para `sector >= 9`, alternando solo `voltaic_guardian` (S9, S15…) y `slag_sovereign` (S12, S18…). | `src/fracture/simulation.ts:4603-4654` | **ALTA** | En modo infinito **`dredger_mk3` nunca reaparece** después del sector 2. Se requiere rotación de los 3 jefes mediante módulo 3. |
| **Facción de la válvula (canon abierto)** | `DEFAULT_VALVE_FACTION_ID` está fijado a `'iron_nomads'` y persistido como `valveFactionId`. | `src/fracture/narrative.ts:48, 388, 584-587`; `docs/NARRATIVE_BIBLES.md:102, 262, 304` | **MEDIA** | El canon deja **abierta** la facción que exige desmontar la válvula. El código debe aislarlo como valor provisional configurable (`unassigned` en copy canónico o flag de configuración) sin presentarlo como canon cerrado. |
| **Doble vía de resolución de la válvula** | `valve_pump` en Patio Ocre (`sector >= 2`) permite mantener pulsado 1.2 s y emitir `valveDismantled` (`chapter2Resolved = true`, `valveStatus = 'dismantled'`). `resolveValveChoice('dismantle' \| 'detour')` opera desde Archivo. | `src/fracture/simulation.ts:5772-5774`, `5900-5959`; `src/fracture/narrative.ts:1039-1047`, `1381-1414` | **MEDIA** | `valveDismantled` no comprueba si ya se eligió `'detour'` en el Archivo ni bloquea re-escritura de estado si el jugador entra en Patio Ocre en una expedición posterior o tras elegir desvío. |
| **Desbloqueo de operaciones exclusivas de facción** | `isFactionOperationUnlocked` devuelve siempre `true`. | `src/fracture/narrative.ts:822-824` | **MEDIA** | No hay separación funcional ni regla de desbloqueo entre las 3 operaciones base y las 4 exclusivas de facción; además `OPERATION_CATALOG` concatena ambos grupos sin campo `category`. |
| **Cabecera `FR11` y `transponderFragments`** | `TERRITORY_SCHEMA` congela `standings`, `valveRemovedAtStart`, `delayedRouteAtStart`, `activeOperationId`, `evacuationBonus`. `transponderFragments` entra por `FractureSimulationOptions` y `apps/mobile/App.tsx`, pero **no** está en `TERRITORY_SCHEMA`, `BootstrapSnapshotMetadata` ni `FractureDomainSnapshot`. | `src/fracture/replay.ts:65-88`, `292-300`; `src/fracture/simulation.ts:271-285`, `422-423`, `669-671`, `922-924`; `apps/mobile/App.tsx:358-370` | **ALTA** | Un replay `FR11` reproducido cuando el progreso del jugador haya cambiado (más/menos fragmentos recuperados) diverge del estado inicial de la partida grabada. |
| **Canonicalización de claves en hash `FR11`** | `computeDeterministicHash` serializa `this.factionTerritory.standings` sin ordenar explícitamente claves. | `src/fracture/simulation.ts:1421-1429` | **MEDIA** | Debe fijarse orden canónico (`directorate`, `iron_nomads`, `salvagers_union`, `remnants`) para garantizar invarianza entre motores JS. |
| **Comentarios obsoletos `FR5 (v5)`** | Cabeceras de `REPLAY_CORE_FIELDS`, `importReplayCode` y `parseSavedReplays` mencionan `FR5 (v5)`. | `src/fracture/replay.ts:116`, `621`, `884` | **BAJA** | Riesgo de confusión de mantenimiento; actualizar a `FR11 (v11)`. |
| **Restos de epílogo por facción dominante** | `getDominantFaction` y `epilogueFaction` permanecen en código (aunque `epilogueFaction` está marcado `@deprecated`). | `src/fracture/types.ts:966-967`; `src/fracture/narrative.ts:717-728`, `892`, `1710-1714`; `docs/NARRATIVE_BIBLES.md:251` | **BAJA** | Aislar exclusivamente a copy ambiental / etiquetas de estado si se conservan; nunca deben decidir ni alterar el epílogo común ni los 4 desenlaces. |
| **Localización `Fundición Cinza` / `Fundición Ceniza`** | `biomes.ts` usa `Fundición Ceniza` (ES); `docs/NARRATIVE_BIBLES.md` y textos gallegos de `i18n.ts` usan `Fundición Cinza` (GL), con una entrada mixta (`Fundición Ceniza` en sección gallega). | `src/fracture/biomes.ts:66`; `docs/NARRATIVE_BIBLES.md:269`; `src/fracture/i18n.ts:1378`, `1937`, `1971` | **BAJA** | Normalizar glosario por locale (`gl` → `Fundición Cinza`; `es` → `Fundición Ceniza`; `en` → `Ash Foundry`). |
| **Paridad audiovisual web ↔ móvil** | `EndingSceneCanvas` y `audio.playEndingSequence` solo existen en web; el entorno local no tiene `apps/mobile/node_modules`. | `src/components/EndingSceneCanvas.tsx:5-12`; `src/components/CanonScenesPanel.tsx:459-488`; `src/fracture/audio.ts:222-251` | **MEDIA** | El contrato debe cubrir paridad de lógica/estado en `apps/mobile` y documentar la implementación equivalente (Skia/SVG + audio móvil) para la fase de acabado. |

---

## 2. Decisiones técnicas cerradas vs. cuestiones abiertas de canon

### 2.1 Decisiones técnicas cerradas (no negociables durante la implementación)

1. **Fuente única de verdad narrativa:** `docs/NARRATIVE_BIBLES.md` gobierna reglas causales, cronología, capítulos y desenlaces.
2. **Aislamiento determinista:** La capa narrativa (`narrative.ts`, `progressReducer.ts`) nunca consume `gameplayRng` ni muta una simulación activa; solo lee eventos emitidos y entrega un snapshot congelado al iniciar la expedición.
3. **Un solo final físico binario:** Solo existen dos acciones finales (`open` y `seal`), combinadas ortogonalmente con la decisión relacional (`confessed: true | false`) → 4 desenlaces (`open_confess`, `open_silent`, `seal_confess`, `seal_silent`). **No existe una tercera salida** (no añadir sacrificio sustitutivo de Vela).
4. **Epílogo común único:** Una sola escena (Sora y Vela reparando una radio) con una sola variación conversacional según `confessedToIlan`. Nunca controlado por facción dominante.
5. **Replays estrictamente autocontenidos:** `FR11` (`v11`) congela en cabecera todo el estado externo que afecta a la simulación (incluido `transponderFragments`). `FR10` y versiones previas son legado no reproducible.
6. **Compatibilidad de almacenamiento sin pérdidas:** Se mantienen `PROGRESS_STORAGE_KEY` (`fracture_arcadekernel_progress_v1`, `src/fracture/storage.ts:30`) y `REPLAY_STORAGE_KEY` (`fracture_arcadekernel_replays_v1`, `src/fracture/replay.ts:35`).

### 2.2 Cuestiones de canon explícitamente abiertas (PROHIBIDO inventar respuestas)

De acuerdo con `docs/NARRATIVE_BIBLES.md:102-107, 168, 262, 302-313`, el código, los textos y las pruebas **no deben fijar como hechos definitivos**:

- **Motivación de K-9** para mantener vivo a Ilan durante un año.
- **Secreto / motivo de Kael** para ocultar que sabía que Ilan seguía vivo.
- **Destino del resto de la escuadra** de Vela (solo está confirmado que Ilan sigue vivo; prohibido afirmar que los demás murieron).
- **Facción exacta que exige desmontar la válvula** en el capítulo 2 (y qué obtiene exactamente con ello). *Nota técnica:* `DEFAULT_VALVE_FACTION_ID = 'iron_nomads'` (`src/fracture/narrative.ts:48`) debe tratarse únicamente como **valor provisional de configuración de prototipo**, aislado tras una única constante/selector y sin texto que lo consolide como canon definitivo hasta decisión de producto.
- **Afiliación exacta de Maren** en la negociación del capítulo 2 (si difiere de su papel actual).
- **Detalle mecánico exacto de la interrupción manual** de descargas por Ilan (siempre que respete las reglas físicas de §3.1 de la Biblia).
- **Redacción definitiva** de las líneas de Sora en el capítulo 4 y de los cuatro desenlaces.
- **Valores numéricos concretos** de evacuación y alcance exacto del daño a la bomba en cada combinación (`open`/`seal` × `intact`/`dismantled`).

---

## 3. Mapa de campaña, jefes y rotación en modo infinito

### 3.1 Contrato de campaña (Sectores 1–6)

`src/fracture/biomes.ts:35, 118-122` ya asigna correctamente `Math.floor((sector - 1) / 2) % 3`. Este contrato fija la alineación obligatoria entre bioma, sector, jefe y opciones de ruta (`openRouteChoice` / `selectRoute`, `src/fracture/simulation.ts:4603-4745`):

| Sectores | Bioma (`BiomeId`) | Nombre (ES / GL / EN) | Rol narrativo / ambiental | Sector de jefe | Jefe (`BossKind`) |
|---|---|---|---|---|---|
| **1–2** | `patio_ocre` | Patio Ocre / Patio Ocre / Ochre Yard | Explanada logística, fragmentos `frag_static_echo` y `frag_squad_callsign`, `valve_pump` desde sector 2. | **Sector 2** | `dredger_mk3` (*Núcleo Dragador Mk-III*) |
| **3–4** | `fundicion_ceniza` | Fundición Ceniza / Fundición Cinza / Ash Foundry | Filtros y raciones para Ilan, fragmento `frag_foundry_stamp`, ciclo de descarga de fondo. | **Sector 4** | `slag_sovereign` (*Soberano de Escoria Mk-V*) |
| **5–6** | `salar_industrial` | Salar Industrial / Salar Industrial / Industrial Salt Basin | Núcleo, línea, compuerta y cámara de Ilan, fragmento `frag_full_warning`, pulso interrumpido por Ilan. | **Sector 6** | `voltaic_guardian` (*Guardiana Voltáica K-9*) |

**Reglas de opciones de ruta (`openRouteChoice`):**
- En campaña, `routeChoices` al completar el sector `N` (para `N = 1..5`) **debe** etiquetar `nextIsBoss = (N + 1 === 2 || N + 1 === 4 || N + 1 === 6)` y `nextBossName` coincidiendo con la tabla anterior.
- Al completar el **Sector 6** (derrota de K-9), **no** se abre `openRouteChoice()` ni se avanza a Sector 7 en campaña; se transita a la máquina de estados del desenlace (§4).
- Al completar el desenlace en `CAMPAIGN_COMPLETED`, se habilita el acceso opcional al modo infinito partiendo de la campaña completada.

### 3.2 Corrección de rotación de jefes en modo infinito

En `expeditionMode === 'endless'`, la regla de aparición se mantiene en `sector === 2 || sector === 4 || sector === 6 || (sector >= 9 && sector % 3 === 0)` (`src/fracture/simulation.ts:4607`), pero la selección de jefe **debe corregirse** para incluir los tres jefes en ciclo de módulo 3:

```ts
// Contrato objetivo para sector >= 9 && sector % 3 === 0 (slot = ((sector / 3) - 3) % 3)
// slot 0 (S9, S18, …)  -> 'dredger_mk3'
// slot 1 (S12, S21, …) -> 'slag_sovereign'
// slot 2 (S15, S24, …) -> 'voltaic_guardian'
```

*(O cualquier permutación explícita de 3 elementos que garantice que `dredger_mk3`, `slag_sovereign` y `voltaic_guardian` aparecen exactamente una vez cada 9 sectores a partir de S9, con escalado de HP por sector.)*

---

## 4. Máquina de estados del desenlace de campaña

La derrota de K-9 (`voltaic_guardian`) **NO** equivale a finalizar la campaña. Se prohíbe emitir `campaignVictory` o incrementar `campaignWins` en `simulation.ts:5237-5242`.

### 4.1 Estados y transiciones obligatorias

```
CAMPAIGN_RUNNING
   │  (HP de voltaic_guardian <= 0 en campaña, sector === 6)
   ▼
K9_DEFEATED
   │  (pausa de combate, desactiva daño/oleadas, registra k9KeyAcquired + bossDefeated)
   ▼
FINAL_CONVERSATION
   │  (presentación de registro del cierre si no visto + conversación con Ilan;
   │   duración personal según ilanMemoryLevel: 'full' | 'faded', instrucciones técnicas SIEMPRE completas)
   ▼
CONFESS_OR_REMAIN_SILENT
   │  (elección relacional pura: confessedToIlan = true | false;
   │   CERO cambios en tiempo, recursos, evacuaciones, chatarra o reputación)
   ▼
OPEN_OR_SEAL
   │  (elección física binaria irreversible: finalGateChoice = 'open' | 'seal';
   │   NO permite saltarse CONFESS_OR_REMAIN_SILENT; NO existe 3ª opción)
   ▼
ENDING_SCENE
   │  (escena ilustrada en canvas + secuencia de audio sintetizado correspondiente a
   │   open_confess | open_silent | seal_confess | seal_silent, mostrando estado físico real
   │   de bomba/válvula y evacuación)
   ▼
EPILOGUE
   │  (epílogo común único: Sora y Vela reparando una radio;
   │   variación de diálogo según confessedToIlan, sin perdón automático ni influencia de facción)
   ▼
CAMPAIGN_COMPLETED
      (único punto autorizado para emitir `campaignVictory`, incrementar `campaignWins`,
       fijar `phase = 'VICTORY'` y habilitar el modo infinito)
```

### 4.2 Contrato de eventos y flags por estado

| Transición | Evento / Acción | Qué **SÍ** se escribe | Qué **NO** se escribe todavía |
|---|---|---|---|
| `CAMPAIGN_RUNNING → K9_DEFEATED` | `bossDefeated` (`bossKind: 'voltaic_guardian'`), nuevo estado/subfase `campaignFinaleStage: 'K9_DEFEATED'` | `k9_defeated` / `salt_master_archive` (acceso al registro), bloqueo de daño de oleada, congelación de marcador de combate. | `campaignVictory`, `campaignWins`, `warden_opened`, `finalGateChoice`, `chapter_6` cerrado. |
| `K9_DEFEATED → FINAL_CONVERSATION` | Apertura de la escena final en HUD/overlay dedicado (web y móvil). | `chapter4Seen` / `truthRevealedToSora` (si no vistos antes), `chapter5Seen`. | `campaignVictory`, `warden_opened`. |
| `FINAL_CONVERSATION → CONFESS_OR_REMAIN_SILENT` | `resolveConfessionChoice(progress, boolean)` | `confessedToIlan` (`true \| false`). | **Ningún** delta numérico en `evacuationProgress`, `scrap`, `score`, `timer`, `factionReputation`, `valveStatus`, `ilanMemoryLevel`. |
| `CONFESS_OR_REMAIN_SILENT → OPEN_OR_SEAL` | `resolveFinalGateChoice(progress, 'open' \| 'seal')` | `finalGateChoice` (`'open' \| 'seal'`); `warden_opened` **solo** si `'open'`; `line_sealed` (flag nuevo opcional o equivalente explícito) **solo** si `'seal'`. | `campaignVictory` (aún faltan escena y epílogo). |
| `OPEN_OR_SEAL → ENDING_SCENE` | Reproducción de `EndingSceneCanvas` + `audio.playEndingSequence(choice)` (y equivalente móvil). | `endingKey` derivado (`open_confess`, `open_silent`, `seal_confess`, `seal_silent`). | `campaignVictory`. |
| `ENDING_SCENE → EPILOGUE` | `markCanonSceneSeen(progress, 'common_epilogue')` al cerrar la escena. | `commonEpilogueSeen: true`. | No se muestra elección por facción dominante. |
| `EPILOGUE → CAMPAIGN_COMPLETED` | Confirmación del epílogo por el jugador (`completeCampaignFinale()`). | Emite `campaignVictory`, incrementa `campaignWins` (+1), `runsCompleted` (+1), cierra `chapter_6`, pasa `phase` a `'VICTORY'`, ofrece repetir campaña o modo infinito. | — |

**Guardas contra estados corruptos o interrumpidos:**
- Si el jugador recarga o cierra la app entre `K9_DEFEATED` y `CAMPAIGN_COMPLETED`, `NarrativeState` persiste `finaleStage` (o se deduce de `confessedToIlan` / `finalGateChoice` / `commonEpilogueSeen`) para reanudar exactamente en el paso pendiente sin perder ni duplicar `campaignWins`.
- Ningún evento `bossDefeated` en modo `endless` dispara la máquina de desenlace ni emite `campaignVictory`.

---

## 5. Operaciones (7 en 2 categorías) y matriz unificada de 6 capítulos ↔ 4 episodios

### 5.1 Modelo de operaciones (3 base + 4 exclusivas de facción = 7 total)

Se conservan los 7 IDs existentes (`src/fracture/types.ts:146-153`, `src/fracture/narrative.ts:117-216`) y **se preservan intactos** `activeOperationId`, `operationStepProgress` y `completedOperationIds` de partidas anteriores. Se añade explícitamente el discriminador funcional `category`:

| Categoría funcional | ID | Bioma | Contacto | Facción | Pasos actuales | Regla de disponibilidad |
|---|---|---|---|---|---|---|
| **`story_core`** (Base / Reconocimiento de ruta — 3) | `op_last_convoy` | `patio_ocre` | `maren` | `iron_nomads` | `resolve_event` (1), `interact_prop` (1), `clear_wave` (1) | Disponible desde el inicio (sin requisito de reputación). |
| **`story_core`** | `op_unsigned_fire` | `fundicion_ceniza` | `brask` | `salvagers_union` | `enter_foundry` (1), `interact_relays` (2), `face_sovereign` (1) | Disponible al alcanzar o desbloquear Fundición / cap. 2 resuelto (mantiene acceso si ya estaba en progreso/completada). |
| **`story_core`** | `op_salt_echo` | `salar_industrial` | `kael` | `remnants` | `enter_salt` (1), `scan_beacon` (1), `resolve_or_boss` (1) | Disponible al alcanzar Salar / cap. 4 visto (mantiene acceso si ya estaba en progreso/completada). |
| **`faction_exclusive`** (Exclusivas de facción — 4) | `op_dir_lockdown` | `patio_ocre` | `kael` | `directorate` | `resolve_event` (1), `interact_prop` (1) | Requiere standing `!= 'hostile'` con `directorate` y al menos cap. 1 superado (o reputación `>= 10`). **Siempre** accesible si ya está iniciada o completada. |
| **`faction_exclusive`** | `op_nom_convoy_corridor` | `patio_ocre` | `maren` | `iron_nomads` | `escort_evac` (1), `clear_wave` (1) | Requiere standing `!= 'hostile'` con `iron_nomads` y al menos cap. 1 superado (o reputación `>= 10`). |
| **`faction_exclusive`** | `op_sal_bypass_rig` | `fundicion_ceniza` | `brask` | `salvagers_union` | `enter_foundry` (1), `survive_discharge` (1) | Requiere standing `!= 'hostile'` con `salvagers_union` y cap. 2 resuelto / entrada a Fundición. |
| **`faction_exclusive`** | `op_rem_signal_ledger` | `salar_industrial` | `sora` | `remnants` | `recover_fragment` (2), `scan_beacon` (1) | Requiere standing `!= 'hostile'` con `remnants` y cap. 3/4 alcanzado. |

**Regla de oro:** completar cualquiera de las 7 operaciones otorga recompensas materiales (`rewardScrap`, `rewardRelic`, `rewardFlags`, ajuste de territorio/evacuación en `FR11`), pero **NUNCA desbloquea ni adelanta capítulos de la historia principal**.

### 5.2 Matriz unificada: 6 capítulos (historia) ↔ 4 episodios (radio)

Los **6 capítulos** representan hitos canónicos irreversibles de la historia principal. Los **4 episodios** organizan su presentación no bloqueante por radio (antes de salir y al regresar).

| Episodio (radio) | Capítulos cubiertos | Intriga (antes de salir) | Descubrimiento (en expedición) | Revelación (hito canónico único) | Anticipación (al regresar) | Eventos que **NO** pueden avanzar este bloque |
|---|---|---|---|---|---|---|
| **Ep. 1 — La voz rota** | **Cap. 1** (*La voz*) | Sora pregunta por la interferencia en el canal de Vela (Vela niega que sea Ilan). | Recuperar `frag_static_echo` o `frag_squad_callsign` en Patio Ocre. | Confirmar que la voz en el transpondedor es la de Ilan y el fragmento es incompleto (`«Vela… [ruido]… la puerta»`). | Pregunta abierta `q_who_is_calling` → introduce la negociación de acceso al Salar. | Derrotas en oleada 1–2, repetir Patio Ocre, `op_last_convoy`, `op_dir_lockdown`, `op_nom_convoy_corridor`. |
| **Ep. 2 — El precio del paso** | **Cap. 2** (*La ruta — El precio*) + **Cap. 3** (*El horno*) | Maren plantea el trato de la válvula; Sora advierte que su madre opera la bomba. | Encontrar `valve_pump` (S2 Patio Ocre) y entrar en Fundición Ceniza (`frag_foundry_stamp`). | **Cap. 2→3** solo al decidir explícitamente la válvula (`resolveValveChoice('dismantle' \| 'detour')` o completar `valveDismantled` en partida cuando `valveStatus === 'pending'`). En Fundición se revela que los filtros/raciones mantienen vivo a Ilan y que Kael lo sabía. | Pregunta abierta `q_foundry_supplies` → introduce qué oculta el registro de K-9 en el Salar. | `gameOver`, `waveStarted >= 2`, `storyPropScanned/Destroyed`, `sectorEventResolved`, `op_unsigned_fire`, `op_sal_bypass_rig`, alcanzar `logs.length >= 4`. |
| **Ep. 3 — El registro del cierre** | **Cap. 4** (*El registro*) + **Cap. 5** (*La llave*) | Radio avisa de interferencias del Salar y del pulso periódico que se corta a mano. | Entrar en Salar Industrial, recuperar `frag_full_warning`, escanear baliza de aviso. | **Cap. 4** al ver el registro del cierre en `K-9`/Archivo (Sora conoce la mentira y reacciona según `valveStatus` del cap. 2). **Cap. 5** al oír el mensaje completo (*«no dejes que nadie abra la puerta»*) y hablar con Ilan. | Pregunta abierta `q_full_signal` → prepara la descarga final inminente. | `resolvedDilemmas >= 3`, repetir Fundición, `op_salt_echo`, `op_rem_signal_ledger`, `bossDefeated` repetidos de `dredger_mk3`/`slag_sovereign`. |
| **Ep. 4 — El turno** | **Cap. 6** (*El turno*) | Aviso de última descarga: esperar ya no es viable. | Derrota de `voltaic_guardian` (`K9_DEFEATED`) y obtención de la llave de K-9. | Secuencia completa de §4: `CONFESS_OR_REMAIN_SILENT → OPEN_OR_SEAL → ENDING_SCENE → EPILOGUE`. | Pregunta abierta `q_after_the_turn` (solo tras `CAMPAIGN_COMPLETED`). | Entrar a `salar_industrial` sin cap. 4/5, `bossDefeated` de K-9 en modo `endless`. |

**Invariantes de progresión única:**
1. Una **derrota (`gameOver`)** solo puede activar `lastRunAnticipationReady = true` y mostrar un brief de radio contextual sobre la **pregunta abierta actual**, **sin** incrementar `unlockedChapters` ni saltar de episodio.
2. Una **expedición repetida** en un bioma ya completado puede otorgar chatarra, reliquias, evacuación y progreso de operaciones, pero **nunca** avanza `unlockedChapters` ni `episodeNumber`.
3. Una **operación opcional** (de las 7) **nunca** invoca `unlockChapter(...)`.
4. Si en el Archivo el jugador eligió `'detour'` (`valveStatus === 'intact'`, `detourTaken === true`), el `valve_pump` en Patio Ocre debe aparecer bloqueado/sellado (o desactivar la interacción de desmontaje) para impedir contradicción entre Archivo y partida.

---

## 6. Contrato de replay `FR11` (`v11`) y migraciones sin pérdidas

### 6.1 Cabecera territorial y operativa congelada (`FR11`)

La reproducción determinista (`ReplayPlayer.verify` y visualización de replays/fantasmas) y el cálculo de `finalHash` **dependen exclusivamente** de los datos grabados en la cabecera del replay `FR11`, **nunca** del `NarrativeState` o progreso actual del jugador.

Campos obligatorios de la cabecera `FR11` (`src/fracture/replay.ts:65-88`, `119-133`, `292-300`):

```ts
export interface ReplayFactionTerritoryV11 {
  standings: {
    directorate: FactionStanding;
    iron_nomads: FactionStanding;
    salvagers_union: FactionStanding;
    remnants: FactionStanding;
  };
  valveRemovedAtStart: boolean;
  delayedRouteAtStart: boolean;
  activeOperationId: OperationId | null;
  evacuationBonus: number; // entero [0..20]
  /** NUEVO OBLIGATORIO EN EL CONTRATO FR11: congela los fragmentos al inicio de la partida. */
  transponderFragmentsAtStart: TransponderFragmentId[]; // ordenado canónicamente, sin duplicados
}
```

**Requerimientos adicionales de determinismo:**
1. `BootstrapSnapshotMetadata` y `SAVED_REPLAY_ENTRY_SCHEMA_V5` (renombrar/alias interno a `V11`) deben transportar `transponderFragmentsAtStart` y pasarlo a `sim.resetRun(...)` durante grabación **y** reproducción/verificación.
2. `FractureDomainSnapshot` (`src/fracture/simulation.ts:271-285`) debe incluir `fragments: string[]` (copia ordenada de `this.recoveredFragments`) y serializar `territory.s` como tupla ordenada `[directorate, iron_nomads, salvagers_union, remnants]` en vez de un objeto con orden de claves implícito.
3. Los bits de entrada `CompactInputFrame.b` mantienen `BTN_INTERACT = 1 << 7` (`0..255`, `src/fracture/replay.ts:59, 99`).
4. Las transiciones de `valve_pump`, `discharge`, `evacuationConvoyResolved` y `storyProps` consumen únicamente `this.gameplayRng`, `this.factionTerritory` y el stream `inputs`.
5. Al iniciar una reproducción (`phase === 'REPLAY'`), `progressReducer` sigue ignorando todos los eventos emitidos (cero efectos colaterales sobre el guardado del jugador).
6. Actualizar los comentarios obsoletos `FR5 (v5)` de `src/fracture/replay.ts:116, 621, 884` a `FR11 (v11)`.

### 6.2 Política de legado `FR10` y migraciones sin pérdidas

| Artefacto | Regla de migración / compatibilidad | Pérdida de datos permitida |
|---|---|---|
| **Códigos portables `FR10-` y anteriores (`FR1-`..`FR9-`)** | `importReplayCode` los rechaza explícitamente con `errLegacyVersion` (`src/fracture/replay.ts:641-673`). No son reproducibles ni verificables contra `FR11`. | N/A (rechazo explícito sin corromper lista local). |
| **Replays locales guardados (`v1`–`v10`)** | `parseSavedReplays` (`src/fracture/replay.ts:888-925`) conserva únicamente registros compatibles con el esquema legado (fantasma y borrado), nunca intenta re-simularlos como `v11`. | Cero pérdida de `ghost`/metadatos permitidos; se conserva `REPLAY_STORAGE_KEY`. |
| **Progreso local (`PROGRESS_STORAGE_KEY`)** | `sanitizeNarrativeState` (`src/fracture/narrative.ts:483-655`) debe migrar de forma idempotente: | **CERO pérdida** |
| — Operaciones previas (`op_last_convoy`, `op_unsigned_fire`, `op_salt_echo`) | Se conservan `activeOperationId`, `operationStepProgress` y `completedOperationIds` tal cual; los 4 IDs nuevos se inicializan sin progreso. | Cero |
| — `epilogueFaction` heredado | Se tolera en lectura (marcado `@deprecated`), pero **no** gobierna epílogo ni escenas finales. | Cero (solo lectura pasiva) |
| — `valveStatus` / `detourTaken` / `ilanMemoryLevel` | Si falta en guardado antiguo → `'pending'`, `false`, `'full'`. Si `detourTaken === true` y falta `ilanMemoryLevel` → `'faded'`. | Cero |
| — `finaleStage` (nuevo campo) | Si falta en guardado antiguo: si `commonEpilogueSeen === true` y `finalGateChoice !== null` → `'CAMPAIGN_COMPLETED'`; si `finalGateChoice !== null` → `'ENDING_SCENE'`; si `confessedToIlan !== null` → `'OPEN_OR_SEAL'`; resto → `'CAMPAIGN_RUNNING'`. | Cero |
| — `unlockedChapters` en guardados previos | **No se revocan** capítulos ya desbloqueados en guardados antiguos (migración sin pérdidas); las nuevas reglas de progresión única aplican a futuros avances. | Cero |

---

## 7. Matriz de aceptación: Supervivencia vs. Relación vs. Responsabilidad

Las tres dimensiones deben permanecer **estrictamente ortogonales**. Ninguna variable puede cruzar de columna.

| Dimensión | Variables / Decisiones que pertenecen aquí | Efectos permitidos | Efectos **PROHIBIDOS** |
|---|---|---|---|
| **Supervivencia** (física de la Cuenca y la bomba) | • `finalGateChoice` (`open` \| `seal`)<br>• `valveStatus` (`intact` \| `dismantled`)<br>• `evacuationProgress` (convoyes y alianzas de facción)<br>• Alianzas territoriales (apoyo de ruta, escolta, amortiguación Salvagers) | • `open` = Ilan sale + descarga completa alcanza la Cuenca (nunca salva a todos).<br>• `seal` = carga destruye la línea + último rebote débil + Ilan muere.<br>• `valveStatus === 'intact'` = absorbe el rebote al sellar y amortigua parcialmente al abrir.<br>• `valveStatus === 'dismantled'` = bomba expuesta al impacto completo al abrir o al rebote al sellar.<br>• `evacuationProgress` = reduce población expuesta en la Cuenca. | • **No** puede modificarse por `confessedToIlan`.<br>• **No** puede modificarse por `detourTaken` / `ilanMemoryLevel`.<br>• **No** puede ofrecer un resultado con cero coste o "final bueno". |
| **Relación** (vínculo Vela ↔ Ilan ↔ Sora) | • `detourTaken` → `ilanMemoryLevel` (`full` \| `faded`)<br>• `confessedToIlan` (`true` \| `false`)<br>• Reacción de Sora en cap. 4 y epílogo común | • `detourTaken` recorta recuerdos compartidos y extensión de la charla personal con Ilan.<br>• `confessedToIlan` cambia la reacción personal de Ilan en los 4 desenlaces y la pregunta de Sora en el epílogo común. | • **No** puede alterar instrucciones técnicas de Ilan.<br>• **No** puede alterar tiempo de descarga, chatarra, puntuación, reputación ni `evacuationProgress`.<br>• **No** puede conceder perdón automático ni premiar la confesión como "opción óptima". |
| **Responsabilidad** (memoria moral del acto de Vela) | • Cierre manual de hace un año (`chapter_4` / registro de K-9)<br>• Trato de la válvula (`chapter_2`) frente al cierre original<br>• Elección `open` \| `seal` diferenciada del cierre original | • El juego muestra los hechos y sus consecuencias sin discursos explicativos.<br>• Sora contrasta tácitamente el cap. 2 con el cap. 4.<br>• El epílogo refleja el silencio o la disposición a hablar de Vela. | • **No** debe confundir el cierre reversible de hace un año con el sellado irreversible final.<br>• **No** debe presentar `open` o `seal` (ni un sacrificio de Vela) como moralmente correcto. |

### 7.1 Pruebas automatizadas exigidas por invariante canónico

| ID Invariante | Regla canónica verificable | Test automatizado requerido en `tests/audit-suite.ts` |
|---|---|---|
| **INV-01** | `open` libera descarga completa (Ilan vivo, nunca salva a todos); `seal` destruye la línea con último rebote (Ilan muere). | Ampliar `CANON-01` / nuevo `FINALE-01`: comprobar flags, `endingKey`, textos/claves i18n y ausencia de tercera salida o de `warden_opened` en rama `seal`. |
| **INV-02** | La válvula afecta la exposición de la bomba en **ambas** ramas finales (`open` y `seal`) y no detiene por sí sola una descarga completa. | `FINALE-01` + `P0P1P2-01`: verificar matriz 2×2 `(open \| seal) × (intact \| dismantled)` en el cálculo de estado físico de la bomba y bloqueo del `valve_pump` tras elegir `'detour'`. |
| **INV-03** | Evacuaciones y alianzas modifican la población expuesta en la Cuenca, sin producir nunca `0` riesgo al abrir. | `FINALE-01`: comparar `minimal` vs `partial` vs `broad` en `getEvacuationLevel()` y confirmar que en `open` siempre existe coste en la Cuenca. |
| **INV-04** | El desvío del cap. 2 (`detourTaken`) solo degrada recuerdos personales de Ilan (`ilanMemoryLevel: 'faded'`), nunca sus instrucciones técnicas ni cifras de supervivencia. | `CANON-01`: comparar dos estados idénticos con `detourTaken: false` vs `true` y verificar igualdad exacta de `evacuationProgress`, `valveStatus` (si no desmontada) y disponibilidad completa de instrucciones técnicas. |
| **INV-05** | Confesar o callar (`confessedToIlan`) solo cambia la reacción personal/epílogo, nunca cifras de supervivencia, tiempo, recursos ni reputación. | `CANON-01`: afirmar igualdad profunda de `scrap`, `bestScore`, `factionReputation`, `evacuationProgress`, `valveStatus`, `ilanMemoryLevel` antes y después de `resolveConfessionChoice(p, true)` vs `(p, false)`. |
| **INV-06** | Ningún desenlace está marcado como "correcto" ni concede perdón automático; el epílogo común nunca depende de facción dominante. | `FINALE-01` + validación i18n: asegurar que los 4 desenlaces existen, carecen de etiqueta/flag `best/good/true`, y que cambiar `factionReputation` no altera el `endingKey` ni el epílogo común. |
| **INV-07** | Derrotar a K-9 transiciona a `K9_DEFEATED` y **no** emite `campaignVictory` hasta `CAMPAIGN_COMPLETED`. | Nuevo `FINALE-01`: simular muerte de `voltaic_guardian` en campaña S6, afirmar `phase !== 'VICTORY'`, `campaignWins === 0`, luego recorrer los 6 estados hasta `CAMPAIGN_COMPLETED` y verificar emisión única de `campaignVictory` (`campaignWins === 1`). |
| **INV-08** | Capítulos 1–6 y episodios 1–4 no se adelantan por derrotas, repeticiones u operaciones opcionales. | Actualizar `CANON-01` (corrige aserción obsoleta de `chapter_2` en derrota): verificar que `gameOver`, `waveStarted`, `storyPropScanned`, `sectorEventResolved`, `logs.length >= 4`, `resolvedDilemmas >= 3` y las 7 operaciones dejan intacto `unlockedChapters`. |
| **INV-09** | `FR11` reproduce y verifica hashes idénticos aunque el progreso del jugador cambie tras grabar la partida (incluidos `transponderFragmentsAtStart`). | Ampliar `P0P1P2-01` / `FR11-01`: grabar replay con un subconjunto de fragmentos y territorio, mutar el progreso del jugador, re-simular desde cabecera `FR11` y exigir `verified === true` y `finalHash` idéntico. Comprobar rechazo explícito de `FR10-`. |
| **INV-10** | Rotación de jefes en modo infinito incluye los 3 jefes (`dredger_mk3`, `slag_sovereign`, `voltaic_guardian`). | Nuevo test en `P0P1P2-01`: consultar `getBossSpecForSector` en `S9`, `S12`, `S15`, `S18` y verificar presencia de los tres `BossKind`. |
| **INV-11** | Las 7 operaciones se dividen en `story_core` (3) y `faction_exclusive` (4) preservando progreso anterior y respetando gating de standing. | Ampliar `OPS-01`: verificar conteo 3+4=7, migración de progreso con los 3 IDs base, y comportamiento de `isFactionOperationUnlocked` para facciones `hostile` vs `neutral/allied`. |

---

## 8. Plan de ejecución en 5 bloques verticales (solo P0 + P1 + P2)

Cada bloque debe entregarse con `npm run build` (`compile_applet`), `tsc --noEmit` (`lint_applet`) y `npm test` en verde antes de pasar al siguiente.

| Bloque | Entregables principales | Dependencias | Criterios de aceptación | Pruebas obligatorias |
|---|---|---|---|---|
| **Bloque 1 — Contrato de campaña, jefes y cabecera `FR11`** | • Rotación de 3 jefes en infinito (`simulation.ts:4610-4654`).<br>• `transponderFragmentsAtStart` en `TERRITORY_SCHEMA`, `BootstrapSnapshotMetadata` y `FractureDomainSnapshot` (`replay.ts`, `simulation.ts`, `apps/mobile/App.tsx`).<br>• Orden canónico de `standings` en hash.<br>• Limpieza de comentarios `FR5` → `FR11`.<br>• Aislamiento de `DEFAULT_VALVE_FACTION_ID` como valor provisional documentado. | Ninguna | • S1–2/S3–4/S5–6 y S9/S12/S15 verifican jefes.<br>• Replays `FR11` reproducen idéntico al mutar el progreso externo.<br>• `FR10-` rechazado limpiamente. | `INV-09`, `INV-10`, `F-01..F-15` |
| **Bloque 2 — Progresión narrativa única (6 cap. ↔ 4 ep.) y 7 operaciones** | • Eliminar desbloqueos automáticos de capítulo en `gameOver`, `advanceOpStep`, `waveStarted`, `storyProp*`, `sectorEventResolved`, `fragmentRecovered`, `logs.length >= 4`, `resolvedDilemmas >= 3` (`narrative.ts`).<br>• Añadir `category: 'story_core' \| 'faction_exclusive'` a `OPERATION_CATALOG` y lógica real en `isFactionOperationUnlocked`.<br>• Bloquear interacción de desmontaje de `valve_pump` si `detourTaken === true`.<br>• Migración sin pérdidas de `NarrativeState` previo. | Bloque 1 | • Derrotas, repeticiones y ops opcionales nunca adelantan capítulos.<br>• Las 3 ops base + 4 exclusivas conservan progreso heredado.<br>• Consistencia estricta entre Archivo y `valve_pump`. | `INV-04`, `INV-08`, `INV-11`, `NARR-01`, `OPS-01` |
| **Bloque 3 — Máquina de estados del desenlace (`K9_DEFEATED → CAMPAIGN_COMPLETED`)** | • Separar muerte de K-9 de `campaignVictory` (`simulation.ts:5237-5242`).<br>• Persistir `finaleStage` en `NarrativeState` con migración segura.<br>• Reordenar flujo en `CanonScenesPanel.tsx` y `App.tsx` (web) + `PlayScreen.tsx`/`GarageScreen.tsx` (móvil): `K9_DEFEATED → FINAL_CONVERSATION → CONFESS_OR_REMAIN_SILENT → OPEN_OR_SEAL → ENDING_SCENE → EPILOGUE → CAMPAIGN_COMPLETED`.<br>• Emitir `campaignVictory` y `campaignWins += 1` **solo** en `CAMPAIGN_COMPLETED`. | Bloques 1 y 2 | • Imposible obtener `campaignVictory` sin completar confesión, elección física, escena y epílogo.<br>• `warden_opened` solo en rama `open`.<br>• Recargar a mitad del desenlace reanuda el estado exacto. | `INV-01`, `INV-02`, `INV-03`, `INV-05`, `INV-06`, `INV-07` |
| **Bloque 4 — Escenas, audio, HUD compacto y localización** | • Revisar paridad de textos `es`/`gl`/`en` (corregir mezcla `Fundición Cinza`/`Ceniza` en `i18n.ts`).<br>• Asegurar que `EndingSceneCanvas`, `K9DiagnosticTerminal`, `RadioTransmissionBanner` y HUD del transpondedor reflejan estados reales de `valveStatus`, `evacuationProgress`, `ilanMemoryLevel` y `confessedToIlan` sin spoilers ni menciones a canon abierto.<br>• Paridad de flujo de desenlace en `apps/mobile` (vista nativa/equivalente para escenas y audio de cierre). | Bloque 3 | • Cero etiquetas de "final bueno/correcto".<br>• Cero contradicciones en textos de facción de válvula, Kael, K-9 o resto de escuadra.<br>• Controles táctiles y HUD de transpondedor legibles en desktop y móvil. | Verificación visual manual + paridad `i18n` en `audit-suite.ts` |
| **Bloque 5 — Fase de acabado y validación de producto** | • Revisar duración de run, diálogos redundantes, equilibrio territorial de facciones y legibilidad de combate (especialmente durante `discharge` en Fundición/Salar y `valve_pump` en S2).<br>• Recorrer campaña completa desktop + móvil, probar migraciones de guardados `v1..v10` y compatibilidad `FR10` → `FR11`.<br>• Ejecutar las 3 pruebas con participantes ciegos (§9). | Bloques 1–4 | • Todos los KPIs de acabado aprobados.<br>• Resultado documentado de las 3 pruebas ciegas sin regresiones en invariantes. | Suite completa + checklist de QA §9 |

### 8.1 Definition of Done (DoD) global

1. Los 11 invariantes (`INV-01`..`INV-11`) pasan en `npm test` sin omitir ni debilitar pruebas heredadas.
2. `compile_applet` (`npm run build`) y `lint_applet` (`tsc --noEmit`) completan con 0 errores.
3. Cero uso de `any` en código nuevo o modificado; determinismo e aislamiento de RNG verificados por test.
4. Ninguna cuestión de canon abierta (§2.2) ha sido inventada ni presentada como hecho definitivo.
5. Guardados de versiones previas migran sin pérdidas y códigos `FR10-` fallan con mensaje claro sin alterar replays `FR11`.
6. Campaña completa recorrida de principio a fin (`S1 → S6 → K9_DEFEATED → … → CAMPAIGN_COMPLETED → Endless`) con los 4 desenlaces verificados.

---

## 9. Validación de producto (3 pruebas ciegas) y checklist de acabado

### 9.1 Tres pruebas con participantes ciegos (sin explicarles el giro ni el diseño)

1. **Comprensión (reglas físicas y cronología)**
   - *Material:* capítulos 2 y 4 seguidos (o partida hasta `K9_DEFEATED`) + pantalla de `K9DiagnosticTerminal`.
   - *Preguntas:* (a) ¿Qué hizo Vela hace un año? (b) ¿En qué se diferencia aquello de sellar la línea al final? (c) ¿Qué protege la válvula secundaria y qué no puede detener?
   - *Criterio de éxito:* el participante distingue claramente cierre previo vs. sellado irreversible y comprende que la válvula nunca sustituye el trabajo manual de Ilan ni salva a todos si se abre.

2. **Dilema (simetría y ausencia de "final correcto")**
   - *Material:* escenas `CONFESS_OR_REMAIN_SILENT` y `OPEN_OR_SEAL` antes de pulsar.
   - *Preguntas:* (a) ¿Qué ganas y qué pierdes en cada combinación? (b) ¿Crees que el juego te empuja hacia una opción "buena"? (c) ¿Qué relación ves entre decidir la válvula en el cap. 2 y el cierre del cap. 4?
   - *Criterio de éxito:* el participante identifica el paralelismo cap. 2 ↔ cap. 4 sin que ningún personaje lo explique y percibe costes reales en todas las opciones.

3. **Impacto emocional (coste de la confesión y epílogo común)**
   - *Material:* desenlace elegido + epílogo común (Sora y Vela reparando la radio).
   - *Preguntas:* (a) ¿Sentiste que confesar o callar cambió algo que importara? (b) ¿Crees que el juego perdona automáticamente a Vela? (c) ¿Te quedaste con ganas de saber qué habría pasado con la otra decisión?
   - *Criterio de éxito:* el participante describe un cambio genuino en la relación con Ilan/Sora y percibe ambigüedad moral sin absolución automática.

### 9.2 Checklist de fase de acabado (Bloque 5)

- **Duración de run:** medir campaña completa (S1–S6) en `campaign` para asegurar ritmo ágil sin relleno entre sectores.
- **Diálogos redundantes:** podar repeticiones entre brief de radio (`RadioTransmissionBanner`), logs desbloqueados y escenas canónicas (`CanonScenesPanel`).
- **Equilibrio de facciones:** verificar que alianzas/hostilidades se sienten en partida (escoltas, intensidad de descargas, velocidad de escaneo) sin bloquear el acceso a la historia principal.
- **Legibilidad en combate:** validar contraste visual de `valve_pump` (anillo de interacción mantenida 1.2 s), telegrafiado de `discharge` (`warning → surge → interrupted`) y HUD compacto del transpondedor.
- **Campaña completa desktop + móvil:** verificar flujo S1–S6 + 4 desenlaces + transición a modo infinito (en móvil requiere instalar `apps/mobile/node_modules` fuera de este entorno restringido).
- **Migraciones y compatibilidad:** probar carga de guardados sin `narrative`, con las 3 ops base antiguas, con `epilogueFaction` heredado y con replays `FR10-` / `FR11-`.
