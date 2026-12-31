# FRACTURE — Biblias narrativas internas

Documento de referencia para mantener coherencia de tono, personajes, facciones, entorno y progresión narrativa en gallego (`gl`, por defecto) e inglés (`en`).

---

## 1. World Bible

- **El escenario:** El valle industrial de **A Fractura**, dividido en tres cuencas conectadas por corredores de transporte:
  - **Patio Ocre:** antigua explanada logística de hormigón solarizado. Sus manifiestos presentan fechas posteriores a la evacuación oficial.
  - **Fundición Cinza:** complejo siderúrgico de basalto oscuro cuyos altos hornos siguen forjando blindaje contra descargas voltaicas.
  - **Salar Industrial:** cuenca mineral helada donde un relé subterráneo repite una onda portadora anterior al colapso.
- **El acontecimiento histórico:** Hace décadas se declaró una evacuación repentina conocida como *La Fractura*. En realidad, el complejo activó un protocolo de cuarentena interna para detener una reacción industrial en cadena.
- **Lectura ambiental:** Cada sector muestra rastros físicos del pasado: chasis de convoy abandonados (`abandoned_wreck`), antenas/relés activos (`signal_relay`), balizas de aviso (`warning_beacon`) y contenedores de caja negra (`black_box_cache`).

---

## 2. Narrative Bible — Arco *The Last Signal*

- **Misterio central:** *¿Quién mantiene encendidas las instalaciones automatizadas del valle y por qué siguen devorando cada convoy que se acerca?*
- **Estructura en 6 capítulos persistentes** (no se reinicia al repetir expediciones):
  1. **Eco no Patio / Echo in the Yard:** primera entrada y manifiesto imposible (`04-B`).
  2. **Tráfico na Ruta / Traffic on the Route:** primer contacto con facciones y operación *El Último Convoy*.
  3. **O Forno Esperto / The Awake Furnace:** hallazgos en *Fundición Cinza* y operación *Fuego sin Firma*.
  4. **A Frecuencia Fantasma / The Ghost Frequency:** onda del *Salar Industrial* y operación *Ecos bajo el Sal*.
  5. **Quen Garda a Chave / Keeper of the Key:** confesión del comandante de la fundición y dilemas clave.
  6. **A Fractura Real / The Real Fracture:** apertura del archivo maestro de `K-9` y epílogo según la facción dominante.

---

## 3. Character Bible

| Personaje | Rol | Personalidad y voz | Función narrativa |
|---|---|---|---|
| **Vela** | Protagonista | Escolta veterana reconvertida en recuperadora. Pragmática, obstinada. | Lleva un transpondedor incompleto de su escuadra perdida. |
| **Sora** | Operadora de radio | Concisa, táctica, atenta a tiempos y rutas. | Coordina las expediciones y anuncia pasos de operación. |
| **Brask** | Técnico de taller | Irónico, obsesionado con la maquinaria y la chatarra útil. | Comenta reliquias recuperadas, planos y desbloqueos. |
| **Maren** | Contacto de facción | Diplomática fría, mide cada favor. | Reacciona según la reputación y las `worldFlags` activas. |
| **Kael** | Piloto veterano | Escéptico, habla desde cicatrices de antiguas rutas. | Advierte sobre convoyes, balizas y riesgos del entorno. |
| **O Custodio / The Custodian** | Antagonista recurrente | Metódico, cree que la cuarentena es el único orden posible. | Interviene ante jefes, relés rotos y rupturas del selo. |
| **Núcleo Dragador Mk-III** | Jefe (*Patio Ocre*) | Máquina autónoma ejecutando una evacuación caducada. | Guarda la caja negra de la escuadra de Vela. |
| **Soberano de Escoria Mk-V** | Jefe (*Fundición Cinza*) | Capataz rebelde con ejército industrial propio. | Advierte que su blindaje era contra el Salar, no los nómadas. |
| **Gardiá Voltaica K-9** | Jefe (*Salar Industrial*) | Centinela de cuarentena de fría lógica matemática. | Custodia el archivo maestro de *La Fractura*. |

---

## 4. Faction Bible

| Facción | Filosofía | Interés principal | Contradicción / costo moral |
|---|---|---|---|
| **The Directorate** | Orden y control | Sellar instalaciones y monopolizar la energía. | Sacrifica asentamientos enteros para contener el riesgo. |
| **Iron Nomads** | Libertad y supervivencia | Mantener abiertos los corredores comerciales. | Cobra peajes duros y desmonta barreras de seguridad. |
| **Salvagers Union** | Recuperación tecnológica | Extraer núcleos, armas y planos antes de que se pierdan. | Despierta máquinas peligrosas por ambición. |
| **The Remnants** | Preservación | Custodiar la memoria intacta de la civilización previa. | Prefiere perder vidas actuales antes que alterar ruinas. |

---

## 5. Expedition Narrative Design & Reliquias

- **3 Operaciones narrativas iniciales** (seleccionables antes de salir, bloqueadas en partida):
  - `op_last_convoy` (*El Último Convoy*): evento de sector → caja negra / resto → supervivencia de oleada. Reliquia: `black_box`.
  - `op_unsigned_fire` (*Fuego sin Firma*): llegar a *Fundición Cinza* → sabotear 2 relés/props → derrotar o enfrentar al Soberano. Reliquia: `industrial_blueprint`.
  - `op_salt_echo` (*Ecos bajo el Sal*): llegar a *Salar Industrial* → escanear baliza/prop → resolver evento o vencer jefe. Reliquia: `experimental_core`.
- **Reliquias persistentes:** `experimental_core`, `military_log`, `industrial_blueprint`, `black_box`, `unknown_tech`. Cada una otorga información del Archivo, una recompensa única de chatarra y una reacción de radio (sin ser obligatorias para ganar la campaña).
- **Consecuencias persistentes (`worldFlags`):** `convoy_disrupted`, `foundry_sabotaged`, `salt_beacon_decoded`, `dredger_cleared`, `sovereign_fallen`, `warden_opened`, `trusted_contact`. Alteran el tono de Maren/Sora/Custodio y la memoria visible del Archivo.

---

## 6. Dialogue Trigger Table

| Evento de simulación | Voz | Efecto narrativo |
|---|---|---|
| `storyPropScanned` | `kael` / `brask` | Pista del entorno, avance de operación, posible reliquia. |
| `storyPropDestroyed` | `custodian` / `brask` | Reacción al sabotaje, avance de operación, marca `worldFlag`. |
| `relicRecovered` | `brask` | Comenta la tecnología recuperada y su utilidad en el Archivo. |
| `sectorEventResolved` | `maren` / `sora` | Afecta a `convoy_disrupted` y avanza *El Último Convoy*. |
| `bossPhase` (`count: 1`) | Jefe correspondiente | Transmisión previa con carácter propio. |
| `bossDefeated` | Jefe correspondiente | Revelación narrativa, caja negra, dilema y `worldFlag`. |
| `campaignVictory` | `vela` | Epílogo variable según la facción dominante. |
