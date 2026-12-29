export function GuideView() {
  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0F]">
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-8 sm:py-10 space-y-12">
        <div className="space-y-1.5 border-b border-[#2E323C] pb-6">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Guía de expedición
          </h1>
          <p className="text-sm text-[#9296A1]">
            Controles de conducción y torreta, señales previas de enemigos y estructura de campaña.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Controles
          </h2>
          <div className="border-y border-[#2E323C] divide-y divide-[#2E323C] text-sm">
            {[
              ['W / S o Flechas arriba/abajo', 'Acelerar, frenar y retroceder (reversa más lenta)'],
              ['A / D o Flechas izq/der', 'Girar el chasis según la velocidad actual'],
              ['Espacio', 'Derrape controlado: libera agarre trasero y recarga turbo'],
              ['Shift', 'Activar turbo: aumenta velocidad y permite embestir enemigos'],
              ['Ratón + clic izquierdo', 'Apuntar y disparar la torreta independientemente del chasis'],
              ['Táctil (stick izq. / der.)', 'Stick izquierdo conduce; stick derecho apunta y dispara automáticamente'],
              ['Botones táctiles', 'Derrape y Turbo con seguimiento multitouch independiente'],
              ['P o Escape', 'Pausar o reanudar (pausa automática al perder el foco)'],
              ['M', 'Silenciar o activar audio procedural'],
            ].map(([keys, desc]) => (
              <div key={keys} className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-3.5">
                <span className="font-mono-tabular text-xs sm:text-[13px] text-[#F4F3EF] font-bold">
                  {keys}
                </span>
                <span className="sm:col-span-2 text-[#9296A1]">{desc}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Enemigos y señales previas
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 border-t border-[#2E323C] pt-6">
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
                desc: 'Desvía disparos frontales estándar. Flanquea hacia su núcleo trasero o atraviesa su defensa con Lanza de arco, explosiones o Bobina Tesla.',
              },
            ].map((enemy) => (
              <div key={enemy.name} className="border-l-2 border-l-[#FF633D]/70 pl-4 space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#F4F3EF]">{enemy.name}</h3>
                <div className="text-xs font-mono-tabular text-[#E8C15D]">{enemy.signal}</div>
                <p className="text-sm text-[#9296A1] leading-relaxed">{enemy.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Campaña, biomas y jefes
          </h2>
          <ul className="space-y-3 text-sm text-[#9296A1] leading-relaxed list-disc pl-5 marker:text-[#FF633D]">
            <li>
              <span className="text-[#F4F3EF] font-semibold">Campaña de 6 sectores + modo infinito:</span> Sectores 1–2 en{' '}
              <span className="text-[#F4F3EF]">Patio Ocre</span>, 3–4 en{' '}
              <span className="text-[#F4F3EF]">Fundición Ceniza</span> y 5–6 en{' '}
              <span className="text-[#F4F3EF]">Salar Industrial</span>. Al vencer el sector 6 se cierra la campaña con pantalla de victoria y acceso opcional al modo infinito.
            </li>
            <li>
              <span className="text-[#F4F3EF] font-semibold">Tres jefes de sector:</span>{' '}
              <span className="text-[#E8C15D]">Núcleo Dragador Mk-III</span> (S3),{' '}
              <span className="text-[#E8C15D]">Soberano de Escoria Mk-V</span> (S6, doble láser y 3 nodos débiles destructibles) y{' '}
              <span className="text-[#3DDC97]">Guardiana Voltáica K-9</span> (S9+ en infinito, embestidas rápidas y zonas electrificadas).
            </li>
            <li>
              <span className="text-[#F4F3EF] font-semibold">Cinco armas de torreta:</span> Cañón rotativo, Lanza de arco perforante, Mortero de fragmentación,{' '}
              <span className="text-[#F4F3EF]">Escopeta de escoria</span> y{' '}
              <span className="text-[#F4F3EF]">Bobina Tesla</span> (arco en cadena que ignora escudos frontales).
            </li>
            <li>
              Los barriles reactivos marcados con triángulo ámbar detonan en cadena al ser alcanzados por disparos o explosiones cercanas.
            </li>
          </ul>
        </section>

        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Tutorial, replays y accesibilidad
          </h2>
          <ul className="space-y-3 text-sm text-[#9296A1] leading-relaxed list-disc pl-5 marker:text-[#FF633D]">
            <li>
              Desde la pantalla inicial o <span className="text-[#F4F3EF] font-medium">Garaje</span> puedes lanzar el{' '}
              <span className="text-[#F4F3EF]">Tutorial rápido</span> (4 pasos) para practicar conducción, derrape, disparo y cadenas de barriles, con opción de omitir en cualquier momento.
            </li>
            <li>
              Cada replay verificado puede exportarse como código portable{' '}
              <span className="font-mono-tabular text-[#3DDC97]">FR5-...</span> con checksum y validación estricta, o compartirse la semilla mediante{' '}
              <span className="font-mono-tabular text-[#F4F3EF]">?seed=</span>.
            </li>
            <li>
              La cámara aplica zoom adaptativo y el minimapa se reposiciona automáticamente en pantallas estrechas para no estorbar a los controles táctiles.
            </li>
            <li>
              El ajuste de <span className="text-[#F4F3EF] font-medium">Movimiento reducido</span> (respetando también la preferencia del sistema) atenúa sacudidas, destellos, transiciones y ondas en charcos.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
