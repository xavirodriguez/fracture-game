import type { AppView, GamePhase } from '../fracture/types';

interface TopBarProps {
  activeView: AppView;
  phase: GamePhase;
  onSelectView: (view: AppView) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'play', label: 'Jugar' },
  { id: 'garage', label: 'Garaje' },
  { id: 'contracts', label: 'Contratos' },
  { id: 'guide', label: 'Guía' },
];

export function TopBar({ activeView, phase, onSelectView, onPrimaryAction }: TopBarProps) {
  const isChoice = activeView === 'play' && phase === 'CHOICE';
  const isReplay = activeView === 'play' && phase === 'REPLAY';
  const primaryLabel =
    activeView === 'play' && phase === 'PLAYING'
      ? 'Pausar'
      : activeView === 'play' && phase === 'PAUSED'
        ? 'Reanudar'
        : isChoice
          ? 'Elige ruta'
          : isReplay
            ? 'Salir del replay'
            : 'Iniciar expedición';

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-6 border-b border-[#2e333c] bg-[#141619]">
      <button
        type="button"
        onClick={() => onSelectView('play')}
        className="font-display text-2xl font-bold tracking-[0.06em] text-[#eaecef] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#22d3ee]"
      >
        FRACTURE
      </button>

      <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#22d3ee] ${
                active ? 'text-[#eaecef]' : 'text-[#a7b0bd] hover:text-[#eaecef]'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#22d3ee]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0">
        <button
          type="button"
          disabled={isChoice}
          onClick={onPrimaryAction}
          className={`px-4 py-2 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#eaecef] ${
            isChoice
              ? 'bg-[#2e333c] text-[#a7b0bd] cursor-not-allowed'
              : 'bg-[#22d3ee] text-[#111317] hover:bg-[#67e8f9] cursor-pointer'
          }`}
        >
          {primaryLabel}
        </button>
      </div>
    </header>
  );
}
