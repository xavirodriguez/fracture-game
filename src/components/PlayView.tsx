import type { RefObject } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { RadioTransmissionBanner } from './RadioTransmissionBanner';
import { TouchControls } from './TouchControls';
import { FractureBar, FractureButton, FractureToggle } from './ui/FractureUI';
import type {
  EvacuationLevel,
  FractureHudSnapshot,
  NarrativeTransmission,
  OpenQuestionId,
  ReplayVerificationResult,
  ValveStatus,
} from '../fracture/types';
import {
  getLocalizedChassis,
  getLocalizedHpLabel,
  getLocalizedRiskTier,
  getLocalizedWeapon,
} from '../fracture/i18n';
import { CAMPAIGN_FINAL_SECTOR } from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';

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
  activeTransmission?: NarrativeTransmission | null;
  onDismissTransmission?: () => void;
  reducedMotion?: boolean;
  episodeNumber?: number;
  openQuestionId?: OpenQuestionId;
  evacuationLevel?: EvacuationLevel;
  valveStatus?: ValveStatus;
  onInteractHoldChange?: (active: boolean) => void;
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
  activeTransmission = null,
  onDismissTransmission = () => {},
  reducedMotion = false,
  episodeNumber = 1,
  openQuestionId = 'q_who_is_calling',
  evacuationLevel = 'minimal',
  valveStatus = 'pending',
  onInteractHoldChange,
}: PlayViewProps) {
  const { locale, intlLocale, messages, fmt } = useI18n();
  const epQuestion = messages.narrative.episode.openQuestions[openQuestionId];
  const chassis = getLocalizedChassis(hud.chassisId, locale);
  const weapon = getLocalizedWeapon(hud.weaponId, locale);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const turboPct = Math.max(0, Math.min(100, (hud.turbo / hud.turboMax) * 100));
  const sectorLabel =
    hud.expeditionMode === 'tutorial'
      ? messages.hud.tutorial
      : hud.expeditionMode === 'endless'
        ? fmt(messages.hud.endlessShort, { sector: hud.sector })
        : fmt(messages.hud.sectorOf, { sector: hud.sector, total: CAMPAIGN_FINAL_SECTOR });

  return (
    <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#0B0C0F]">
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

      {/* Franja superior compacta de HUD: sobria para que la arena mande */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED' || hud.phase === 'CHOICE' || hud.phase === 'REPLAY') && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-center justify-between gap-2 sm:gap-5 px-2.5 sm:px-5 py-2 bg-[#0B0C0F]/82 border-b border-[#2E323C]/90">
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <div className="flex items-center gap-2 min-w-[96px] sm:min-w-[184px]">
              <div className="space-y-1 flex-1">
                <div className="flex items-baseline justify-between gap-1.5 text-[11px]">
                  <span className="hidden sm:inline text-[#9296A1]">{messages.hud.integrity}</span>
                  <span className="sm:hidden text-[#9296A1]">{messages.hud.hpShort}</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      hud.integrityAlert ? 'text-[#FF4D6D] anim-fracture-alert' : 'text-[#F4F3EF]'
                    }`}
                  >
                    {hud.hp}/{hud.maxHp}
                    <span className="hidden sm:inline font-normal text-[#9296A1] ml-1.5">
                      {getLocalizedHpLabel(hud.hpLabel, locale)}
                    </span>
                  </span>
                </div>
                <FractureBar
                  value={hpPct}
                  tone={hud.integrityAlert ? 'error' : 'neutral'}
                  heightClass="h-1"
                />
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2.5 min-w-[126px]">
              <div className="space-y-1 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="text-[#9296A1]">{messages.hud.turbo}</span>
                  <span className="font-mono-tabular text-[#F4F3EF]">{hud.turbo}%</span>
                </div>
                <FractureBar
                  value={turboPct}
                  tone={hud.isTurbo ? 'accent' : 'neutral'}
                  heightClass="h-1"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-5 text-[11px] font-mono-tabular shrink-0">
            <div className="flex items-baseline gap-2">
              <span className="text-[#F4F3EF] font-bold">{sectorLabel}</span>
              {hud.expeditionMode !== 'tutorial' && (
                <span className="hidden xl:inline text-[#9296A1]">{hud.biomeName}</span>
              )}
            </div>
            <div className="hidden sm:block">
              <span className="text-[#9296A1] mr-1.5">{messages.hud.hostiles}</span>
              <span className="text-[#FF633D] font-bold">{hud.enemiesRemaining}</span>
            </div>
            <div className="hidden md:block">
              <span className="text-[#9296A1] mr-1.5">{messages.hud.scrap}</span>
              <span className="text-[#E8C15D]">{hud.scrap}</span>
            </div>
            <div>
              <span className="hidden sm:inline text-[#9296A1] mr-1.5">{messages.hud.score}</span>
              <span className="text-[#F4F3EF] font-bold">{hud.score.toLocaleString(intlLocale)}</span>
            </div>
            {hud.scoreMultiplier > 1 && (
              <div className="text-[#E8C15D] font-bold">
                x{hud.scoreMultiplier.toFixed(2)}
              </div>
            )}
            {hud.combo > 1 && (
              <div
                key={hud.combo}
                className="text-[#FF633D] font-bold anim-fracture-pop"
              >
                x{hud.combo}
              </div>
            )}
            {hud.ghostActive && hud.phase === 'PLAYING' && (
              <div className="hidden lg:block text-[#9296A1]">
                {messages.common.ghost}
              </div>
            )}
            <div className="hidden xl:block text-[#9296A1]">
              {hud.seed}
            </div>
            <div className="pointer-events-auto flex items-center gap-1.5 pl-1 border-l border-[#2E323C]">
              <FractureToggle
                active={showTouchControls}
                onClick={onToggleTouchControls}
                label={messages.hud.touch}
                ariaLabel={showTouchControls ? messages.hud.touchHide : messages.hud.touchShow}
                className="px-2 sm:px-2.5"
              />
              <FractureToggle
                active={pbrEnabled}
                onClick={onTogglePbr}
                label={messages.hud.pbr}
                ariaLabel={pbrEnabled ? messages.hud.pbrDisable : messages.hud.pbrEnable}
                className="hidden sm:inline-flex"
              />
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? messages.common.unmuteAudio : messages.common.muteAudio}
                aria-pressed={hud.muted}
                className="p-1.5 border border-[#2E323C] text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58] transition-colors cursor-pointer fracture-focus"
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transpondedor compacto de Vela (siempre visible durante la expedición) */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') &&
        hud.expeditionMode !== 'tutorial' &&
        hud.transponder && (
          <div className="pointer-events-none absolute bottom-4 left-4 w-[min(270px,calc(100%-2rem))] bg-[#0B0C0F]/86 border border-[#2E323C] px-3 py-2 space-y-1 z-10">
            <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono-tabular">
              <span className="font-bold text-[#E8C15D]">{messages.narrative.transponder.label}</span>
              <span className="text-[#C8CBD2]">
                {fmt(messages.narrative.transponder.fragmentsTag, {
                  count: hud.transponder.fragments,
                  total: hud.transponder.totalFragments,
                })}
                {' · '}
                {fmt(messages.narrative.transponder.signalTag, {
                  pct: Math.round(hud.transponder.signalStrength * 100),
                })}
                {hud.transponder.delayed ? ` · ${messages.narrative.transponder.delayedTag}` : ''}
              </span>
            </div>
            <FractureBar
              value={Math.round(hud.transponder.signalStrength * 100)}
              tone={hud.transponder.delayed ? 'warning' : 'accent'}
              heightClass="h-1"
            />
            <p className="text-[11px] text-[#F4F3EF]/85 truncate">
              {messages.narrative.transponder.previewLines[
                Math.min(
                  messages.narrative.transponder.previewLines.length - 1,
                  hud.transponder.fragments,
                )
              ]}
            </p>
            {hud.discharge && hud.discharge.phase !== 'idle' && (
              <div className="pt-0.5 text-[11px] font-mono-tabular text-[#22D3EE]">
                {messages.narrative.discharge.heading} ·{' '}
                {hud.discharge.phase === 'warning'
                  ? messages.narrative.discharge.warning
                  : hud.discharge.phase === 'surge'
                    ? messages.narrative.discharge.surge
                    : messages.narrative.discharge.interrupted}
              </div>
            )}
          </div>
        )}

      {/* Acción mantenida en partida para desmontar la válvula secundaria (cap. 2) */}
      {hud.phase === 'PLAYING' &&
        hud.valveInteract &&
        hud.valveInteract.status !== 'dismantled' &&
        hud.valveInteract.inRange && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                onInteractHoldChange?.(true);
              }}
              onPointerUp={() => onInteractHoldChange?.(false)}
              onPointerCancel={() => onInteractHoldChange?.(false)}
              onPointerLeave={() => onInteractHoldChange?.(false)}
              onBlur={() => onInteractHoldChange?.(false)}
              className="relative overflow-hidden min-h-[44px] px-5 py-2 border border-[#FF633D] bg-[#0B0C0F]/95 text-[#F4F3EF] text-xs font-mono-tabular font-semibold tracking-wide cursor-pointer select-none touch-none fracture-focus"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-[#FF633D]/40"
                style={{ width: `${Math.round(hud.valveInteract.holdProgress * 100)}%` }}
              />
              <span className="relative z-10">
                {hud.valveInteract.holdProgress > 0.01
                  ? fmt(messages.narrative.transponder.holdingValveBtn, {
                      pct: Math.round(hud.valveInteract.holdProgress * 100),
                    })
                  : messages.narrative.transponder.holdValveBtn}
              </span>
            </button>
            <span className="text-[11px] font-mono-tabular text-[#E8C15D] bg-[#0B0C0F]/80 px-2 py-0.5">
              {messages.narrative.transponder.holdValveHint}
            </span>
          </div>
        )}

      {/* Barra de integridad y fase del jefe */}
      {hud.boss && (hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <div className="pointer-events-none absolute top-12 sm:top-13 left-1/2 -translate-x-1/2 w-[min(520px,calc(100%-2rem))] px-4 py-2 bg-[#0B0C0F]/88 border border-[#2E323C] border-b-[#FF4D6D]/70">
          <div className="flex items-baseline justify-between gap-3 text-xs mb-1.5">
            <span className="font-display font-bold text-[#F4F3EF] tracking-tight">
              {hud.boss.name}
              <span className="font-sans text-[#9296A1] font-normal ml-2 text-[11px]">
                {fmt(messages.hud.bossPhaseOf, { phase: hud.boss.phase, label: hud.boss.phaseLabel })}
                {hud.boss.weakNodesAlive > 0
                  ? fmt(messages.hud.bossNodes, { count: hud.boss.weakNodesAlive })
                  : ''}
              </span>
            </span>
            <span className={`font-mono-tabular font-bold text-[11px] ${hud.boss.phase === 3 ? 'text-[#FF4D6D]' : 'text-[#E8C15D]'}`}>
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <FractureBar
            value={(hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100}
            tone={hud.boss.phase === 3 ? 'error' : 'warning'}
            segments={3}
            heightClass="h-1.5"
          />
        </div>
      )}

      {/* Tarjeta compacta de tutorial interactivo */}
      {hud.phase === 'PLAYING' && hud.expeditionMode === 'tutorial' && hud.tutorialStep && (
        <div className="absolute top-14 left-4 sm:left-5 w-[min(340px,calc(100%-2rem))] bg-[#0B0C0F]/92 border border-[#2E323C] border-l-2 border-l-[#FF633D] p-4 space-y-2.5 text-xs anim-fracture-settle">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular font-bold text-[#FF633D]">
              {hud.tutorialStep.completed
                ? messages.hud.trainingDone
                : fmt(messages.hud.stepOf, {
                    index: hud.tutorialStep.index + 1,
                    total: hud.tutorialStep.total,
                  })}
            </span>
            {!hud.tutorialStep.completed && (
              <button
                type="button"
                onClick={onSkipTutorial}
                className="text-[#9296A1] hover:text-[#F4F3EF] underline underline-offset-2 cursor-pointer fracture-focus"
              >
                {messages.common.skip}
              </button>
            )}
          </div>
          <div className="font-display text-lg font-bold text-[#F4F3EF] leading-tight">
            {hud.tutorialStep.title}
          </div>
          <p className="text-[#9296A1] leading-relaxed">
            {hud.tutorialStep.instruction}
          </p>
          <FractureBar
            value={Math.round(hud.tutorialStep.progress * 100)}
            tone={hud.tutorialStep.completed ? 'success' : 'accent'}
            heightClass="h-1"
          />
          {hud.tutorialStep.completed && (
            <FractureButton variant="primary" size="md" onClick={onStart} className="w-full">
              {messages.hud.startCampaign}
            </FractureButton>
          )}
        </div>
      )}

      {/* Aviso breve de cambio de bioma */}
      {hud.phase === 'PLAYING' && hud.expeditionMode !== 'tutorial' && !hud.boss && hud.biomeBannerTimer > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-5 py-2 bg-[#0B0C0F]/88 border-y border-[#FF633D]/55 text-center space-y-0.5 anim-fracture-settle"
        >
          <div className="font-display text-lg font-bold text-[#F4F3EF] leading-none">
            {hud.biomeName}
          </div>
          <div className="text-[11px] font-mono-tabular text-[#9296A1]">
            {hud.biomeSubtitle}
          </div>
        </div>
      )}

      {/* Aviso breve de oleada o detonación en cadena */}
      {hud.phase === 'PLAYING' && hud.lastEventText && !hud.boss && hud.biomeBannerTimer <= 0 && hud.expeditionMode !== 'tutorial' && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#0B0C0F]/86 border border-[#2E323C] text-[11px] font-mono-tabular text-[#F4F3EF]"
        >
          {hud.lastEventText}
        </div>
      )}

      {/* Transmisión narrativa por radio (no bloqueante, ausente en replays) */}
      {(hud.phase === 'PLAYING' || hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') &&
        activeTransmission && (
          <RadioTransmissionBanner
            transmission={activeTransmission}
            reducedMotion={reducedMotion}
            delayedRoute={hud.delayedRoute}
            onDismiss={onDismissTransmission}
          />
        )}

      {/* Barra de control durante reproducción de replay */}
      {hud.phase === 'REPLAY' && (
        <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-center justify-between gap-4 px-4 sm:px-5 py-2.5 bg-[#0B0C0F]/92 border-t border-[#FF633D]/60 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono-tabular font-bold text-[#FF633D] whitespace-nowrap">
              {messages.common.replay}
            </span>
            <span className="text-[#9296A1] truncate">{hud.replayLabel}</span>
          </div>
          <div className="flex-1 min-w-[140px] max-w-sm">
            <FractureBar value={Math.round(hud.replayProgress * 100)} tone="accent" heightClass="h-1" />
          </div>
          <div className="flex items-center gap-2.5 shrink-0 font-mono-tabular">
            <span className="text-[#F4F3EF]">{Math.round(hud.replayProgress * 100)}%</span>
            <FractureButton variant="secondary" size="sm" onClick={onToggleReplaySpeed}>
              {hud.replaySpeed}x
            </FractureButton>
            <FractureButton variant="primary" size="sm" onClick={onExitReplay}>
              {messages.common.exit}
            </FractureButton>
          </div>
        </div>
      )}

      {/* Controles táctiles twin-stick multitouch */}
      {showTouchControls && hud.phase === 'PLAYING' && (
        <TouchControls
          onMoveStick={onMoveStick}
          onAimStick={onAimStick}
          onDriftChange={onDriftChange}
          onTurboChange={onTurboChange}
        />
      )}

      {/* Barra inferior compacta de telemetría */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED' || hud.phase === 'CHOICE') && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 flex items-center justify-between gap-4 px-3.5 sm:px-5 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] bg-[#0B0C0F]/82 border-t border-[#2E323C]/90 text-[11px]">
          <div className="flex items-center gap-3 sm:gap-4 font-mono-tabular min-w-0">
            <span className="text-[#F4F3EF] font-bold">{hud.speedKmh} km/h</span>
            <span className="text-[#454A58]">|</span>
            <span
              className={
                hud.isDrifting
                  ? hud.driftBonusActive
                    ? 'text-[#3DDC97] font-bold'
                    : 'text-[#E8C15D] font-bold'
                  : hud.isTurbo
                    ? 'text-[#FF633D] font-bold'
                    : 'text-[#9296A1]'
              }
            >
              {hud.isDrifting
                ? hud.driftBonusActive
                  ? fmt(messages.hud.driftBonus, { deg: hud.slipDeg })
                  : fmt(messages.hud.driftAngle, { deg: hud.slipDeg })
                : hud.isTurbo
                  ? messages.hud.turboActive
                  : messages.hud.normalTraction}
            </span>
            <span className="hidden md:inline text-[#454A58]">|</span>
            <span className="hidden md:inline text-[#9296A1] whitespace-nowrap">{chassis.name}</span>
            {hud.activeModules.length > 0 && (
              <>
                <span className="hidden xl:inline text-[#454A58]">|</span>
                <span className="hidden xl:inline text-[#F4F3EF] truncate">
                  {hud.activeModules.map((m) => m.name).join(' · ')}
                </span>
              </>
            )}
            {hud.activeSynergies && hud.activeSynergies.length > 0 && (
              <>
                <span className="hidden lg:inline text-[#454A58]">|</span>
                <span className="hidden lg:inline text-[#E8C15D] font-mono-tabular whitespace-nowrap">
                  {messages.synergies.badgeLabel}: {hud.activeSynergies.map((id) => messages.synergies[id].name).join(' · ')}
                </span>
              </>
            )}
            {hud.weather && (
              <>
                <span className="text-[#454A58]">|</span>
                <span className="text-[#E8C15D] font-mono-tabular whitespace-nowrap">
                  {hud.weather.kind === 'crosswind'
                    ? Math.cos(hud.weather.windAngle) >= 0
                      ? '→ '
                      : '← '
                    : hud.weather.kind === 'rain'
                      ? '/// '
                      : '≈ '}
                  {messages.weather[hud.weather.kind].name} ·{' '}
                  {hud.weather.phase === 'warning'
                    ? messages.weather.warningTag
                    : hud.weather.phase === 'clearing'
                      ? messages.weather.clearingTag
                      : `${Math.max(0, Math.ceil(hud.weather.duration - hud.weather.timer))}s`}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 sm:gap-5">
            <div className="flex items-center gap-2.5">
              <span className="text-[#9296A1] whitespace-nowrap">{weapon.shortName}</span>
              <FractureBar
                value={Math.round(hud.weaponCooldownRatio * 100)}
                tone={hud.weaponCooldownRatio >= 0.99 ? 'accent' : 'neutral'}
                heightClass="h-1"
                className="w-16 sm:w-20"
              />
            </div>
            <span className="hidden lg:inline text-[#9296A1] font-mono-tabular whitespace-nowrap">
              {messages.hud.controlsHint}
            </span>
            <span className="hidden sm:inline text-[#9296A1] font-mono-tabular whitespace-nowrap">
              {formatTime(hud.elapsedSec)}
            </span>
          </div>
        </div>
      )}

      {/* Pantalla de título: arena viva de fondo + identidad de fractura limpia */}
      {hud.phase === 'TITLE_MENU' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fracture-title-heading"
          className="absolute inset-0 flex items-center justify-center bg-[#0B0C0F]/64 p-5 sm:p-8"
        >
          <div className="relative max-w-xl w-full bg-[#17191F]/96 border border-[#2E323C] p-7 sm:p-10 space-y-7 clip-fracture-md anim-fracture-settle">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 w-16 h-[2px] bg-[#FF633D]"
            />

            <div className="space-y-4">
              <div className="relative select-none">
                <h1
                  id="fracture-title-heading"
                  className="font-display text-5xl sm:text-7xl font-bold tracking-[-0.03em] text-[#F4F3EF] leading-none anim-fracture-top"
                >
                  FRACT
                  <span aria-hidden="true" className="inline-block w-[3px] sm:w-[4px] h-[0.72em] mx-[2px] bg-[#FF633D] -skew-x-18 align-baseline translate-y-[0.04em]" />
                  URE
                </h1>
              </div>
              <p className="text-sm sm:text-base text-[#9296A1] leading-relaxed max-w-md anim-fracture-bottom">
                {messages.title.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 border-y border-[#2E323C] text-xs">
              <div>
                <div className="text-[#9296A1]">{messages.title.chassis}</div>
                <div className="mt-0.5 font-medium text-[#F4F3EF]">{chassis.name}</div>
              </div>
              <span aria-hidden="true" className="hidden sm:block h-6 w-px bg-[#2E323C]" />
              <div>
                <div className="text-[#9296A1]">{messages.title.weapon}</div>
                <div className="mt-0.5 font-medium text-[#F4F3EF]">{weapon.shortName}</div>
              </div>
              <span aria-hidden="true" className="hidden sm:block h-6 w-px bg-[#2E323C]" />
              <div>
                <div className="text-[#9296A1]">{messages.title.seed}</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-[#F4F3EF]">{hud.seed}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <FractureButton variant="primary" size="lg" onClick={onStart} className="px-7">
                {messages.title.startCampaign}
              </FractureButton>
              <FractureButton variant="secondary" size="lg" onClick={onOpenGarage}>
                {messages.common.garage}
              </FractureButton>
              <FractureButton variant="ghost" size="lg" onClick={onStartTutorial}>
                {messages.common.tutorial}
              </FractureButton>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? messages.common.unmuteAudio : messages.common.muteAudio}
                aria-pressed={hud.muted}
                className="ml-auto px-3 py-3 border border-[#2E323C] text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58] text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap fracture-focus"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{hud.muted ? messages.common.muted : messages.common.audio}</span>
              </button>
            </div>

            <div className="text-[11px] text-[#9296A1] flex flex-wrap gap-x-3 gap-y-1 font-mono-tabular">
              <span>{messages.title.hintMove}</span>
              <span className="text-[#454A58]">·</span>
              <span>{messages.title.hintDrift}</span>
              <span className="text-[#454A58]">·</span>
              <span>{messages.title.hintTurbo}</span>
              <span className="text-[#454A58]">·</span>
              <span>{messages.title.hintFire}</span>
            </div>
          </div>
        </div>
      )}

      {/* Pausa */}
      {hud.phase === 'PAUSED' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fracture-pause-heading"
          className="absolute inset-0 flex items-center justify-center bg-[#0B0C0F]/72 p-6"
        >
          <div className="relative max-w-sm w-full bg-[#17191F] border border-[#2E323C] p-7 space-y-6 clip-fracture-md anim-fracture-settle">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 w-12 h-[2px] bg-[#FF633D]"
            />
            <div className="space-y-1.5">
              <h2
                id="fracture-pause-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]"
              >
                {messages.pause.heading}
              </h2>
              <p className="text-xs text-[#9296A1] font-mono-tabular">
                {fmt(messages.pause.meta, {
                  sector: hud.sector,
                  enemies: hud.enemiesRemaining,
                  time: formatTime(hud.elapsedSec),
                })}
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <FractureButton variant="primary" size="lg" onClick={onResume} className="w-full">
                {messages.pause.resume}
              </FractureButton>
              <FractureButton variant="secondary" size="lg" onClick={onStart} className="w-full">
                {messages.pause.restartSector}
              </FractureButton>
              <FractureButton variant="ghost" size="lg" onClick={onOpenGarage} className="w-full">
                {messages.pause.backToGarage}
              </FractureButton>
            </div>
            <button type="button" onClick={onTogglePause} className="sr-only">
              {messages.pause.toggleAria}
            </button>
          </div>
        </div>
      )}

      {/* Encrucijada de rutas */}
      {hud.phase === 'CHOICE' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fracture-choice-heading"
          className="absolute inset-0 flex items-center justify-center bg-[#0B0C0F]/78 p-5 sm:p-6 overflow-y-auto"
        >
          <div className="relative max-w-3xl w-full bg-[#17191F] border border-[#2E323C] p-6 sm:p-8 space-y-6 clip-fracture-md anim-fracture-settle">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#2E323C] pb-4">
              <h2
                id="fracture-choice-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]"
              >
                {fmt(messages.choice.heading, { sector: hud.sector + 1 })}
              </h2>
              <span className="text-xs font-mono-tabular text-[#9296A1]">
                {fmt(messages.choice.cleared, { sector: hud.sector })}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {hud.routeChoices.map((choice) => {
                const isRisky = choice.riskTier === 'Alto' || choice.riskTier === 'Crítico';
                return (
                  <div
                    key={choice.id}
                    className={`flex flex-col justify-between gap-5 p-5 border-t-2 transition-colors ${
                      isRisky
                        ? 'bg-[#22252D]/70 border-t-[#FF633D] border-x border-b border-x-[#2E323C] border-b-[#2E323C]'
                        : 'bg-[#0B0C0F]/70 border-t-[#454A58] border-x border-b border-x-[#2E323C] border-b-[#2E323C]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-2xl font-bold text-[#F4F3EF]">
                          {choice.routeName}
                        </h3>
                        <span
                          className={`text-xs font-mono-tabular font-bold whitespace-nowrap ${
                            isRisky ? 'text-[#FF633D]' : 'text-[#3DDC97]'
                          }`}
                        >
                          {fmt(messages.choice.riskLabel, {
                            tier: getLocalizedRiskTier(choice.riskTier, locale),
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-[#9296A1] leading-relaxed">
                        {choice.description}
                      </p>
                      <div className="pt-3 border-t border-[#2E323C] space-y-1 text-xs">
                        <div className="text-[#9296A1]">{messages.choice.moduleLabel}</div>
                        <div className="font-semibold text-[#F4F3EF]">{choice.moduleName}</div>
                        <div className="text-[#9296A1]">{choice.moduleEffect}</div>
                        {choice.completesSynergyId && (
                          <div className="pt-1.5 text-[#E8C15D] font-mono-tabular font-semibold">
                            {fmt(messages.synergies.completesPrefix, {
                              name: messages.synergies[choice.completesSynergyId].name,
                            })}
                          </div>
                        )}
                      </div>
                      <div className="pt-2 border-t border-[#2E323C] text-xs font-mono-tabular text-[#E8C15D]">
                        {choice.rewardSummary}
                      </div>
                      {choice.nextIsBoss && (
                        <div className="text-xs font-mono-tabular font-bold text-[#FF4D6D]">
                          {fmt(messages.choice.bossAlert, {
                            name: choice.nextBossName ?? messages.sim.bossGeneric,
                          })}
                        </div>
                      )}
                    </div>

                    <FractureButton
                      variant={isRisky ? 'primary' : 'secondary'}
                      size="lg"
                      onClick={() => onSelectRoute(choice.id)}
                      className="w-full"
                    >
                      {messages.choice.selectRoute}
                    </FractureButton>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Victoria de campaña */}
      {hud.phase === 'VICTORY' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fracture-victory-heading"
          className="absolute inset-0 flex items-center justify-center bg-[#0B0C0F]/82 p-5 sm:p-6 overflow-y-auto"
        >
          <div className="relative max-w-xl w-full bg-[#17191F] border border-[#2E323C] border-t-2 border-t-[#3DDC97] p-7 sm:p-8 space-y-6 clip-fracture-md anim-fracture-settle">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="fracture-victory-heading"
                  className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F4F3EF]"
                >
                  {messages.victory.heading}
                </h2>
                <span className="text-xs font-mono-tabular text-[#3DDC97]">
                  {hud.seed}
                </span>
              </div>
              <p className="text-sm text-[#9296A1]">
                {fmt(messages.victory.subtitle, { biome: hud.biomeName })}
              </p>
            </div>

            <div className="py-4 border-y border-[#2E323C] space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-[#9296A1]">{messages.common.score}</div>
                  <div className="font-display text-5xl font-bold text-[#F4F3EF] tabular-nums leading-none mt-1">
                    {hud.score.toLocaleString(intlLocale)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#9296A1]">{messages.common.bestScore}</div>
                  <div className="font-mono-tabular text-xl font-bold text-[#3DDC97] mt-1">
                    {hud.bestScore.toLocaleString(intlLocale)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3 pt-3 border-t border-[#2E323C]/80 text-xs font-mono-tabular">
                <div>
                  <div className="text-[#9296A1]">{messages.common.time}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{formatTime(hud.elapsedSec)}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.kills}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{hud.kills}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.chains}</div>
                  <div className="text-[#E8C15D] font-bold mt-0.5">{hud.chainDetonations}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.scrap}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{hud.scrap}</div>
                </div>
              </div>
              <div className="border-t border-[#2E323C]/80 pt-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular">
                  <span className="text-[#4DD0E1]">
                    {fmt(messages.narrative.episode.heading, { num: episodeNumber })}
                  </span>
                  <span aria-hidden="true" className="text-[#9296A1]">·</span>
                  <span className="text-[#E8C15D]">{epQuestion.title}</span>
                  <span aria-hidden="true" className="text-[#9296A1]">·</span>
                  <span className="text-[#9296A1]">
                    {messages.narrative.evacuation.levels[evacuationLevel]}
                  </span>
                  <span aria-hidden="true" className="text-[#9296A1]">·</span>
                  <span className="text-[#9296A1]">
                    {messages.narrative.evacuation.valveStates[valveStatus]}
                  </span>
                </div>
                <p className="text-[#F4F3EF]/90 leading-relaxed">{epQuestion.anticipationLine}</p>
              </div>
            </div>

            {replayVerification && (
              <div className="space-y-2.5">
                <div className="px-4 py-2.5 bg-[#0B0C0F] border border-[#2E323C] text-xs font-mono-tabular flex flex-wrap items-center justify-between gap-2">
                  <span className={replayVerification.verified ? 'text-[#3DDC97] font-bold' : 'text-[#FF4D6D] font-bold'}>
                    {replayVerification.verified
                      ? messages.replay.verifiedOk
                      : fmt(messages.replay.divergenceAt, { tick: replayVerification.divergenceTick })}
                  </span>
                  <span className="text-[#9296A1]">
                    {replayVerification.finalHash} · {replayVerification.totalTicks} ticks
                  </span>
                </div>
                {exportedCode && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono-tabular text-[#9296A1]">
                      {messages.replay.portableCodeLabel}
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
              </div>
            )}

            {shareNotice && (
              <div className="text-xs font-mono-tabular text-[#3DDC97]">{shareNotice}</div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <FractureButton variant="primary" size="lg" onClick={onContinueEndless}>
                {messages.victory.continueEndless}
              </FractureButton>
              {canSaveReplay && !replayVerification && (
                <FractureButton variant="outline-accent" size="lg" onClick={onSaveReplay}>
                  {messages.replay.saveAndVerify}
                </FractureButton>
              )}
              {replayVerification && (
                <FractureButton variant="outline-accent" size="lg" onClick={onExportLastReplayCode}>
                  {messages.common.copyCode}
                </FractureButton>
              )}
              <FractureButton variant="ghost" size="lg" onClick={onCopySeedLink}>
                {messages.common.shareSeed}
              </FractureButton>
              <FractureButton variant="secondary" size="lg" onClick={onOpenGarage}>
                {messages.common.garage}
              </FractureButton>
            </div>
          </div>
        </div>
      )}

      {/* Fin de partida / Reintento */}
      {hud.phase === 'GAME_OVER' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fracture-gameover-heading"
          className="absolute inset-0 flex items-center justify-center bg-[#0B0C0F]/80 p-5 sm:p-6 overflow-y-auto"
        >
          <div className="relative max-w-lg w-full bg-[#17191F] border border-[#2E323C] border-t-2 border-t-[#FF4D6D] p-7 sm:p-8 space-y-6 clip-fracture-md anim-fracture-settle">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="fracture-gameover-heading"
                className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F4F3EF]"
              >
                {messages.gameOver.heading}
              </h2>
              <span className="text-xs font-mono-tabular text-[#9296A1]">
                {sectorLabel} · {hud.seed}
              </span>
            </div>

            <div className="py-4 border-y border-[#2E323C] space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-[#9296A1]">{messages.common.score}</div>
                  <div className="font-display text-5xl font-bold text-[#F4F3EF] tabular-nums leading-none mt-1">
                    {hud.score.toLocaleString(intlLocale)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#9296A1]">{messages.common.bestScore}</div>
                  <div className="font-mono-tabular text-xl font-bold text-[#3DDC97] mt-1">
                    {hud.bestScore.toLocaleString(intlLocale)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3 pt-3 border-t border-[#2E323C]/80 text-xs font-mono-tabular">
                <div>
                  <div className="text-[#9296A1]">{messages.common.sector}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{hud.sector}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.kills}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{hud.kills}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.chains}</div>
                  <div className="text-[#E8C15D] font-bold mt-0.5">{hud.chainDetonations}</div>
                </div>
                <div>
                  <div className="text-[#9296A1]">{messages.common.time}</div>
                  <div className="text-[#F4F3EF] font-bold mt-0.5">{formatTime(hud.elapsedSec)}</div>
                </div>
              </div>
              <div className="border-t border-[#2E323C]/80 pt-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular">
                  <span className="text-[#4DD0E1]">
                    {fmt(messages.narrative.episode.heading, { num: episodeNumber })}
                  </span>
                  <span aria-hidden="true" className="text-[#9296A1]">·</span>
                  <span className="text-[#3DDC97]">{messages.narrative.episode.outcomeDefeat}</span>
                </div>
                <p className="text-[#F4F3EF]/90 leading-relaxed">{epQuestion.anticipationLine}</p>
              </div>
            </div>

            {replayVerification && (
              <div className="space-y-2.5">
                <div className="px-4 py-2.5 bg-[#0B0C0F] border border-[#2E323C] text-xs font-mono-tabular flex flex-wrap items-center justify-between gap-2">
                  <span className={replayVerification.verified ? 'text-[#3DDC97] font-bold' : 'text-[#FF4D6D] font-bold'}>
                    {replayVerification.verified
                      ? messages.replay.verifiedOk
                      : fmt(messages.replay.divergenceAt, { tick: replayVerification.divergenceTick })}
                  </span>
                  <span className="text-[#9296A1]">
                    {replayVerification.finalHash} · {replayVerification.totalTicks} ticks
                  </span>
                </div>
                {exportedCode && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono-tabular text-[#9296A1]">
                      {messages.replay.portableCodeLabel}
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
              </div>
            )}

            {shareNotice && (
              <div className="text-xs font-mono-tabular text-[#3DDC97]">{shareNotice}</div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <FractureButton variant="primary" size="lg" onClick={onStart}>
                {messages.common.retry}
              </FractureButton>
              {canSaveReplay && !replayVerification && (
                <FractureButton variant="outline-accent" size="lg" onClick={onSaveReplay}>
                  {messages.replay.saveAndVerify}
                </FractureButton>
              )}
              {replayVerification && (
                <FractureButton variant="outline-accent" size="lg" onClick={onExportLastReplayCode}>
                  {messages.common.copyCode}
                </FractureButton>
              )}
              <FractureButton variant="secondary" size="lg" onClick={onOpenGarage}>
                {messages.common.garage}
              </FractureButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
