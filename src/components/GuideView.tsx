export function GuideView() {
  return (
    <div className="flex-1 overflow-y-auto bg-[#141619]">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-10">
        <div className="space-y-1 border-b border-[#2e333c] pb-5">
          <h1 className="font-display text-4xl font-bold text-[#eaecef]">Guía rápida de expedición</h1>
          <p className="text-sm text-[#a7b0bd]">
            Controles de conducción/torreta, lectura de telegrafiados enemigos y reglas tácticas del sector.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">01. Controles</h2>
          <div className="border border-[#2e333c] bg-[#1c1f24] divide-y divide-[#2e333c] text-sm">
            {[
              ['W / S o Flechas arriba/abajo', 'Acelerar, frenar y retroceder (reversa más lenta)'],
              ['A / D o Flechas izq/der', 'Girar el chasis según la velocidad actual'],
              ['Espacio', 'Derrape controlado: libera agarre trasero y recarga turbo'],
              ['Shift', 'Activar turbo: aumenta velocidad y permite embestir enemigos'],
              ['Ratón + clic izquierdo', 'Apuntar y disparar la torreta independientemente del chasis'],
              ['Táctil (stick izq. / der.)', 'Stick izquierdo conduce; stick derecho apunta y dispara automáticamente'],
              ['Botones táctiles', 'DERRAPE y TURBO con seguimiento multitouch independiente'],
              ['P o Escape', 'Pausar o reanudar (pausa automática al perder el foco)'],
              ['M', 'Silenciar o activar audio procedural'],
            ].map(([keys, desc]) => (
              <div key={keys} className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-5 py-3">
                <span className="font-mono-tabular text-xs sm:text-sm text-[#22d3ee] font-medium">{keys}</span>
                <span className="sm:col-span-2 text-[#a7b0bd]">{desc}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">02. Enemigos y señales previas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                name: 'Dron enjambre',
                signal: 'Silueta triangular rápida',
                desc: 'Flanquea en grupo para castigar quedarse quieto. Ideal barrerlo con el Cañón rotativo, Escopeta o en derrape.',
              },
              {
                name: 'Torreta de pivote',
                signal: 'Línea láser punteada ámbar',
                desc: 'Predice tu trayectoria antes de disparar una ráfaga de tres tiros. Usa los búnkeres o rompe su línea con Lanza de arco.',
              },
              {
                name: 'Embestidor hidráulico',
                signal: 'Carril de flechas en el suelo',
                desc: 'Se frena brevemente antes de cargar en línea recta. Esquívalo derrapando para exponer su flanco.',
              },
              {
                name: 'Artillero de escoria',
                signal: 'Anillo expansivo en tierra',
                desc: 'Dispara morteros lentos que obligan a cambiar de trazada y despejar el punto marcado antes del impacto.',
              },
              {
                name: 'Minador de escoria',
                signal: 'Chasis hexagonal · anillo punteado',
                desc: 'Deposita minas de proximidad armadas que detonan al acercarte o al ser alcanzadas por fuego y cadenas de barriles.',
              },
              {
                name: 'Escudo de choque',
                signal: 'Arco frontal metálico grueso',
                desc: 'Desvía disparos frontales estándar. Flanquea hacia su núcleo trasero cian o atravesarlo con Lanza de arco, explosiones o Bobina Tesla.',
              },
            ].map((enemy) => (
              <div key={enemy.name} className="border border-[#2e333c] bg-[#1c1f24] p-5 space-y-2">
                <div className="text-xs font-mono-tabular text-[#f59e0b]">{enemy.signal}</div>
                <h3 className="font-display text-2xl font-bold text-[#eaecef]">{enemy.name}</h3>
                <p className="text-sm text-[#a7b0bd] leading-relaxed">{enemy.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">03. Campaña, biomas y jefes</h2>
          <ul className="space-y-2.5 text-sm text-[#a7b0bd] leading-relaxed list-disc pl-5">
            <li><span className="text-[#eaecef] font-semibold">Campaña de 6 sectores + modo infinito:</span> Sectores 1–2 en <span className="text-[#eaecef]">Patio Ocre</span>, 3–4 en <span className="text-[#eaecef]">Fundición Ceniza</span> y 5–6 en <span className="text-[#eaecef]">Salar Industrial</span>. Al vencer el sector 6 se cierra la campaña con pantalla de victoria y acceso opcional al modo infinito (rotando biomas desde el sector 7).</li>
            <li><span className="text-[#eaecef] font-semibold">Tres jefes de sector:</span> <span className="text-[#f59e0b]">Núcleo Dragador Mk-III</span> (S3), <span className="text-[#f59e0b]">Soberano de Escoria Mk-V</span> (S6, doble láser y 3 nodos débiles destructibles) y <span className="text-[#22d3ee]">Guardiana Voltáica K-9</span> (S9+ en infinito, embestidas rápidas y zonas electrificadas).</li>
            <li><span className="text-[#eaecef] font-semibold">Cinco armas de torreta:</span> Cañón rotativo, Lanza de arco perforante, Mortero de fragmentación, <span className="text-[#eaecef]">Escopeta de escoria</span> (abanico de 5 postas) y <span className="text-[#eaecef]">Bobina Tesla</span> (arco en cadena que ignora escudos frontales).</li>
            <li>Los barriles reactivos marcados con triángulo ámbar detonan en cadena mediante <span className="font-mono-tabular text-[#eaecef]">computeChainDetonations</span> de <span className="font-mono-tabular text-[#eaecef]">@arcadekernel/gameplay-kit</span>.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">04. Tutorial, replays portables y accesibilidad</h2>
          <ul className="space-y-2.5 text-sm text-[#a7b0bd] leading-relaxed list-disc pl-5">
            <li>Desde la pantalla inicial o <span className="font-mono-tabular text-[#eaecef]">Garaje</span> puedes lanzar el <span className="text-[#eaecef]">Tutorial rápido (4 pasos)</span> para practicar conducción, derrape, disparo y cadenas de barriles, con opción de omitir en cualquier momento.</li>
            <li>Cada replay verificado puede exportarse como código portable <span className="font-mono-tabular text-[#22d3ee]">FR1-...</span> con checksum y validación estricta, o compartirse la semilla mediante enlace <span className="font-mono-tabular text-[#eaecef]">?seed=</span>.</li>
            <li>La cámara aplica zoom adaptativo sincronizado entre Canvas 2D y la iluminación PBR WebGL2, y el minimapa táctico se reposiciona automáticamente en pantallas estrechas para no estorbar a los controles táctiles.</li>
            <li>El ajuste de <span className="font-mono-tabular text-[#eaecef]">Movimiento reducido</span> (persistido localmente y respetando la preferencia del sistema) atenúa sacudidas, destellos, blur y ondas en charcos.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
