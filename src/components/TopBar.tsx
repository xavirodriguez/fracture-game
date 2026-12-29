import type { AppView, GamePhase } from '../fracture/types';
import { FractureButton, FractureMark } from './ui/FractureUI';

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
    <header className="h-14 shrink-0 flex items-center justify-between gap-2.5 sm:gap-8 px-3 sm:px-6 border-b border-[#2E323C] bg-[#0B0C0F]">
      <button
        type="button"
        onClick={() => onSelectView('play')}
        className="flex items-center gap-2 font-display text-lg sm:text-2xl font-bold tracking-[0.04em] text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer fracture-focus"
      >
        <FractureMark className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
        <span>FRACTURE</span>
      </button>

      <nav className="h-full flex items-stretch gap-3.5 sm:gap-7 overflow-x-auto min-w-0" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer fracture-focus ${
                active ? 'text-[#F4F3EF]' : 'text-[#9296A1] hover:text-[#F4F3EF]'
              }`}
            >
              {item.label}
              {active && (
                <span aria-hidden="true" className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#FF633D]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0">
        <FractureButton
          variant="primary"
          size="md"
          disabled={isChoice}
          onClick={onPrimaryAction}
          className="px-2.5 sm:px-4 text-[11px] sm:text-xs"
        >
          {primaryLabel}
        </FractureButton>
      </div>
    </header>
  );
}
