import { useEffect, useRef, useState } from 'react';
import { Check, Lock, Radio } from 'lucide-react';
import {
  computeEvacuationLevel,
  computePumpImpactSummary,
  getEndingKey,
} from '../fracture/narrative';
import type { FinalGateChoice, NarrativeState } from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';
import { EndingSceneCanvas } from './EndingSceneCanvas';
import { K9DiagnosticTerminal } from './K9DiagnosticTerminal';
import { FractureButton } from './ui/FractureUI';

interface CanonScenesPanelProps {
  narrative: NarrativeState;
  reducedMotion: boolean;
  onResolveValveChoice?: (choice: 'dismantle' | 'detour') => void;
  onMarkSceneSeen?: (scene: 'chapter_4' | 'chapter_5' | 'common_epilogue') => void;
  onResolveConfession?: (confessed: boolean) => void;
  onResolveFinalGate?: (choice: FinalGateChoice) => void;
  onPlayEndingAudio?: (kind: 'open' | 'seal' | 'epilogue') => void;
}

const HOLD_DURATION_MS = 1200;

export function CanonScenesPanel({
  narrative,
  reducedMotion,
  onResolveValveChoice,
  onMarkSceneSeen,
  onResolveConfession,
  onResolveFinalGate,
  onPlayEndingAudio,
}: CanonScenesPanelProps) {
  const { locale, messages } = useI18n();
  const nm = messages.narrative;
  const sc = nm.scenes;

  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const firedRef = useRef(false);

  const stopHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsHolding(false);
    if (!firedRef.current) {
      setHoldProgress(0);
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const beginHold = () => {
    if (!onResolveValveChoice || narrative.chapter2Resolved || isHolding) return;
    firedRef.current = false;
    setIsHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);
      if (ratio >= 1) {
        firedRef.current = true;
        setIsHolding(false);
        rafRef.current = null;
        onResolveValveChoice('dismantle');
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const hasCh2 = narrative.unlockedChapters.includes('chapter_2');
  const hasCh3 = narrative.unlockedChapters.includes('chapter_3');
  const hasCh4 = narrative.unlockedChapters.includes('chapter_4');
  const hasCh5 = narrative.unlockedChapters.includes('chapter_5');
  const hasCh6 = narrative.unlockedChapters.includes('chapter_6');

  const endingKey = getEndingKey(narrative.finalGateChoice, narrative.confessedToIlan);
  const evacuationLevel = computeEvacuationLevel(narrative);
  const pumpSummary = computePumpImpactSummary(narrative.finalGateChoice, narrative.valveStatus);

  const pumpStatusText = (() => {
    if (pumpSummary.impactKind === 'full_discharge') {
      return pumpSummary.pumpExposed
        ? nm.evacuation.pumpStates.openDismantled
        : nm.evacuation.pumpStates.openIntact;
    }
    if (pumpSummary.impactKind === 'final_rebound') {
      return pumpSummary.pumpExposed
        ? nm.evacuation.pumpStates.sealDismantled
        : nm.evacuation.pumpStates.sealIntact;
    }
    return pumpSummary.pumpExposed
      ? nm.evacuation.pumpStates.pendingDismantled
      : nm.evacuation.pumpStates.pendingIntact;
  })();

  return (
    <div className="space-y-4">
      {/* Chapter 1 */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch1.title}</h3>
          <span className="text-xs font-mono-tabular text-[#3DDC97]">{nm.chapterUnlocked}</span>
        </div>
        <p className="text-sm font-mono-tabular text-[#E8C15D]">{sc.ch1.fragmentLine}</p>
        <div className="space-y-1 text-xs text-[#F4F3EF]/90">
          <p>{sc.ch1.soraPrompt}</p>
          <p>{sc.ch1.velaLie}</p>
        </div>
        <p className="text-xs text-[#9296A1] leading-relaxed">{sc.ch1.note}</p>
      </article>

      {/* Chapter 2: Hold-to-dismantle valve vs detour */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch2.title}</h3>
          <span
            className={`text-xs font-mono-tabular ${
              narrative.chapter2Resolved ? 'text-[#3DDC97]' : hasCh2 ? 'text-[#E8C15D]' : 'text-[#9296A1]'
            }`}
          >
            {narrative.chapter2Resolved
              ? nm.evacuation.valveStates[narrative.valveStatus]
              : hasCh2
                ? nm.episode.pendingDecisionHint
                : nm.chapterLocked}
          </span>
        </div>

        <p className="text-xs text-[#F4F3EF]/90 leading-relaxed">{sc.ch2.marenOffer}</p>
        <p className="text-xs text-[#9296A1] leading-relaxed">{sc.ch2.soraContext}</p>

        {narrative.chapter2Resolved ? (
          <div className="border-t border-[#2E323C] pt-3 space-y-1 text-xs">
            <p
              className={
                narrative.valveStatus === 'dismantled' ? 'text-[#FF633D]' : 'text-[#3DDC97]'
              }
            >
              {narrative.valveStatus === 'dismantled'
                ? sc.ch2.resolvedDismantled
                : sc.ch2.resolvedDetour}
            </p>
            <p className="text-[#9296A1]">
              {nm.evacuation.pumpLabel}: {pumpStatusText}
            </p>
          </div>
        ) : (
          <div className="border-t border-[#2E323C] pt-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#9296A1]">
              <p>{sc.ch2.dismantleCostNote}</p>
              <p>{sc.ch2.detourCostNote}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={!onResolveValveChoice}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  beginHold();
                }}
                onPointerUp={stopHold}
                onPointerCancel={stopHold}
                onPointerLeave={stopHold}
                onBlur={stopHold}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                    e.preventDefault();
                    beginHold();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    stopHold();
                  }
                }}
                className="relative overflow-hidden min-h-[44px] px-4 py-2.5 border border-[#FF633D] bg-[#0B0C0F] text-[#F4F3EF] text-xs font-semibold tracking-wide cursor-pointer select-none touch-none disabled:opacity-50 fracture-focus"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 bg-[#FF633D]/35 ${
                    reducedMotion ? '' : 'transition-[width] duration-75'
                  }`}
                  style={{ width: `${Math.round(holdProgress * 100)}%` }}
                />
                <span className="relative z-10 flex items-center justify-center gap-2 font-mono-tabular">
                  <span>{isHolding ? sc.ch2.holdingLabel : sc.ch2.holdToDismantle}</span>
                  {isHolding && <span>{Math.round(holdProgress * 100)}%</span>}
                </span>
              </button>

              <FractureButton
                variant="secondary"
                size="sm"
                disabled={!onResolveValveChoice}
                onClick={() => onResolveValveChoice?.('detour')}
                className="min-h-[44px]"
              >
                {sc.ch2.detourBtn}
              </FractureButton>
            </div>
            <p className="text-[11px] font-mono-tabular text-[#9296A1]">{sc.ch2.holdHint}</p>
          </div>
        )}
      </article>

      {/* Chapter 3 */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch3.title}</h3>
          <span
            className={`text-xs font-mono-tabular ${hasCh3 ? 'text-[#3DDC97]' : 'text-[#9296A1]'}`}
          >
            {hasCh3 ? nm.chapterUnlocked : nm.chapterLocked}
          </span>
        </div>
        {!hasCh3 ? (
          <p className="flex items-center gap-2 text-xs text-[#9296A1]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{sc.lockedHint}</span>
          </p>
        ) : (
          <>
            <p className="text-xs text-[#F4F3EF]/90 leading-relaxed">{sc.ch3.summary}</p>
            <p className="text-xs text-[#E8C15D] leading-relaxed">{sc.ch3.kaelNote}</p>
          </>
        )}
      </article>

      {/* Chapter 4: K-9 log & Sora's conditional reaction (NO explanatory lecture) */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch4.title}</h3>
          <span
            className={`text-xs font-mono-tabular ${hasCh4 ? 'text-[#3DDC97]' : 'text-[#9296A1]'}`}
          >
            {narrative.chapter4Seen ? sc.seenTag : hasCh4 ? nm.chapterUnlocked : nm.chapterLocked}
          </span>
        </div>
        {!hasCh4 ? (
          <p className="flex items-center gap-2 text-xs text-[#9296A1]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{sc.lockedHint}</span>
          </p>
        ) : (
          <>
            <p className="text-xs font-mono-tabular text-[#4DD0E1] leading-relaxed">
              {sc.ch4.logLine}
            </p>
            <K9DiagnosticTerminal locale={locale} finalGateChoice={narrative.finalGateChoice} />
            <p className="text-xs text-[#F4F3EF]/90 leading-relaxed">{sc.ch4.soraLieFound}</p>
            <p className="text-xs text-[#9296A1] leading-relaxed">
              {narrative.valveStatus === 'dismantled' ? sc.ch4.soraIfDismantled : sc.ch4.soraIfIntact}
            </p>
            {!narrative.chapter4Seen && onMarkSceneSeen && (
              <div className="pt-1">
                <FractureButton
                  variant="secondary"
                  size="sm"
                  onClick={() => onMarkSceneSeen('chapter_4')}
                >
                  {sc.markRead}
                </FractureButton>
              </div>
            )}
          </>
        )}
      </article>

      {/* Chapter 5: Full message & Ilan's voice (memory-level aware) */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch5.title}</h3>
          <span
            className={`text-xs font-mono-tabular ${hasCh5 ? 'text-[#3DDC97]' : 'text-[#9296A1]'}`}
          >
            {narrative.chapter5Seen ? sc.seenTag : hasCh5 ? nm.chapterUnlocked : nm.chapterLocked}
          </span>
        </div>
        {!hasCh5 ? (
          <p className="flex items-center gap-2 text-xs text-[#9296A1]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{sc.lockedHint}</span>
          </p>
        ) : (
          <>
            <p className="text-sm font-mono-tabular text-[#E8C15D] leading-relaxed">
              {sc.ch5.fullMessage}
            </p>
            <p className="text-xs text-[#F4F3EF] leading-relaxed">{sc.ch5.ilanReason}</p>
            <p className="text-xs text-[#F4F3EF]/85 leading-relaxed">
              {narrative.detourTaken || narrative.ilanMemoryLevel === 'faded'
                ? sc.ch5.memoryFaded
                : sc.ch5.memoryFull}
            </p>
            <p className="text-[11px] font-mono-tabular text-[#3DDC97]">
              {sc.ch5.techCompleteNote}
            </p>
            {!narrative.chapter5Seen && onMarkSceneSeen && (
              <div className="pt-1">
                <FractureButton
                  variant="secondary"
                  size="sm"
                  onClick={() => onMarkSceneSeen('chapter_5')}
                >
                  {sc.markRead}
                </FractureButton>
              </div>
            )}
          </>
        )}
      </article>

      {/* Chapter 6: Two independent choices (Confess/Silent -> Open/Seal) + 2x2 endings */}
      <article className="border border-[#2E323C] bg-[#16181E]/75 p-4 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{sc.ch6.title}</h3>
          <span
            className={`text-xs font-mono-tabular ${hasCh6 ? 'text-[#3DDC97]' : 'text-[#9296A1]'}`}
          >
            {endingKey ? nm.endings[endingKey].title : hasCh6 ? nm.chapterUnlocked : nm.chapterLocked}
          </span>
        </div>

        {!hasCh6 ? (
          <p className="flex items-center gap-2 text-xs text-[#9296A1]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{sc.lockedHint}</span>
          </p>
        ) : (
          <>
            <div className="border border-[#2E323C] bg-[#0B0C0F]/65 p-3 space-y-1.5 text-xs">
              <div className="font-mono-tabular text-[#E8C15D]">{sc.ch6.rulesHeading}</div>
              <p className="text-[#F4F3EF]/90 leading-relaxed">{sc.ch6.ruleDischarge}</p>
              <p className="text-[#F4F3EF]/90 leading-relaxed">{sc.ch6.ruleManualCut}</p>
              <p className="text-[#F4F3EF]/90 leading-relaxed">{sc.ch6.ruleValve}</p>
              <p className="text-[#F4F3EF]/90 leading-relaxed">{sc.ch6.ruleOpenVsSeal}</p>
              <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-tabular text-[#9296A1]">
                <span>
                  {nm.evacuation.heading}:{' '}
                  <strong className="text-[#F4F3EF]">
                    {nm.evacuation.levels[evacuationLevel]}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {nm.evacuation.valveLabel}:{' '}
                  <strong className="text-[#F4F3EF]">
                    {nm.evacuation.valveStates[narrative.valveStatus]}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{nm.evacuation.neverAllSavedNote}</span>
              </div>
            </div>

            {!endingKey && (
              <div className="space-y-4">
                {/* Step 1: Purely relational confession choice */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F4F3EF]">{sc.ch6.step1Label}</div>
                  <p className="text-[11px] text-[#3DDC97]">{sc.ch6.zeroPenaltyNote}</p>
                  {narrative.confessedToIlan === null ? (
                    <div className="flex flex-wrap gap-2">
                      <FractureButton
                        variant="secondary"
                        size="sm"
                        disabled={!onResolveConfession}
                        onClick={() => onResolveConfession?.(true)}
                        className="min-h-[44px]"
                      >
                        {sc.ch6.confessBtn}
                      </FractureButton>
                      <FractureButton
                        variant="secondary"
                        size="sm"
                        disabled={!onResolveConfession}
                        onClick={() => onResolveConfession?.(false)}
                        className="min-h-[44px]"
                      >
                        {sc.ch6.silentBtn}
                      </FractureButton>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#3DDC97]">
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {narrative.confessedToIlan ? sc.ch6.confessedState : sc.ch6.silentState}
                      </span>
                    </div>
                  )}
                </div>

                {/* Step 2: Only two physical actions (Open vs Seal) */}
                <div className="space-y-2 border-t border-[#2E323C] pt-3">
                  <div className="text-xs font-semibold text-[#F4F3EF]">{sc.ch6.step2Label}</div>
                  {narrative.confessedToIlan === null ? (
                    <p className="text-xs text-[#9296A1]">{sc.ch6.step2Locked}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <FractureButton
                        variant="primary"
                        size="sm"
                        disabled={!onResolveFinalGate}
                        onClick={() => {
                          onResolveFinalGate?.('open');
                          onPlayEndingAudio?.('open');
                        }}
                        className="min-h-[44px]"
                      >
                        {sc.ch6.openGateBtn}
                      </FractureButton>
                      <FractureButton
                        variant="secondary"
                        size="sm"
                        disabled={!onResolveFinalGate}
                        onClick={() => {
                          onResolveFinalGate?.('seal');
                          onPlayEndingAudio?.('seal');
                        }}
                        className="min-h-[44px]"
                      >
                        {sc.ch6.sealLineBtn}
                      </FractureButton>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2x2 Outcome + Common Epilogue */}
            {endingKey && (
              <div className="space-y-4 border-t border-[#2E323C] pt-3">
                <EndingSceneCanvas
                  mode={narrative.finalGateChoice ?? 'open'}
                  valveStatus={narrative.valveStatus}
                  reducedMotion={reducedMotion}
                  locale={locale}
                />
                <div className="space-y-1.5">
                  <div className="text-xs font-mono-tabular text-[#E8C15D]">
                    {nm.endings[endingKey].title}
                  </div>
                  <p className="text-sm text-[#F4F3EF] leading-relaxed">
                    {nm.endings[endingKey].line}
                  </p>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {narrative.valveStatus === 'dismantled'
                      ? nm.endings[endingKey].pumpNoteDismantled
                      : nm.endings[endingKey].pumpNoteIntact}
                  </p>
                </div>

                <div className="border border-[#2E323C] bg-[#0B0C0F]/65 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#4DD0E1]">
                    <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{nm.commonEpilogue.title}</span>
                  </div>
                  <EndingSceneCanvas
                    mode="epilogue"
                    valveStatus={narrative.valveStatus}
                    reducedMotion={reducedMotion}
                    locale={locale}
                  />
                  <p className="text-xs text-[#F4F3EF]/90 leading-relaxed">
                    {nm.commonEpilogue.setting}
                  </p>
                  <p className="text-xs text-[#F4F3EF] leading-relaxed">
                    {narrative.confessedToIlan
                      ? nm.commonEpilogue.confessedLine
                      : nm.commonEpilogue.silentLine}
                  </p>
                  {!narrative.commonEpilogueSeen && onMarkSceneSeen && (
                    <div className="pt-1">
                      <FractureButton
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          onMarkSceneSeen('common_epilogue');
                          onPlayEndingAudio?.('epilogue');
                        }}
                      >
                        {nm.commonEpilogue.markSeen}
                      </FractureButton>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </article>
    </div>
  );
}
