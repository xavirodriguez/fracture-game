import React, { useEffect, useRef } from 'react';
import { getMessages, type FractureLocale } from '../fracture/i18n';
import {
  computeEvacuationLevel,
  computePumpImpactSummary,
  getEndingKey,
} from '../fracture/narrative';
import type { FinalGateChoice, NarrativeState } from '../fracture/types';
import { EndingSceneCanvas } from './EndingSceneCanvas';
import { K9DiagnosticTerminal } from './K9DiagnosticTerminal';

export interface CampaignFinaleOverlayProps {
  narrative: NarrativeState;
  locale: FractureLocale;
  reducedMotion: boolean;
  onBeginFinalConversation: () => void;
  onAdvanceToConfession: () => void;
  onResolveConfession: (confessed: boolean) => void;
  onResolveFinalGate: (choice: FinalGateChoice) => void;
  onAdvanceToEpilogue: () => void;
  onCompleteFinale: () => void;
  onPlayEndingAudio: (kind: 'open' | 'seal' | 'epilogue') => void;
}

export const CampaignFinaleOverlay: React.FC<CampaignFinaleOverlayProps> = ({
  narrative,
  locale,
  reducedMotion,
  onBeginFinalConversation,
  onAdvanceToConfession,
  onResolveConfession,
  onResolveFinalGate,
  onAdvanceToEpilogue,
  onCompleteFinale,
  onPlayEndingAudio,
}) => {
  const messages = getMessages(locale).narrative;
  const f = messages.finale;
  const stage = narrative.finaleStage;
  const lastAudioKeyRef = useRef<string | null>(null);

  const isActive =
    stage === 'K9_DEFEATED' ||
    stage === 'FINAL_CONVERSATION' ||
    stage === 'CONFESS_OR_REMAIN_SILENT' ||
    stage === 'OPEN_OR_SEAL' ||
    stage === 'ENDING_SCENE' ||
    stage === 'EPILOGUE';

  useEffect(() => {
    if (!isActive) {
      lastAudioKeyRef.current = null;
      return;
    }
    if (stage === 'ENDING_SCENE' && narrative.finalGateChoice) {
      const key = `ending:${narrative.finalGateChoice}`;
      if (lastAudioKeyRef.current !== key) {
        lastAudioKeyRef.current = key;
        onPlayEndingAudio(narrative.finalGateChoice);
      }
    } else if (stage === 'EPILOGUE') {
      const key = 'epilogue';
      if (lastAudioKeyRef.current !== key) {
        lastAudioKeyRef.current = key;
        onPlayEndingAudio('epilogue');
      }
    }
  }, [isActive, stage, narrative.finalGateChoice, onPlayEndingAudio]);

  if (!isActive) return null;

  const evacLevel = computeEvacuationLevel(narrative);
  const pumpSummary =
    narrative.finalGateChoice !== null
      ? computePumpImpactSummary(narrative.finalGateChoice, narrative.valveStatus)
      : null;
  const endingKey =
    narrative.finalGateChoice !== null && narrative.confessedToIlan !== null
      ? getEndingKey(narrative.finalGateChoice, narrative.confessedToIlan)
      : null;

  const stageLabel = f.stageLabels[stage];
  const intactValve = narrative.valveStatus !== 'dismantled';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={stageLabel}
      data-testid="campaign-finale-overlay"
      data-finale-stage={stage}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-[#2C2F3A] border-t-2 border-t-[#22D3EE] bg-[#12151C] p-5 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-baseline justify-between gap-3 border-b border-[#232630] pb-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#22D3EE]">
            {stageLabel}
          </span>
          <span className="text-[11px] text-[#9296A1] font-mono-tabular">
            {f.evacuationSummaryLabel}: {messages.evacuation.levels[evacLevel]}
          </span>
        </div>

        {stage === 'K9_DEFEATED' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F3EF]">{f.k9DefeatedTitle}</h2>
            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">
              {f.k9DefeatedBody}
            </p>
            <K9DiagnosticTerminal locale={locale} finalGateChoice={narrative.finalGateChoice} />
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onBeginFinalConversation}
                className="px-4 py-2 text-xs font-bold bg-[#22D3EE] text-[#0B0C0F] hover:bg-[#38BDF8] transition-colors cursor-pointer"
                data-testid="finale-btn-begin-conversation"
              >
                {f.k9DefeatedCta}
              </button>
            </div>
          </div>
        )}

        {stage === 'FINAL_CONVERSATION' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F3EF]">{f.finalConvTitle}</h2>
            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">
              {f.finalConvBody}
            </p>
            <K9DiagnosticTerminal locale={locale} finalGateChoice={narrative.finalGateChoice} />
            <div className="border border-[#232630] bg-[#0E1117] p-3 space-y-1.5">
              <p className="text-[11px] font-bold text-[#F59E0B]">
                {messages.scenes.ch5.title}
              </p>
              <p className="text-xs text-[#F4F3EF] leading-relaxed">
                {narrative.detourTaken
                  ? messages.transponder.fragments.frag_full_warning.delayedLine
                  : messages.transponder.fragments.frag_full_warning.line}
              </p>
              <p className="text-[11px] text-[#9296A1]">{f.valveSourcePendingNote}</p>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onAdvanceToConfession}
                className="px-4 py-2 text-xs font-bold bg-[#22D3EE] text-[#0B0C0F] hover:bg-[#38BDF8] transition-colors cursor-pointer"
                data-testid="finale-btn-to-confession"
              >
                {f.finalConvCta}
              </button>
            </div>
          </div>
        )}

        {stage === 'CONFESS_OR_REMAIN_SILENT' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F3EF]">{f.confessTitle}</h2>
            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">{f.confessBody}</p>
            <p className="text-[11px] text-[#22D3EE] border-l-2 border-[#22D3EE] pl-2.5">
              {f.confessZeroPenaltyNote}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => onResolveConfession(true)}
                className="px-4 py-3 text-xs font-bold border border-[#22D3EE] bg-[#0E1620] text-[#F4F3EF] hover:bg-[#152436] transition-colors cursor-pointer text-left"
                data-testid="finale-btn-confess"
              >
                {f.confessCta}
              </button>
              <button
                type="button"
                onClick={() => onResolveConfession(false)}
                className="px-4 py-3 text-xs font-bold border border-[#525866] bg-[#161922] text-[#F4F3EF] hover:bg-[#1F2430] transition-colors cursor-pointer text-left"
                data-testid="finale-btn-silent"
              >
                {f.silentCta}
              </button>
            </div>
          </div>
        )}

        {stage === 'OPEN_OR_SEAL' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F3EF]">{f.gateTitle}</h2>
            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">{f.gateBody}</p>
            <p className="text-[11px] text-[#F59E0B] border-l-2 border-[#F59E0B] pl-2.5">
              {f.gateNoThirdWayNote}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => onResolveFinalGate('open')}
                className="px-4 py-3 text-xs font-bold border border-[#22D3EE] bg-[#0E1620] text-[#F4F3EF] hover:bg-[#152436] transition-colors cursor-pointer text-left space-y-1"
                data-testid="finale-btn-open"
              >
                <span className="block text-[#22D3EE]">{f.openCta}</span>
                <span className="block text-[11px] font-normal text-[#C8CBD2]">
                  {intactValve
                    ? messages.endingsCanvas.openCaptionIntact
                    : messages.endingsCanvas.openCaptionDismantled}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onResolveFinalGate('seal')}
                className="px-4 py-3 text-xs font-bold border border-[#FF4D6D] bg-[#1B1218] text-[#F4F3EF] hover:bg-[#2A1922] transition-colors cursor-pointer text-left space-y-1"
                data-testid="finale-btn-seal"
              >
                <span className="block text-[#FF4D6D]">{f.sealCta}</span>
                <span className="block text-[11px] font-normal text-[#C8CBD2]">
                  {intactValve
                    ? messages.endingsCanvas.sealCaptionIntact
                    : messages.endingsCanvas.sealCaptionDismantled}
                </span>
              </button>
            </div>
          </div>
        )}

        {stage === 'ENDING_SCENE' && narrative.finalGateChoice && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-[#F4F3EF]">{f.endingTitle}</h2>
              {endingKey && (
                <span className="text-[11px] font-bold text-[#F59E0B]">
                  {f.endingOutcomeLabels[endingKey]}
                </span>
              )}
            </div>
            <EndingSceneCanvas
              mode={narrative.finalGateChoice}
              valveStatus={narrative.valveStatus}
              reducedMotion={reducedMotion}
              locale={locale}
            />
            {pumpSummary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-[#232630] bg-[#0E1117] p-3 text-[11px]">
                <div>
                  <span className="block text-[#9296A1]">{f.pumpSummaryLabel}</span>
                  <span className="font-bold text-[#F4F3EF]">
                    {intactValve ? f.pumpIntactLabel : f.pumpDismantledLabel}
                  </span>
                </div>
                <div>
                  <span className="block text-[#9296A1]">{f.evacuationSummaryLabel}</span>
                  <span className="font-bold text-[#F4F3EF]">
                    {messages.evacuation.levels[evacLevel]}
                  </span>
                </div>
              </div>
            )}
            <K9DiagnosticTerminal locale={locale} finalGateChoice={narrative.finalGateChoice} />
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onAdvanceToEpilogue}
                className="px-4 py-2 text-xs font-bold bg-[#22D3EE] text-[#0B0C0F] hover:bg-[#38BDF8] transition-colors cursor-pointer"
                data-testid="finale-btn-to-epilogue"
              >
                {f.endingContinueCta}
              </button>
            </div>
          </div>
        )}

        {stage === 'EPILOGUE' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#F4F3EF]">{f.epilogueTitle}</h2>
            <EndingSceneCanvas
              mode="epilogue"
              valveStatus={narrative.valveStatus}
              reducedMotion={reducedMotion}
              locale={locale}
            />
            <p className="text-xs sm:text-sm text-[#F4F3EF] leading-relaxed">
              {narrative.confessedToIlan ? f.epilogueConfessText : f.epilogueSilentText}
            </p>
            <p className="text-[11px] text-[#9296A1]">{f.commonEpilogueNote}</p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onCompleteFinale}
                className="px-4 py-2 text-xs font-bold bg-[#F59E0B] text-[#0B0C0F] hover:bg-[#FBBF24] transition-colors cursor-pointer"
                data-testid="finale-btn-complete"
              >
                {f.epilogueCompleteCta}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
