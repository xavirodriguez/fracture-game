import { useState } from 'react';
import { Copy, Link2, Play, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  SUPPORTED_LOCALES,
  getLocalizedChassis,
  getLocalizedWeapon,
} from '../fracture/i18n';
import {
  computePilotAchievements,
  computeScoreMultiplier,
  getFractureMutators,
} from '../fracture/mutators';
import {
  CHASSIS_LIST,
  WEAPON_LIST,
  type ChassisId,
  type FractureStoredProgress,
  type SavedReplayEntry,
  type TouchControlsMode,
  type WeaponId,
} from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';
import { FractureBar, FractureButton } from './ui/FractureUI';

interface GarageViewProps {
  selectedChassis: ChassisId;
  selectedWeapon: WeaponId;
  activeMutators: string[];
  activeGhostId: string | null;
  savedReplays: SavedReplayEntry[];
  seed: string;
  progress: FractureStoredProgress;
  exportedCode: string | null;
  shareFeedback: { ok: boolean; text: string } | null;
  onSelectChassis: (id: ChassisId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMutator: (id: string) => void;
  onChangeTouchMode: (mode: TouchControlsMode) => void;
  onToggleReducedMotion: () => void;
  onChangeSeed: (seed: string) => void;
  onRandomSeed: () => void;
  onCopySeedLink: () => void;
  onPlayReplay: (id: string) => void;
  onExportReplayCode: (id: string) => void;
  onImportReplayCode: (raw: string) => boolean;
  onToggleGhost: (id: string) => void;
  onDeleteReplay: (id: string) => void;
  onStartExpedition: () => void;
  onStartTutorial: () => void;
}

function ChassisBlueprint({ id, active }: { id: ChassisId; active: boolean }) {
  const accent = active ? '#FF633D' : '#F4F3EF';
  return (
    <svg viewBox="0 0 120 72" className="w-28 h-16 shrink-0" aria-hidden="true">
      <rect x="0" y="0" width="120" height="72" fill="#0B0C0F" />
      <line x1="0" y1="36" x2="120" y2="36" stroke="#2E323C" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="60" y1="0" x2="60" y2="72" stroke="#2E323C" strokeWidth="1" strokeDasharray="3 3" />
      {id === 'interceptor' && (
        <g transform="translate(60,36)">
          <rect x="-24" y="-17" width="12" height="5" fill="#454A58" />
          <rect x="-24" y="12" width="12" height="5" fill="#454A58" />
          <rect x="12" y="-16" width="11" height="5" fill="#454A58" />
          <rect x="12" y="11" width="11" height="5" fill="#454A58" />
          <polygon points="34,-7 34,7 16,14 -26,13 -28,-13 16,-14" fill="#22252D" stroke="#9296A1" strokeWidth="1.4" />
          <rect x="-20" y="-3" width="44" height="6" fill={accent} />
          <circle cx="-2" cy="0" r="7" fill="#17191F" stroke="#F4F3EF" strokeWidth="1.4" />
        </g>
      )}
      {id === 'siege' && (
        <g transform="translate(60,36)">
          <rect x="-28" y="-21" width="16" height="7" fill="#454A58" />
          <rect x="-28" y="14" width="16" height="7" fill="#454A58" />
          <rect x="10" y="-21" width="16" height="7" fill="#454A58" />
          <rect x="10" y="14" width="16" height="7" fill="#454A58" />
          <polygon points="32,-12 32,12 18,17 -28,16 -28,-16 18,-17" fill="#22252D" stroke="#E8C15D" strokeWidth="1.4" />
          <rect x="-22" y="-4" width="46" height="8" fill={accent} />
          <rect x="-10" y="-9" width="20" height="18" fill="#17191F" stroke="#F4F3EF" strokeWidth="1.4" />
        </g>
      )}
      {id === 'harpoon' && (
        <g transform="translate(60,36)">
          <rect x="-25" y="-18" width="13" height="6" fill="#454A58" />
          <rect x="-25" y="12" width="13" height="6" fill="#454A58" />
          <rect x="11" y="-17" width="12" height="6" fill="#454A58" />
          <rect x="11" y="11" width="12" height="6" fill="#454A58" />
          <polygon points="36,0 16,15 -26,14 -22,0 -26,-14 16,-15" fill="#22252D" stroke="#9296A1" strokeWidth="1.4" />
          <rect x="-18" y="-3" width="40" height="6" fill={accent} />
          <circle cx="0" cy="0" r="8" fill="#17191F" stroke="#F4F3EF" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
}

function StatBar({ label, value, active }: { label: string; value: number; active: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-[#9296A1]">{label}</span>
        <span className="font-mono-tabular text-[#F4F3EF]">{value}</span>
      </div>
      <FractureBar value={value} tone={active ? 'accent' : 'neutral'} heightClass="h-1" />
    </div>
  );
}

export function GarageView({
  selectedChassis,
  selectedWeapon,
  activeMutators,
  activeGhostId,
  savedReplays,
  seed,
  progress,
  exportedCode,
  shareFeedback,
  onSelectChassis,
  onSelectWeapon,
  onToggleMutator,
  onChangeTouchMode,
  onToggleReducedMotion,
  onChangeSeed,
  onRandomSeed,
  onCopySeedLink,
  onPlayReplay,
  onExportReplayCode,
  onImportReplayCode,
  onToggleGhost,
  onDeleteReplay,
  onStartExpedition,
  onStartTutorial,
}: GarageViewProps) {
  const { locale, intlLocale, messages, setLocale, fmt } = useI18n();
  const [importDraft, setImportDraft] = useState('');
  const mutators = getFractureMutators(locale);
  const scoreMul = computeScoreMultiplier(activeMutators);
  const achievements = computePilotAchievements(progress, locale);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0F]">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 sm:py-10 space-y-12">
        {/* Cabecera limpia con estadísticas reales */}
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#2E323C] pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-4xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.garage.heading}
            </h1>
            <p className="text-sm text-[#9296A1]">
              {messages.garage.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-mono-tabular">
            <div>
              <span className="text-[#9296A1] block mb-0.5">{messages.garage.bestScore}</span>
              <span className="text-[#F4F3EF] font-bold text-base">
                {progress.bestScore.toLocaleString(intlLocale)}
              </span>
            </div>
            <div>
              <span className="text-[#9296A1] block mb-0.5">{messages.garage.bestWave}</span>
              <span className="text-[#F4F3EF] font-bold text-base">{progress.bestWave}</span>
            </div>
            <div>
              <span className="text-[#9296A1] block mb-0.5">{messages.garage.totalScrap}</span>
              <span className="text-[#E8C15D] font-bold text-base">{progress.totalScrap}</span>
            </div>
          </div>
        </div>

        {/* Selección de chasis */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {messages.garage.chassisHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CHASSIS_LIST.map((c) => {
              const active = c.id === selectedChassis;
              const loc = getLocalizedChassis(c.id, locale);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectChassis(c.id)}
                  className={`text-left p-5 border-t-2 border-x border-b transition-colors cursor-pointer space-y-4 fracture-focus ${
                    active
                      ? 'border-t-[#FF633D] border-x-[#2E323C] border-b-[#2E323C] bg-[#22252D]/85'
                      : 'border-t-transparent border-x-[#2E323C] border-b-[#2E323C] bg-[#17191F]/70 hover:bg-[#17191F] hover:border-x-[#454A58] hover:border-b-[#454A58]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className={`text-xs font-mono-tabular ${active ? 'text-[#FF633D] font-bold' : 'text-[#9296A1]'}`}>
                        {c.code} · {active ? messages.garage.selected : messages.garage.available}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-[#F4F3EF]">{loc.name}</h3>
                    </div>
                    <ChassisBlueprint id={c.id} active={active} />
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">{loc.description}</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-[#2E323C]">
                    <StatBar label={messages.garage.statSpeed} value={c.stats.speed} active={active} />
                    <StatBar label={messages.garage.statDrift} value={c.stats.drift} active={active} />
                    <StatBar label={messages.garage.statArmor} value={c.stats.armor} active={active} />
                    <StatBar label={messages.garage.statTurbo} value={c.stats.turbo} active={active} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selección de arma como lista técnica con separadores */}
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {messages.garage.weaponHeading}
          </h2>
          <div className="border-t border-[#2E323C] divide-y divide-[#2E323C]">
            {WEAPON_LIST.map((w) => {
              const active = w.id === selectedWeapon;
              const loc = getLocalizedWeapon(w.id, locale);
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectWeapon(w.id)}
                  className={`w-full text-left px-4 sm:px-5 py-4 transition-colors cursor-pointer grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center fracture-focus ${
                    active
                      ? 'bg-[#22252D]/85 border-l-2 border-l-[#FF633D]'
                      : 'bg-transparent border-l-2 border-l-transparent hover:bg-[#17191F]'
                  }`}
                >
                  <div className="md:col-span-4 space-y-0.5">
                    <div className="flex items-baseline gap-2.5">
                      <h3 className="font-display text-xl font-bold text-[#F4F3EF]">{loc.name}</h3>
                      {active && (
                        <span className="text-xs font-mono-tabular font-bold text-[#FF633D]">
                          {messages.garage.activeFem}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#E8C15D]">{loc.role}</div>
                  </div>
                  <p className="md:col-span-5 text-xs text-[#9296A1] leading-relaxed">
                    {loc.description}
                  </p>
                  <div className="md:col-span-3 grid grid-cols-3 gap-2 text-xs font-mono-tabular md:text-right">
                    <div>
                      <div className="text-[#9296A1]">{messages.garage.damage}</div>
                      <div className="text-[#F4F3EF] font-bold">{w.damage}</div>
                    </div>
                    <div>
                      <div className="text-[#9296A1]">{messages.garage.cadence}</div>
                      <div className="text-[#F4F3EF] font-bold">{(1 / w.cooldown).toFixed(1)}/s</div>
                    </div>
                    <div>
                      <div className="text-[#9296A1]">
                        {w.blastRadius > 0 ? messages.garage.radius : messages.garage.pierce}
                      </div>
                      <div className="text-[#F4F3EF] font-bold">
                        {w.blastRadius > 0 ? `${w.blastRadius}px` : w.pierce}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Mutadores como filas activables */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.garage.mutatorsHeading}
            </h2>
            <span className="text-xs font-mono-tabular text-[#E8C15D] font-bold">
              {fmt(messages.garage.multiplier, { value: scoreMul.toFixed(2) })}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 border-t border-[#2E323C]">
            {mutators.map((m) => {
              const active = activeMutators.includes(m.id);
              const isRisk = m.polarity === 'risk';
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleMutator(m.id)}
                  className={`text-left px-4 py-3.5 border-b border-[#2E323C] md:odd:border-r transition-colors cursor-pointer space-y-1 fracture-focus ${
                    active
                      ? 'bg-[#22252D]/85'
                      : 'bg-transparent hover:bg-[#17191F]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-sm text-[#F4F3EF] flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`inline-block w-2 h-2 ${
                          active
                            ? isRisk
                              ? 'bg-[#FF633D]'
                              : 'bg-[#3DDC97]'
                            : 'bg-[#2E323C]'
                        }`}
                      />
                      {m.name}
                    </span>
                    <span
                      className={`text-xs font-mono-tabular whitespace-nowrap ${
                        active
                          ? isRisk
                            ? 'text-[#FF633D] font-bold'
                            : 'text-[#3DDC97] font-bold'
                          : isRisk
                            ? 'text-[#E8C15D]'
                            : 'text-[#9296A1]'
                      }`}
                    >
                      {active
                        ? messages.garage.activeMasc
                        : isRisk
                          ? fmt(messages.garage.ptsSuffix, { pct: Math.round(m.scoreDelta * 100) })
                          : messages.garage.advantage}
                    </span>
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed pl-4">{m.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Semilla determinista y arranque */}
        <section className="flex flex-wrap items-end justify-between gap-6 border-t border-[#2E323C] pt-8">
          <div className="space-y-2 max-w-md">
            <label htmlFor="sector-seed" className="block font-display text-lg font-bold text-[#F4F3EF]">
              {messages.garage.seedHeading}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="sector-seed"
                type="text"
                value={seed}
                onChange={(e) => onChangeSeed(e.target.value)}
                maxLength={12}
                placeholder="FR-4026"
                className="w-44 px-3 py-2 bg-[#17191F] border border-[#2E323C] text-sm font-mono-tabular text-[#F4F3EF] focus:outline-none focus:border-[#FF633D]"
              />
              <FractureButton variant="ghost" size="md" onClick={onRandomSeed}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{messages.garage.random}</span>
              </FractureButton>
              <FractureButton variant="ghost" size="md" onClick={onCopySeedLink}>
                <Link2 className="w-3.5 h-3.5" />
                <span>{messages.garage.link}</span>
              </FractureButton>
            </div>
            <p className="text-xs text-[#9296A1]">
              {messages.garage.seedHint}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <FractureButton variant="secondary" size="lg" onClick={onStartTutorial}>
              {progress.tutorialCompleted ? messages.garage.repeatTutorial : messages.garage.quickTutorial}
            </FractureButton>
            <FractureButton variant="primary" size="lg" onClick={onStartExpedition} className="px-7">
              {messages.garage.startCampaign}
            </FractureButton>
          </div>
        </section>

        {/* Hitos persistentes */}
        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.garage.achievementsHeading}
            </h2>
            <span className="text-xs font-mono-tabular text-[#9296A1]">
              {fmt(messages.garage.unlockedCount, { unlocked: unlockedCount, total: achievements.length })}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#2E323C]">
            {achievements.map((a) => (
              <div
                key={a.id}
                className={`p-4 border-b border-[#2E323C] sm:odd:border-r lg:border-r lg:[&:nth-child(4n)]:border-r-0 text-xs space-y-1.5 ${
                  a.unlocked ? 'bg-[#17191F]' : 'bg-transparent opacity-80'
                }`}
              >
                <div className={`font-mono-tabular font-bold ${a.unlocked ? 'text-[#3DDC97]' : 'text-[#9296A1]'}`}>
                  {a.unlocked ? messages.garage.completed : messages.garage.pending}
                </div>
                <div className="text-sm font-semibold text-[#F4F3EF]">{a.title}</div>
                <p className="text-[#9296A1] leading-relaxed">{a.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Biblioteca de replays */}
        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.garage.replaysHeading}
            </h2>
            <span className="text-xs font-mono-tabular text-[#9296A1]">
              {fmt(messages.garage.replaysSavedCount, { count: savedReplays.length })}
            </span>
          </div>
          {savedReplays.length === 0 ? (
            <div className="border-y border-[#2E323C] py-6 text-xs text-[#9296A1]">
              {messages.garage.noReplaysWeb}
            </div>
          ) : (
            <div className="border-y border-[#2E323C] divide-y divide-[#2E323C]">
              {savedReplays.map((rep) => {
                const isGhost = activeGhostId === rep.id;
                const verified = rep.divergenceTick === -1;
                const isLegacy = (rep.version ?? 1) < 5;
                return (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
                        <span className="text-[#F4F3EF] font-bold">
                          {messages.common.seed} {rep.seed}
                        </span>
                        <span className="text-[#454A58]">·</span>
                        <span className="text-[#F4F3EF]">{rep.score.toLocaleString(intlLocale)} pts</span>
                        <span className="text-[#454A58]">·</span>
                        <span className="text-[#9296A1]">{messages.common.sector} {rep.sector}</span>
                        <span className="text-[#454A58]">·</span>
                        <span className="text-[#9296A1]">{rep.durationSec.toFixed(1)}s</span>
                      </div>
                      <div className="font-mono-tabular text-[#9296A1] flex flex-wrap gap-x-3">
                        <span
                          className={
                            isLegacy
                              ? 'text-[#E8C15D]'
                              : verified
                                ? 'text-[#3DDC97]'
                                : 'text-[#FF4D6D]'
                          }
                        >
                          {isLegacy
                            ? fmt(messages.garage.legacyIncompatible, { version: rep.version ?? 1 })
                            : verified
                              ? messages.garage.verifiedTag
                              : fmt(messages.garage.divergenceTag, { tick: rep.divergenceTick })}
                        </span>
                        <span>Hash {rep.finalHash}</span>
                        <span>{rep.totalTicks} ticks</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <FractureButton
                        variant="secondary"
                        size="sm"
                        disabled={isLegacy}
                        onClick={() => onPlayReplay(rep.id)}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{messages.garage.play}</span>
                      </FractureButton>
                      <FractureButton
                        variant="ghost"
                        size="sm"
                        disabled={isLegacy}
                        onClick={() => onExportReplayCode(rep.id)}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{messages.common.copyCode}</span>
                      </FractureButton>
                      <FractureButton
                        variant={isGhost ? 'outline-accent' : 'ghost'}
                        size="sm"
                        onClick={() => onToggleGhost(rep.id)}
                      >
                        {isGhost ? messages.garage.ghostActive : messages.garage.enableGhost}
                      </FractureButton>
                      <button
                        type="button"
                        onClick={() => onDeleteReplay(rep.id)}
                        aria-label={messages.garage.deleteReplayAria}
                        className="p-1.5 border border-[#2E323C] text-[#9296A1] hover:text-[#FF4D6D] hover:border-[#FF4D6D] transition-colors cursor-pointer fracture-focus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {exportedCode && (
            <div className="bg-[#17191F] border border-[#2E323C] p-4 space-y-1.5">
              <label className="block text-[11px] font-mono-tabular text-[#9296A1]">
                {messages.garage.lastExportedLabel}
              </label>
              <input
                type="text"
                readOnly
                value={exportedCode}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2 bg-[#0B0C0F] border border-[#2E323C] text-xs font-mono-tabular text-[#F4F3EF] fracture-focus"
              />
            </div>
          )}

          <div className="bg-[#17191F] border border-[#2E323C] p-5 space-y-3">
            <div className="space-y-1">
              <label htmlFor="import-replay-code" className="block text-sm font-semibold text-[#F4F3EF]">
                {messages.garage.importHeading}
              </label>
              <p className="text-xs text-[#9296A1]">
                {messages.garage.importDesc}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                id="import-replay-code"
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
                rows={2}
                placeholder={messages.garage.importPlaceholder}
                className="flex-1 px-3 py-2 bg-[#0B0C0F] border border-[#2E323C] text-xs font-mono-tabular text-[#F4F3EF] placeholder:text-[#9296A1] focus:outline-none focus:border-[#FF633D] resize-y"
              />
              <FractureButton
                variant="outline-accent"
                size="md"
                onClick={() => {
                  if (onImportReplayCode(importDraft)) {
                    setImportDraft('');
                  }
                }}
                className="shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{messages.garage.validateAndImport}</span>
              </FractureButton>
            </div>
            {shareFeedback && (
              <div className={`text-xs font-mono-tabular font-bold ${shareFeedback.ok ? 'text-[#3DDC97]' : 'text-[#FF4D6D]'}`}>
                {shareFeedback.text}
              </div>
            )}
          </div>
        </section>

        {/* Controles móviles, idioma y accesibilidad */}
        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.garage.controlsHeading}
            </h2>
            <p className="text-xs text-[#9296A1]">
              {messages.garage.controlsSubtitle}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 border-y border-[#2E323C]">
            <div className="py-5 md:pr-6 space-y-3 border-b md:border-b-0 md:border-r border-[#2E323C]">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F4F3EF]">{messages.meta.languageLabel}</div>
                <p className="text-xs text-[#9296A1]">
                  {messages.meta.languageDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label={messages.meta.languageLabel}>
                {SUPPORTED_LOCALES.map((code) => {
                  const active = locale === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLocale(code)}
                      className={`px-3.5 py-2 border text-xs font-mono-tabular transition-colors cursor-pointer fracture-focus ${
                        active
                          ? 'border-[#FF633D] bg-[#FF633D] text-[#0B0C0F] font-bold'
                          : 'border-[#2E323C] text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58]'
                      }`}
                    >
                      {code === 'gl' ? messages.meta.glName : messages.meta.enName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="py-5 md:px-6 space-y-3 border-b md:border-b-0 md:border-r border-[#2E323C]">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F4F3EF]">{messages.garage.touchTitle}</div>
                <p className="text-xs text-[#9296A1]">
                  {messages.garage.touchDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {([
                  ['auto', messages.garage.touchAuto],
                  ['on', messages.garage.touchAlways],
                  ['off', messages.garage.touchOff],
                ] as const).map(([value, label]) => {
                  const active = progress.touchMode === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeTouchMode(value)}
                      className={`px-3.5 py-2 border text-xs font-mono-tabular transition-colors cursor-pointer fracture-focus ${
                        active
                          ? 'border-[#FF633D] bg-[#FF633D] text-[#0B0C0F] font-bold'
                          : 'border-[#2E323C] text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="py-5 md:pl-6 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F4F3EF]">{messages.garage.reducedMotionTitle}</div>
                <p className="text-xs text-[#9296A1]">
                  {messages.garage.reducedMotionDesc}
                </p>
              </div>
              <button
                type="button"
                aria-pressed={progress.reducedMotion}
                onClick={onToggleReducedMotion}
                className={`px-3.5 py-2 border text-xs font-mono-tabular shrink-0 transition-colors cursor-pointer fracture-focus ${
                  progress.reducedMotion
                    ? 'border-[#3DDC97] bg-[#3DDC97]/15 text-[#3DDC97] font-bold'
                    : 'border-[#2E323C] text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58]'
                }`}
              >
                {progress.reducedMotion ? messages.common.enabled : messages.common.disabled}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
