import type { RefObject } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TouchControls } from './TouchControls';
import type {
  FractureHudSnapshot,
  ReplayVerificationResult,
} from '../fracture/types';
import { CAMPAIGN_FINAL_SECTOR, getChassisSpec, getWeaponSpec } from '../fracture/types';

interface PlayViewProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  glCanvasRef: RefObject<HTMLCanvasElement | null>;
  hud: FractureHudSnapshot;
  pbrEnabled: boolean;
  showTouchControls: boolean;
  replayVerification: ReplayVerificationResult | null;
  canSaveReplay: boolean;
  exportedCode: string | null;
  shareNotice: string | null;
  onTogglePbr: () => void;
  onToggleTouchControls: () => void;
  onMoveStick: (steer: number, throttle: number, active: boolean) => void;
  onAimStick: (aimDx: number, aimDy: number, firing: boolean, active: boolean) => void;
  onDriftChange: (active: boolean) => void;
  onTurboChange: (active: boolean) => void;
  onStart: () => void;
  onStartTutorial: () => void;
  onSkipTutorial: () => void;
  onContinueEndless: () => void;
  onResume: () => void;
  onOpenGarage: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSelectRoute: (choiceId: string) => void;
  onSaveReplay: () => void;
  onExportLastReplayCode: () => void;
  onCopySeedLink: () => void;
  onToggleReplaySpeed: () => void;
  onExitReplay: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PlayView({
  canvasRef,
  glCanvasRef,
  hud,
  pbrEnabled,
  showTouchControls,
  replayVerification,
  canSaveReplay,
  exportedCode,
  shareNotice,
  onTogglePbr,
  onToggleTouchControls,
  onMoveStick,
  onAimStick,
  onDriftChange,
  onTurboChange,
  onStart,
  onStartTutorial,
  onSkipTutorial,
  onContinueEndless,
  onResume,
  onOpenGarage,
  onToggleMute,
  onTogglePause,
  onSelectRoute,
  onSaveReplay,
  onExportLastReplayCode,
  onCopySeedLink,
  onToggleReplaySpeed,
  onExitReplay,
}: PlayViewProps) {
  const chassis = getChassisSpec(hud.chassisId);
  const weapon = getWeaponSpec(hud.weaponId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const turboPct = Math.max(0, Math.min(100, (hud.turbo / hud.turboMax) * 100));
  const sectorLabel =
    hud.expeditionMode === 'tutorial'
      ? 'Tutorial'
      : hud.expeditionMode === 'endless'
        ? `Infinito · S${hud.sector}`
        : `Sector ${hud.sector}/${CAMPAIGN_FINAL_SECTOR}`;

  return (
    <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#141619]">
      <canvas
        ref={canvasRef}
        className={`block w-full h-full select-none ${hud.phase === 'PLAYING' ? 'cursor-crosshair touch-none' : 'cursor-default'}`}
        tabIndex={0}
      />
      <canvas
        ref={glCanvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full mix-blend-screen transition-opacity duration-200 ${pbrEnabled ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Franja superior compacta de HUD (no cubre el combate central) */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED' || hud.phase === 'CHOICE' || hud.phase === 'REPLAY') && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-center justify-between gap-4 px-5 py-2.5 bg-[#141619]/90 border-b border-[#2e333c]">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-3 min-w-[190px]">
              <div className="space-y-1 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-[#a7b0bd]">Integridad</span>
                  <span className={`font-mono-tabular font-semibold ${hud.integrityAlert ? 'text-[#f59e0b]' : 'text-[#eaecef]'}`}>
                    {hud.hp}/{hud.maxHp} · {hud.hpLabel}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#2e333c] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${hud.integrityAlert ? 'bg-[#ef4444]' : 'bg-[#22d3ee]'}`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 min-w-[140px]">
              <div className="space-y-1 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-[#a7b0bd]">Turbo</span>
                  <span className="font-mono-tabular text-[#22d3ee]">{hud.turbo}%</span>
                </div>
                <div className="h-1.5 w-full bg-[#2e333c] overflow-hidden">
                  <div
                    className="h-full bg-[#22d3ee] transition-all duration-75"
                    style={{ width: `${turboPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs font-mono-tabular shrink-0">
            <div className="flex items-baseline gap-2">
              <span className="text-[#eaecef] font-semibold">{sectorLabel}</span>
              {hud.expeditionMode !== 'tutorial' && (
                <span className="hidden xl:inline text-[#7f8896]">{hud.biomeName}</span>
              )}
            </div>
            <div>
              <span className="text-[#7f8896] mr-1.5">Hostiles</span>
              <span className="text-[#f59e0b] font-semibold">{hud.enemiesRemaining}</span>
            </div>
            <div className="hidden md:block">
              <span className="text-[#7f8896] mr-1.5">Chatarra</span>
              <span className="text-[#eaecef]">{hud.scrap}</span>
            </div>
            <div>
              <span className="text-[#7f8896] mr-1.5">Puntos</span>
              <span className="text-[#eaecef] font-semibold">{hud.score.toLocaleString('es-ES')}</span>
            </div>
            {hud.scoreMultiplier > 1 && (
              <div className="text-[#22d3ee] font-semibold">
                x{hud.scoreMultiplier.toFixed(2)}
              </div>
            )}
            {hud.combo > 1 && (
              <div className="text-[#f59e0b] font-semibold">
                Combo x{hud.combo}
              </div>
            )}
            {hud.ghostActive && hud.phase === 'PLAYING' && (
              <div className="hidden lg:block text-[#67e8f9]">
                Fantasma activo
              </div>
            )}
            <div className="hidden lg:block text-[#7f8896]">
              Semilla {hud.seed}
            </div>
            <button
              type="button"
              onClick={onToggleTouchControls}
              aria-label={showTouchControls ? 'Ocultar controles táctiles' : 'Mostrar controles táctiles'}
              className={`pointer-events-auto px-2 py-1.5 border text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                showTouchControls
                  ? 'border-[#22d3ee] text-[#22d3ee]'
                  : 'border-[#2e333c] text-[#7f8896] hover:text-[#eaecef]'
              }`}
            >
              Táctil
            </button>
            <button
              type="button"
              onClick={onTogglePbr}
              aria-label={pbrEnabled ? 'Desactivar iluminación PBR WebGL2' : 'Activar iluminación PBR WebGL2'}
              className={`pointer-events-auto px-2 py-1.5 border text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                pbrEnabled
                  ? 'border-[#22d3ee] text-[#22d3ee]'
                  : 'border-[#2e333c] text-[#7f8896] hover:text-[#eaecef]'
              }`}
            >
              PBR
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Activar audio' : 'Silenciar audio'}
              className="pointer-events-auto p-1.5 border border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] hover:border-[#a7b0bd] transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Barra de integridad y fase del jefe */}
      {hud.boss && (hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[min(540px,calc(100%-2rem))] px-4 py-2 bg-[#141619]/92 border border-[#2e333c]">
          <div className="flex items-baseline justify-between gap-3 text-xs mb-1.5">
            <span className="font-semibold text-[#eaecef]">
              {hud.boss.name}
              <span className="text-[#7f8896] font-normal ml-2">
                Fase {hud.boss.phase}/3 · {hud.boss.phaseLabel}
                {hud.boss.weakNodesAlive > 0 ? ` · ${hud.boss.weakNodesAlive} nodos` : ''}
              </span>
            </span>
            <span className={`font-mono-tabular font-semibold ${hud.boss.phase === 3 ? 'text-[#fde68a]' : 'text-[#f59e0b]'}`}>
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <div className="relative h-2 w-full bg-[#2e333c] overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${hud.boss.phase === 3 ? 'bg-[#ea580c]' : 'bg-[#f59e0b]'}`}
              style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%` }}
            />
            <span aria-hidden="true" className="absolute top-0 bottom-0 left-[33.3%] w-px bg-[#141619]/90" />
            <span aria-hidden="true" className="absolute top-0 bottom-0 left-[66.6%] w-px bg-[#141619]/90" />
          </div>
        </div>
      )}

      {/* Tarjeta compacta de tutorial interactivo (4 pasos) */}
      {hud.phase === 'PLAYING' && hud.expeditionMode === 'tutorial' && hud.tutorialStep && (
        <div className="absolute top-14 left-5 w-[min(360px,calc(100%-2.5rem))] bg-[#141619]/94 border border-[#22d3ee]/80 p-4 space-y-2.5 text-xs">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular font-semibold text-[#22d3ee]">
              {hud.tutorialStep.completed
                ? 'Entrenamiento completado'
                : `Tutorial ${hud.tutorialStep.index + 1}/${hud.tutorialStep.total}`}
            </span>
            {!hud.tutorialStep.completed && (
              <button
                type="button"
                onClick={onSkipTutorial}
                className="text-[#a7b0bd] hover:text-[#eaecef] underline underline-offset-2 cursor-pointer"
              >
                Omitir
              </button>
            )}
          </div>
          <div className="font-display text-xl font-bold text-[#eaecef] leading-tight">
            {hud.tutorialStep.title}
          </div>
          <p className="text-[#a7b0bd] leading-relaxed">
            {hud.tutorialStep.instruction}
          </p>
          <div className="h-1.5 w-full bg-[#2e333c] overflow-hidden">
            <div
              className="h-full bg-[#22d3ee] transition-all duration-100"
              style={{ width: `${Math.round(hud.tutorialStep.progress * 100)}%` }}
            />
          </div>
          {hud.tutorialStep.completed && (
            <button
              type="button"
              onClick={onStart}
              className="w-full py-2 bg-[#22d3ee] text-[#111317] font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer"
            >
              Iniciar campaña
            </button>
          )}
        </div>
      )}

      {/* Aviso breve de cambio de bioma */}
      {hud.phase === 'PLAYING' && hud.expeditionMode !== 'tutorial' && !hud.boss && hud.biomeBannerTimer > 0 && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-5 py-2 bg-[#141619]/92 border border-[#22d3ee]/60 text-center space-y-0.5">
          <div className="font-display text-lg font-bold text-[#eaecef] leading-none">
            {hud.biomeName}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#a7b0bd]">
            {hud.biomeSubtitle}
          </div>
        </div>
      )}

      {/* Aviso breve de oleada o detonación en cadena */}
      {hud.phase === 'PLAYING' && hud.lastEventText && !hud.boss && hud.biomeBannerTimer <= 0 && hud.expeditionMode !== 'tutorial' && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#141619]/92 border border-[#2e333c] text-xs font-mono-tabular text-[#eaecef]">
          {hud.lastEventText}
        </div>
      )}

      {/* Barra de control durante reproducción de replay determinista */}
      {hud.phase === 'REPLAY' && (
        <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-center justify-between gap-4 px-5 py-2.5 bg-[#141619]/94 border-t border-[#22d3ee] text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono-tabular font-semibold text-[#22d3ee] whitespace-nowrap">
              REPLAY
            </span>
            <span className="text-[#a7b0bd] truncate">{hud.replayLabel}</span>
          </div>
          <div className="flex-1 min-w-[140px] max-w-sm h-1.5 bg-[#2e333c] overflow-hidden">
            <div
              className="h-full bg-[#22d3ee] transition-all duration-75"
              style={{ width: `${Math.round(hud.replayProgress * 100)}%` }}
            />
          </div>
          <div className="flex items-center gap-3 shrink-0 font-mono-tabular">
            <span className="text-[#eaecef]">{Math.round(hud.replayProgress * 100)}%</span>
            <button
              type="button"
              onClick={onToggleReplaySpeed}
              className="px-2.5 py-1 border border-[#2e333c] text-[#eaecef] hover:border-[#22d3ee] transition-colors cursor-pointer"
            >
              {hud.replaySpeed}x
            </button>
            <button
              type="button"
              onClick={onExitReplay}
              className="px-3 py-1 bg-[#22d3ee] text-[#111317] font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer"
            >
              Salir del replay
            </button>
          </div>
        </div>
      )}

      {/* Controles táctiles twin-stick multitouch (FR-012) */}
      {showTouchControls && hud.phase === 'PLAYING' && (
        <TouchControls
          onMoveStick={onMoveStick}
          onAimStick={onAimStick}
          onDriftChange={onDriftChange}
          onTurboChange={onTurboChange}
        />
      )}

      {/* Barra inferior compacta de telemetría de conducción y arma */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED' || hud.phase === 'CHOICE') && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 flex items-center justify-between gap-4 px-5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-[#141619]/90 border-t border-[#2e333c] text-xs">
          <div className="flex items-center gap-4 font-mono-tabular min-w-0">
            <span className="text-[#eaecef] font-semibold">{hud.speedKmh} km/h</span>
            <span className="text-[#7f8896]">·</span>
            <span className={hud.isDrifting ? (hud.driftBonusActive ? 'text-[#22d3ee] font-semibold' : 'text-[#f59e0b] font-semibold') : hud.isTurbo ? 'text-[#22d3ee] font-semibold' : 'text-[#a7b0bd]'}>
              {hud.isDrifting
                ? hud.driftBonusActive
                  ? `Derrape ${hud.slipDeg}° · +20% daño`
                  : `Derrape ${hud.slipDeg}°`
                : hud.isTurbo
                  ? 'Turbo activo'
                  : 'Tracción normal'}
            </span>
            <span className="hidden md:inline text-[#7f8896]">·</span>
            <span className="hidden md:inline text-[#a7b0bd] whitespace-nowrap">{chassis.name}</span>
            {hud.activeModules.length > 0 && (
              <>
                <span className="hidden xl:inline text-[#7f8896]">·</span>
                <span className="hidden xl:inline text-[#22d3ee] truncate">
                  {hud.activeModules.map((m) => m.name).join(' · ')}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2.5">
              <span className="text-[#a7b0bd] whitespace-nowrap">{weapon.shortName}</span>
              <div className="w-20 h-1.5 bg-[#2e333c] overflow-hidden">
                <div
                  className="h-full bg-[#eaecef]"
                  style={{ width: `${Math.round(hud.weaponCooldownRatio * 100)}%` }}
                />
              </div>
            </div>
            <span className="hidden lg:inline text-[#7f8896] font-mono-tabular whitespace-nowrap">
              WASD mover · Espacio derrape · Shift turbo · Clic disparar · P pausa
            </span>
            <span className="hidden sm:inline text-[#7f8896] font-mono-tabular whitespace-nowrap">
              {formatTime(hud.elapsedSec)}
            </span>
          </div>
        </div>
      )}

      {/* Pantalla inicial sobre arena solarizada viva */}
      {hud.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141619]/68 p-6">
          <div className="max-w-xl w-full bg-[#1c1f24] border border-[#2e333c] p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-mono-tabular text-[#22d3ee]">
                Prototipo piloto · @arcadekernel/*
              </p>
              <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#eaecef] leading-none">
                FRACTURE
              </h1>
              <p className="text-sm sm:text-base text-[#a7b0bd] leading-relaxed max-w-lg">
                Conducción cenital con derrape táctico y combate twin-stick en un sector industrial solarizado. Ejecutándose directamente sobre @arcadekernel/core, gameplay-kit, renderer-canvas y arcade-sound-kit.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#2e333c] text-xs">
              <div>
                <div className="text-[#7f8896]">Chasis activo</div>
                <div className="mt-1 font-semibold text-[#eaecef]">{chassis.name}</div>
              </div>
              <div>
                <div className="text-[#7f8896]">Arma primaria</div>
                <div className="mt-1 font-semibold text-[#eaecef]">{weapon.shortName}</div>
              </div>
              <div>
                <div className="text-[#7f8896]">Semilla sector</div>
                <div className="mt-1 font-mono-tabular font-semibold text-[#eaecef]">{hud.seed}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="px-6 py-3 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer whitespace-nowrap"
              >
                Iniciar campaña
              </button>
              <button
                type="button"
                onClick={onOpenGarage}
                className="px-5 py-3 border border-[#2e333c] text-[#eaecef] text-sm font-medium hover:border-[#a7b0bd] transition-colors cursor-pointer whitespace-nowrap"
              >
                Garaje
              </button>
              <button
                type="button"
                onClick={onStartTutorial}
                className="px-4 py-3 border border-[#2e333c] text-[#a7b0bd] text-sm font-medium hover:text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap"
              >
                Tutorial
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="ml-auto px-3 py-3 border border-[#2e333c] text-[#a7b0bd] hover:text-[#eaecef] text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{hud.muted ? 'Silenciado' : 'Audio'}</span>
              </button>
            </div>

            <div className="text-xs text-[#7f8896] flex flex-wrap gap-x-4 gap-y-1 font-mono-tabular">
              <span>WASD o flechas: conducir</span>
              <span>·</span>
              <span>Espacio: derrape</span>
              <span>·</span>
              <span>Shift: turbo</span>
              <span>·</span>
              <span>Ratón + clic: torreta</span>
            </div>
          </div>
        </div>
      )}

      {/* Pausa */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141619]/70 p-6">
          <div className="max-w-sm w-full bg-[#1c1f24] border border-[#2e333c] p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-4xl font-bold text-[#eaecef]">Expedición en pausa</h2>
              <p className="text-xs text-[#a7b0bd] font-mono-tabular">
                Sector {hud.sector} · {hud.enemiesRemaining} hostiles · {formatTime(hud.elapsedSec)}
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer"
              >
                Reanudar
              </button>
              <button
                type="button"
                onClick={onStart}
                className="w-full py-2.5 border border-[#2e333c] text-[#eaecef] text-sm font-medium hover:border-[#a7b0bd] transition-colors cursor-pointer"
              >
                Reiniciar sector
              </button>
              <button
                type="button"
                onClick={onOpenGarage}
                className="w-full py-2.5 border border-[#2e333c] text-[#a7b0bd] text-sm font-medium hover:text-[#eaecef] hover:border-[#a7b0bd] transition-colors cursor-pointer"
              >
                Volver al garaje
              </button>
            </div>
            <button
              type="button"
              onClick={onTogglePause}
              className="sr-only"
            >
              Alternar pausa
            </button>
          </div>
        </div>
      )}

      {/* Encrucijada de rutas bifurcadas de riesgo-recompensa (GDR-005) */}
      {hud.phase === 'CHOICE' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141619]/76 p-6">
          <div className="max-w-3xl w-full bg-[#1c1f24] border border-[#2e333c] p-7 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono-tabular text-[#22d3ee]">
                Sector {hud.sector} despejado · Encrucijada táctica
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold text-[#eaecef] leading-none">
                Elige ruta hacia el sector {hud.sector + 1}
              </h2>
              <p className="text-xs sm:text-sm text-[#a7b0bd]">
                Cada desvío instala un módulo permanente en el chasis y ajusta la presión de enemigos y barriles reactivos.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hud.routeChoices.map((choice) => {
                const isRisky = choice.riskTier === 'Alto' || choice.riskTier === 'Crítico';
                return (
                  <div
                    key={choice.id}
                    className="flex flex-col justify-between gap-5 bg-[#141619] border border-[#2e333c] hover:border-[#22d3ee] transition-colors p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-2xl font-bold text-[#eaecef]">
                          {choice.routeName}
                        </h3>
                        <span
                          className={`text-xs font-mono-tabular font-semibold whitespace-nowrap ${
                            isRisky ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                          }`}
                        >
                          Riesgo {choice.riskTier}
                        </span>
                      </div>
                      <p className="text-xs text-[#a7b0bd] leading-relaxed">
                        {choice.description}
                      </p>
                      <div className="pt-3 border-t border-[#2e333c] space-y-1.5 text-xs">
                        <div className="text-[#7f8896]">Módulo incluido</div>
                        <div className="font-semibold text-[#22d3ee]">{choice.moduleName}</div>
                        <div className="text-[#a7b0bd]">{choice.moduleEffect}</div>
                      </div>
                      <div className="pt-2 border-t border-[#2e333c] text-xs font-mono-tabular text-[#eaecef]">
                        {choice.rewardSummary}
                      </div>
                      {choice.nextIsBoss && (
                        <div className="text-xs font-mono-tabular text-[#f59e0b]">
                          Alerta: Sector de jefe · {choice.nextBossName ?? 'Jefe del sector'}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectRoute(choice.id)}
                      className={`w-full py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        isRisky
                          ? 'bg-[#f59e0b] text-[#111317] hover:bg-[#fbbf24]'
                          : 'bg-[#22d3ee] text-[#111317] hover:bg-[#67e8f9]'
                      }`}
                    >
                      Elegir ruta
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Victoria de campaña (Sector 6) con acceso a modo infinito y replay compartible */}
      {hud.phase === 'VICTORY' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141619]/80 p-6 overflow-y-auto">
          <div className="max-w-xl w-full bg-[#1c1f24] border border-[#22d3ee] p-8 space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-mono-tabular text-[#22d3ee]">
                Campaña completada · {hud.biomeName} · Semilla {hud.seed}
              </p>
              <h2 className="font-display text-5xl font-bold text-[#eaecef]">Sector asegurado</h2>
              <p className="text-xs sm:text-sm text-[#a7b0bd]">
                El Soberano de Escoria Mk-V ha caído. Puedes guardar y compartir el replay verificado o continuar en modo infinito.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#2e333c]">
              <div>
                <div className="text-xs text-[#7f8896]">Puntuación</div>
                <div className="font-display text-3xl font-bold text-[#eaecef] tabular-nums">
                  {hud.score.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Mejor marca</div>
                <div className="font-display text-3xl font-bold text-[#22d3ee] tabular-nums">
                  {hud.bestScore.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Tiempo total</div>
                <div className="font-mono-tabular text-xl font-semibold text-[#eaecef]">{formatTime(hud.elapsedSec)}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Desmantelados</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#eaecef]">{hud.kills}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Cadenas</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#f59e0b]">{hud.chainDetonations}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Chatarra</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#eaecef]">{hud.scrap}</div>
              </div>
            </div>

            {replayVerification && (
              <div className="space-y-2.5">
                <div className="px-4 py-2.5 bg-[#141619] border border-[#2e333c] text-xs font-mono-tabular flex flex-wrap items-center justify-between gap-2">
                  <span className={replayVerification.verified ? 'text-[#22d3ee] font-semibold' : 'text-[#f59e0b] font-semibold'}>
                    {replayVerification.verified
                      ? 'Replay verificado · 0 divergencias'
                      : `Divergencia detectada en tick ${replayVerification.divergenceTick}`}
                  </span>
                  <span className="text-[#a7b0bd]">
                    Hash {replayVerification.finalHash} · {replayVerification.totalTicks} ticks
                  </span>
                </div>
                {exportedCode && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono-tabular text-[#a7b0bd]">
                      Código portable (puedes copiarlo manualmente si el portapapeles está bloqueado)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={exportedCode}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-3 py-2 bg-[#141619] border border-[#2e333c] text-xs font-mono-tabular text-[#22d3ee]"
                    />
                  </div>
                )}
              </div>
            )}

            {shareNotice && (
              <div className="text-xs font-mono-tabular text-[#22d3ee]">{shareNotice}</div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onContinueEndless}
                className="px-6 py-3 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer whitespace-nowrap"
              >
                Continuar en modo infinito
              </button>
              {canSaveReplay && !replayVerification && (
                <button
                  type="button"
                  onClick={onSaveReplay}
                  className="px-5 py-3 border border-[#22d3ee] text-[#22d3ee] text-sm font-medium hover:bg-[#22d3ee]/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Guardar y verificar replay
                </button>
              )}
              {replayVerification && (
                <button
                  type="button"
                  onClick={onExportLastReplayCode}
                  className="px-5 py-3 border border-[#22d3ee] text-[#22d3ee] text-sm font-medium hover:bg-[#22d3ee]/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Copiar código
                </button>
              )}
              <button
                type="button"
                onClick={onCopySeedLink}
                className="px-4 py-3 border border-[#2e333c] text-[#a7b0bd] text-sm font-medium hover:text-[#eaecef] hover:border-[#a7b0bd] transition-colors cursor-pointer whitespace-nowrap"
              >
                Compartir semilla
              </button>
              <button
                type="button"
                onClick={onOpenGarage}
                className="px-5 py-3 border border-[#2e333c] text-[#eaecef] text-sm font-medium hover:border-[#a7b0bd] transition-colors cursor-pointer whitespace-nowrap"
              >
                Volver al garaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resumen final / Reintento */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141619]/78 p-6 overflow-y-auto">
          <div className="max-w-lg w-full bg-[#1c1f24] border border-[#2e333c] p-8 space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-mono-tabular text-[#f59e0b]">
                Integridad agotada · {sectorLabel} · {hud.seed}
              </p>
              <h2 className="font-display text-5xl font-bold text-[#eaecef]">Resumen de expedición</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#2e333c]">
              <div>
                <div className="text-xs text-[#7f8896]">Puntuación</div>
                <div className="font-display text-3xl font-bold text-[#eaecef] tabular-nums">
                  {hud.score.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Mejor marca</div>
                <div className="font-display text-3xl font-bold text-[#22d3ee] tabular-nums">
                  {hud.bestScore.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Sector alcanzado</div>
                <div className="font-display text-3xl font-bold text-[#eaecef] tabular-nums">{hud.sector}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Desmantelados</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#eaecef]">{hud.kills}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Cadenas</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#f59e0b]">{hud.chainDetonations}</div>
              </div>
              <div>
                <div className="text-xs text-[#7f8896]">Tiempo</div>
                <div className="font-mono-tabular text-lg font-semibold text-[#eaecef]">{formatTime(hud.elapsedSec)}</div>
              </div>
            </div>

            {replayVerification && (
              <div className="space-y-2.5">
                <div className="px-4 py-2.5 bg-[#141619] border border-[#2e333c] text-xs font-mono-tabular flex flex-wrap items-center justify-between gap-2">
                  <span className={replayVerification.verified ? 'text-[#22d3ee] font-semibold' : 'text-[#f59e0b] font-semibold'}>
                    {replayVerification.verified
                      ? 'Replay verificado · 0 divergencias'
                      : `Divergencia detectada en tick ${replayVerification.divergenceTick}`}
                  </span>
                  <span className="text-[#a7b0bd]">
                    Hash {replayVerification.finalHash} · {replayVerification.totalTicks} ticks
                  </span>
                </div>
                {exportedCode && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono-tabular text-[#a7b0bd]">
                      Código portable de replay
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={exportedCode}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-3 py-2 bg-[#141619] border border-[#2e333c] text-xs font-mono-tabular text-[#22d3ee]"
                    />
                  </div>
                )}
              </div>
            )}

            {shareNotice && (
              <div className="text-xs font-mono-tabular text-[#22d3ee]">{shareNotice}</div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="px-6 py-3 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reintentar
              </button>
              {canSaveReplay && !replayVerification && (
                <button
                  type="button"
                  onClick={onSaveReplay}
                  className="px-5 py-3 border border-[#22d3ee] text-[#22d3ee] text-sm font-medium hover:bg-[#22d3ee]/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Guardar y verificar replay
                </button>
              )}
              {replayVerification && (
                <button
                  type="button"
                  onClick={onExportLastReplayCode}
                  className="px-5 py-3 border border-[#22d3ee] text-[#22d3ee] text-sm font-medium hover:bg-[#22d3ee]/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Copiar código
                </button>
              )}
              <button
                type="button"
                onClick={onOpenGarage}
                className="px-5 py-3 border border-[#2e333c] text-[#eaecef] text-sm font-medium hover:border-[#a7b0bd] transition-colors cursor-pointer whitespace-nowrap"
              >
                Cambiar equipamiento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
