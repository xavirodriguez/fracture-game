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
                desc: 'Flanquea en grupo para castigar quedarse quieto. Ideal barrerlo con el Cañón rotativo o en derrape.',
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
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">03. Riesgo, recompensa y cadenas</h2>
          <ul className="space-y-2.5 text-sm text-[#a7b0bd] leading-relaxed list-disc pl-5">
            <li>Los barriles reactivos marcados con triángulo ámbar detonan en cadena mediante <span className="font-mono-tabular text-[#eaecef]">computeChainDetonations</span> de <span className="font-mono-tabular text-[#eaecef]">@arcadekernel/gameplay-kit</span>.</li>
            <li>Derrapar con ángulo amplio recarga energía de turbo más rápido (especialmente con el chasis Arponero V-2).</li>
            <li>La chatarra, los kits de reparación y las cargas de turbo son atraídos automáticamente al acercarte.</li>
            <li>Todas las señales críticas combinan forma, movimiento y texto/cifra para no depender únicamente del color.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">04. Móvil y accesibilidad</h2>
          <ul className="space-y-2.5 text-sm text-[#a7b0bd] leading-relaxed list-disc pl-5">
            <li>La cámara aplica zoom adaptativo sincronizado entre Canvas 2D y la iluminación PBR WebGL2 para conservar campo visual en pantallas estrechas.</li>
            <li>Desde el botón <span className="font-mono-tabular text-[#eaecef]">Táctil</span> del HUD o en <span className="font-mono-tabular text-[#eaecef]">Garaje → 07</span> puedes fijar los controles táctiles en Automático, Siempre u Ocultar.</li>
            <li>El ajuste de <span className="font-mono-tabular text-[#eaecef]">Movimiento reducido</span> (persistido localmente y respetando la preferencia del sistema) atenúa sacudidas, destellos y ondas en charcos.</li>
            <li>La geometría de estelas se extrae de forma agnóstica en <span className="font-mono-tabular text-[#eaecef]">src/fracture/trailParity.ts</span> como puente de paridad hacia Skia (<span className="font-mono-tabular text-[#eaecef]">ECE-004</span>).</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
