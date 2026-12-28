import { useState } from 'react';
import { Copy, Link2, Play, RefreshCw, Trash2, Upload } from 'lucide-react';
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

function ChassisBlueprint({ id }: { id: ChassisId }) {
  return (
    <svg viewBox="0 0 120 72" className="w-28 h-16 shrink-0" aria-hidden="true">
      <rect x="0" y="0" width="120" height="72" fill="#141619" />
      <line x1="0" y1="36" x2="120" y2="36" stroke="#2e333c" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="60" y1="0" x2="60" y2="72" stroke="#2e333c" strokeWidth="1" strokeDasharray="3 3" />
      {id === 'interceptor' && (
        <g transform="translate(60,36)">
          <rect x="-24" y="-17" width="12" height="5" fill="#7f8896" />
          <rect x="-24" y="12" width="12" height="5" fill="#7f8896" />
          <rect x="12" y="-16" width="11" height="5" fill="#7f8896" />
          <rect x="12" y="11" width="11" height="5" fill="#7f8896" />
          <polygon points="34,-7 34,7 16,14 -26,13 -28,-13 16,-14" fill="#2e3740" stroke="#94a3b8" strokeWidth="1.5" />
          <rect x="-20" y="-3" width="44" height="6" fill="#22d3ee" />
          <circle cx="-2" cy="0" r="7" fill="#1c1f24" stroke="#eaecef" strokeWidth="1.5" />
        </g>
      )}
      {id === 'siege' && (
        <g transform="translate(60,36)">
          <rect x="-28" y="-21" width="16" height="7" fill="#7f8896" />
          <rect x="-28" y="14" width="16" height="7" fill="#7f8896" />
          <rect x="10" y="-21" width="16" height="7" fill="#7f8896" />
          <rect x="10" y="14" width="16" height="7" fill="#7f8896" />
          <polygon points="32,-12 32,12 18,17 -28,16 -28,-16 18,-17" fill="#3b3934" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="-22" y="-4" width="46" height="8" fill="#22d3ee" />
          <rect x="-10" y="-9" width="20" height="18" fill="#1c1f24" stroke="#eaecef" strokeWidth="1.5" />
        </g>
      )}
      {id === 'harpoon' && (
        <g transform="translate(60,36)">
          <rect x="-25" y="-18" width="13" height="6" fill="#7f8896" />
          <rect x="-25" y="12" width="13" height="6" fill="#7f8896" />
          <rect x="11" y="-17" width="12" height="6" fill="#7f8896" />
          <rect x="11" y="11" width="12" height="6" fill="#7f8896" />
          <polygon points="36,0 16,15 -26,14 -22,0 -26,-14 16,-15" fill="#2b3a3d" stroke="#22d3ee" strokeWidth="1.5" />
          <rect x="-18" y="-3" width="40" height="6" fill="#22d3ee" />
          <circle cx="0" cy="0" r="8" fill="#1c1f24" stroke="#eaecef" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-[#7f8896]">{label}</span>
        <span className="font-mono-tabular text-[#eaecef]">{value}</span>
      </div>
      <div className="h-1 bg-[#2e333c]">
        <div className="h-full bg-[#22d3ee]" style={{ width: `${value}%` }} />
      </div>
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
  const [importDraft, setImportDraft] = useState('');
  const mutators = getFractureMutators();
  const scoreMul = computeScoreMultiplier(activeMutators);
  const achievements = computePilotAchievements(progress);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="flex-1 overflow-y-auto bg-[#141619]">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2e333c] pb-5">
          <div className="space-y-1">
            <h1 className="font-display text-4xl font-bold text-[#eaecef]">Garaje y preparación</h1>
            <p className="text-sm text-[#a7b0bd]">
              Selecciona chasis, arma primaria y semilla determinista antes de entrar al sector.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs font-mono-tabular">
            <div>
              <span className="text-[#7f8896] mr-1.5">Mejor marca</span>
              <span className="text-[#eaecef] font-semibold">{progress.bestScore.toLocaleString('es-ES')}</span>
            </div>
            <div>
              <span className="text-[#7f8896] mr-1.5">Mejor oleada</span>
              <span className="text-[#eaecef] font-semibold">{progress.bestWave}</span>
            </div>
            <div>
              <span className="text-[#7f8896] mr-1.5">Chatarra total</span>
              <span className="text-[#f59e0b] font-semibold">{progress.totalScrap}</span>
            </div>
          </div>
        </div>

        {/* Selección de chasis */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">01. Chasis</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CHASSIS_LIST.map((c) => {
              const active = c.id === selectedChassis;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectChassis(c.id)}
                  className={`text-left p-5 border transition-colors cursor-pointer space-y-4 ${
                    active
                      ? 'border-[#22d3ee] bg-[#1c1f24]'
                      : 'border-[#2e333c] bg-[#1c1f24]/60 hover:border-[#7f8896]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-mono-tabular text-[#a7b0bd]">
                        {c.code} · {active ? 'Seleccionado' : 'Disponible'}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-[#eaecef]">{c.name}</h3>
                    </div>
                    <ChassisBlueprint id={c.id} />
                  </div>
                  <p className="text-xs text-[#a7b0bd] leading-relaxed">{c.description}</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-[#2e333c]">
                    <StatBar label="Velocidad" value={c.stats.speed} />
                    <StatBar label="Derrape" value={c.stats.drift} />
                    <StatBar label="Blindaje" value={c.stats.armor} />
                    <StatBar label="Recarga turbo" value={c.stats.turbo} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selección de arma */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#eaecef]">02. Arma de torreta</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {WEAPON_LIST.map((w) => {
              const active = w.id === selectedWeapon;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWeapon(w.id)}
                  className={`text-left p-5 border transition-colors cursor-pointer space-y-3 ${
                    active
                      ? 'border-[#22d3ee] bg-[#1c1f24]'
                      : 'border-[#2e333c] bg-[#1c1f24]/60 hover:border-[#7f8896]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold text-[#eaecef]">{w.name}</h3>
                    <span className="text-xs font-mono-tabular text-[#22d3ee] shrink-0">
                      {active ? 'Activa' : ''}
                    </span>
                  </div>
                  <div className="text-xs text-[#f59e0b]">{w.role}</div>
                  <p className="text-xs text-[#a7b0bd] leading-relaxed">{w.description}</p>
                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#2e333c] text-xs font-mono-tabular">
                    <div>
                      <div className="text-[#7f8896]">Daño</div>
                      <div className="text-[#eaecef] font-semibold">{w.damage}</div>
                    </div>
                    <div>
                      <div className="text-[#7f8896]">Cadencia</div>
                      <div className="text-[#eaecef] font-semibold">{(1 / w.cooldown).toFixed(1)}/s</div>
                    </div>
                    <div>
                      <div className="text-[#7f8896]">{w.blastRadius > 0 ? 'Radio' : 'Perfora'}</div>
                      <div className="text-[#eaecef] font-semibold">
                        {w.blastRadius > 0 ? `${w.blastRadius}px` : w.pierce}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selección de mutadores de expedición (MutatorRegistry real) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#eaecef]">03. Mutadores de expedición</h2>
            <span className="text-xs font-mono-tabular text-[#22d3ee]">
              Multiplicador de puntuación: x{scoreMul.toFixed(2)}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mutators.map((m) => {
              const active = activeMutators.includes(m.id);
              const isRisk = m.polarity === 'risk';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onToggleMutator(m.id)}
                  className={`text-left p-4 border transition-colors cursor-pointer space-y-1.5 ${
                    active
                      ? isRisk
                        ? 'border-[#f59e0b] bg-[#1c1f24]'
                        : 'border-[#22d3ee] bg-[#1c1f24]'
                      : 'border-[#2e333c] bg-[#1c1f24]/60 hover:border-[#7f8896]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-sm text-[#eaecef]">{m.name}</span>
                    <span
                      className={`text-xs font-mono-tabular whitespace-nowrap ${
                        isRisk ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                      }`}
                    >
                      {active ? 'Activo' : isRisk ? `+${Math.round(m.scoreDelta * 100)}% pts` : 'Ventaja'}
                    </span>
                  </div>
                  <p className="text-xs text-[#a7b0bd] leading-relaxed">{m.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Semilla determinista y arranque */}
        <section className="flex flex-wrap items-end justify-between gap-6 border-t border-[#2e333c] pt-6">
          <div className="space-y-2 max-w-md">
            <label htmlFor="sector-seed" className="block text-sm font-medium text-[#eaecef]">
              04. Semilla determinista del sector
            </label>
            <div className="flex items-center gap-2">
              <input
                id="sector-seed"
                type="text"
                value={seed}
                onChange={(e) => onChangeSeed(e.target.value)}
                maxLength={12}
                placeholder="FR-4026"
                className="w-48 px-3 py-2 bg-[#1c1f24] border border-[#2e333c] text-sm font-mono-tabular text-[#eaecef] focus:outline-none focus:border-[#22d3ee]"
              />
              <button
                type="button"
                onClick={onRandomSeed}
                className="px-3 py-2 border border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] hover:border-[#a7b0bd] text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Aleatoria</span>
              </button>
              <button
                type="button"
                onClick={onCopySeedLink}
                className="px-3 py-2 border border-[#2e333c] text-[#a7b0bd] hover:text-[#22d3ee] hover:border-[#22d3ee] text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Enlace</span>
              </button>
            </div>
            <p className="text-xs text-[#7f8896]">
              La misma semilla genera exactamente los mismos búnkeres, grietas, barriles y orden de aparición vía SeededRandom (@arcadekernel/core).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartTutorial}
              className="px-5 py-3 border border-[#2e333c] text-[#eaecef] text-sm font-medium hover:border-[#22d3ee] hover:text-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap"
            >
              {progress.tutorialCompleted ? 'Repetir tutorial' : 'Tutorial rápido'}
            </button>
            <button
              type="button"
              onClick={onStartExpedition}
              className="px-7 py-3 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer whitespace-nowrap"
            >
              Iniciar campaña
            </button>
          </div>
        </section>

        {/* Hitos persistentes de piloto */}
        <section className="space-y-4 border-t border-[#2e333c] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#eaecef]">05. Hitos de piloto</h2>
            <span className="text-xs font-mono-tabular text-[#a7b0bd]">
              Desbloqueados {unlockedCount}/{achievements.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {achievements.map((a) => (
              <div
                key={a.id}
                className={`p-4 border text-xs space-y-1 ${
                  a.unlocked
                    ? 'border-[#22d3ee]/70 bg-[#1c1f24]'
                    : 'border-[#2e333c] bg-[#141619]'
                }`}
              >
                <div className={`font-semibold ${a.unlocked ? 'text-[#22d3ee]' : 'text-[#7f8896]'}`}>
                  {a.unlocked ? 'Completado' : 'Pendiente'}
                </div>
                <div className="text-sm font-semibold text-[#eaecef]">{a.title}</div>
                <p className="text-[#a7b0bd] leading-relaxed">{a.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Biblioteca de replays deterministas y fantasma */}
        <section className="space-y-4 border-t border-[#2e333c] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#eaecef]">06. Replays verificados y fantasma</h2>
            <span className="text-xs font-mono-tabular text-[#7f8896]">
              {savedReplays.length}/5 guardados · @arcadekernel/core DivergenceDetector
            </span>
          </div>
          {savedReplays.length === 0 ? (
            <div className="border border-[#2e333c] bg-[#1c1f24]/60 p-5 text-xs text-[#a7b0bd]">
              Aún no hay replays guardados. Al finalizar una expedición, pulsa &quot;Guardar y verificar replay&quot; para validar su determinismo y competir contra tu fantasma.
            </div>
          ) : (
            <div className="border border-[#2e333c] divide-y divide-[#2e333c] bg-[#1c1f24]">
              {savedReplays.map((rep) => {
                const isGhost = activeGhostId === rep.id;
                const verified = rep.divergenceTick === -1;
                const isLegacy = (rep.version ?? 1) < 4;
                return (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
                        <span className="text-[#eaecef] font-semibold">Semilla {rep.seed}</span>
                        <span className="text-[#7f8896]">·</span>
                        <span className="text-[#eaecef]">{rep.score.toLocaleString('es-ES')} pts</span>
                        <span className="text-[#7f8896]">·</span>
                        <span className="text-[#a7b0bd]">Sector {rep.sector}</span>
                        <span className="text-[#7f8896]">·</span>
                        <span className="text-[#a7b0bd]">{rep.durationSec.toFixed(1)}s</span>
                      </div>
                      <div className="font-mono-tabular text-[#7f8896] flex flex-wrap gap-x-3">
                        <span className={isLegacy ? 'text-[#f59e0b]' : verified ? 'text-[#22d3ee]' : 'text-[#f59e0b]'}>
                          {isLegacy
                            ? `Legacy v${rep.version ?? 1} · Incompatible`
                            : verified
                              ? 'v4 · 0 divergencias'
                              : `v4 · Div. tick ${rep.divergenceTick}`}
                        </span>
                        <span>Hash {rep.finalHash}</span>
                        <span>{rep.totalTicks} ticks</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isLegacy}
                        onClick={() => onPlayReplay(rep.id)}
                        className={`px-3 py-1.5 border flex items-center gap-1.5 transition-colors ${
                          isLegacy
                            ? 'border-[#2e333c] text-[#7f8896] opacity-55 cursor-not-allowed'
                            : 'border-[#2e333c] text-[#eaecef] hover:border-[#22d3ee] cursor-pointer'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Reproducir</span>
                      </button>
                      <button
                        type="button"
                        disabled={isLegacy}
                        onClick={() => onExportReplayCode(rep.id)}
                        className={`px-3 py-1.5 border flex items-center gap-1.5 transition-colors ${
                          isLegacy
                            ? 'border-[#2e333c] text-[#7f8896] opacity-55 cursor-not-allowed'
                            : 'border-[#2e333c] text-[#a7b0bd] hover:text-[#22d3ee] hover:border-[#22d3ee] cursor-pointer'
                        }`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar código</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleGhost(rep.id)}
                        className={`px-3 py-1.5 border transition-colors cursor-pointer ${
                          isGhost
                            ? 'border-[#22d3ee] text-[#22d3ee] bg-[#22d3ee]/10'
                            : 'border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] hover:border-[#a7b0bd]'
                        }`}
                      >
                        {isGhost ? 'Fantasma activo' : 'Activar fantasma'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReplay(rep.id)}
                        aria-label="Eliminar replay"
                        className="p-1.5 border border-[#2e333c] text-[#7f8896] hover:text-[#f59e0b] hover:border-[#f59e0b] transition-colors cursor-pointer"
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
            <div className="border border-[#2e333c] bg-[#141619] p-4 space-y-1.5">
              <label className="block text-[11px] font-mono-tabular text-[#a7b0bd]">
                Último código portable exportado (selección manual disponible)
              </label>
              <input
                type="text"
                readOnly
                value={exportedCode}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2 bg-[#1c1f24] border border-[#2e333c] text-xs font-mono-tabular text-[#22d3ee]"
              />
            </div>
          )}

          <div className="border border-[#2e333c] bg-[#1c1f24] p-5 space-y-3">
            <div className="space-y-1">
              <label htmlFor="import-replay-code" className="block text-sm font-semibold text-[#eaecef]">
                Importar código de replay (FR4-...)
              </label>
              <p className="text-xs text-[#a7b0bd]">
                Valida el formato v4, el checksum y re-simula la partida con DivergenceDetector antes de guardarla y activar su fantasma.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                id="import-replay-code"
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
                rows={2}
                placeholder="Pega aquí un código FR4-..."
                className="flex-1 px-3 py-2 bg-[#141619] border border-[#2e333c] text-xs font-mono-tabular text-[#eaecef] focus:outline-none focus:border-[#22d3ee] resize-y"
              />
              <button
                type="button"
                onClick={() => {
                  if (onImportReplayCode(importDraft)) {
                    setImportDraft('');
                  }
                }}
                className="px-4 py-2 border border-[#22d3ee] text-[#22d3ee] hover:bg-[#22d3ee]/10 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Validar e importar</span>
              </button>
            </div>
            {shareFeedback && (
              <div className={`text-xs font-mono-tabular ${shareFeedback.ok ? 'text-[#22d3ee]' : 'text-[#f59e0b]'}`}>
                {shareFeedback.text}
              </div>
            )}
          </div>
        </section>

        {/* Compatibilidad móvil y accesibilidad (FR-012 / NFR-003) */}
        <section className="space-y-4 border-t border-[#2e333c] pt-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#eaecef]">07. Controles móviles y accesibilidad</h2>
            <p className="text-xs text-[#a7b0bd]">
              Preferencias persistidas localmente para sesiones táctiles twin-stick y modo de baja estimulación.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-[#2e333c] bg-[#1c1f24] p-5 space-y-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#eaecef]">Controles táctiles en pantalla</div>
                <p className="text-xs text-[#a7b0bd]">
                  Automático los activa en pantallas táctiles o ventanas estrechas (&lt; 900 px).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {([
                  ['auto', 'Automático'],
                  ['on', 'Siempre'],
                  ['off', 'Ocultar'],
                ] as const).map(([value, label]) => {
                  const active = progress.touchMode === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onChangeTouchMode(value)}
                      className={`px-3.5 py-2 border text-xs font-mono-tabular transition-colors cursor-pointer ${
                        active
                          ? 'border-[#22d3ee] bg-[#22d3ee]/10 text-[#22d3ee] font-semibold'
                          : 'border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] hover:border-[#7f8896]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border border-[#2e333c] bg-[#1c1f24] p-5 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#eaecef]">Movimiento reducido / baja estimulación</div>
                <p className="text-xs text-[#a7b0bd]">
                  Atenúa la sacudida de cámara, el rebote de explosiones y las ondas del shader PBR (NFR-003).
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleReducedMotion}
                className={`px-3.5 py-2 border text-xs font-mono-tabular shrink-0 transition-colors cursor-pointer ${
                  progress.reducedMotion
                    ? 'border-[#22d3ee] bg-[#22d3ee]/10 text-[#22d3ee] font-semibold'
                    : 'border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] hover:border-[#7f8896]'
                }`}
              >
                {progress.reducedMotion ? 'Activado' : 'Desactivado'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
