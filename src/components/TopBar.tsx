import { SUPPORTED_LOCALES } from '../fracture/i18n';
import type { AppView, GamePhase } from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';
import { FractureButton, FractureMark } from './ui/FractureUI';

interface TopBarProps {
  activeView: AppView;
  phase: GamePhase;
  onSelectView: (view: AppView) => void;
  onPrimaryAction: () => void;
}

export function TopBar({ activeView, phase, onSelectView, onPrimaryAction }: TopBarProps) {
  const { locale, setLocale, messages } = useI18n();
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'play', label: messages.nav.play },
    { id: 'garage', label: messages.nav.garage },
    { id: 'contracts', label: messages.nav.contracts },
    { id: 'guide', label: messages.nav.guide },
  ];

  const isChoice = activeView === 'play' && phase === 'CHOICE';
  const isReplay = activeView === 'play' && phase === 'REPLAY';
  const primaryLabel =
    activeView === 'play' && phase === 'PLAYING'
      ? messages.nav.pause
      : activeView === 'play' && phase === 'PAUSED'
        ? messages.nav.resume
        : isChoice
          ? messages.nav.chooseRoute
          : isReplay
            ? messages.nav.exitReplay
            : messages.nav.startExpedition;

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-2.5 sm:gap-6 px-3 sm:px-6 border-b border-[#2E323C] bg-[#0B0C0F]">
      <button
        type="button"
        onClick={() => onSelectView('play')}
        className="flex items-center gap-2 font-display text-lg sm:text-2xl font-bold tracking-[0.04em] text-[#F4F3EF] whitespace-nowrap shrink-0 cursor-pointer fracture-focus"
      >
        <FractureMark className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
        <span>FRACTURE</span>
      </button>

      <nav className="h-full flex items-stretch gap-3.5 sm:gap-7 overflow-x-auto min-w-0" aria-label={messages.nav.ariaLabel}>
        {navItems.map((item) => {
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

      <div className="flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label={messages.meta.languageLabel}
          className="inline-flex border border-[#2E323C] bg-[#17191F]"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                aria-label={code === 'gl' ? messages.meta.glName : messages.meta.enName}
                onClick={() => setLocale(code)}
                className={`px-2 py-1.5 text-[10px] sm:text-[11px] font-mono-tabular font-bold transition-colors cursor-pointer fracture-focus ${
                  active
                    ? 'bg-[#22252D] text-[#FF633D]'
                    : 'text-[#9296A1] hover:text-[#F4F3EF]'
                }`}
              >
                {code === 'gl' ? messages.meta.glShort : messages.meta.enShort}
              </button>
            );
          })}
        </div>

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
