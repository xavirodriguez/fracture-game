import { X } from 'lucide-react';
import { getFactionStanding } from '../fracture/narrative';
import type { NarrativeSpeakerId, NarrativeTransmission } from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';

interface RadioTransmissionBannerProps {
  transmission: NarrativeTransmission | null;
  reducedMotion: boolean;
  onDismiss: () => void;
  delayedRoute?: boolean;
}

const SPEAKER_COLOR: Record<NarrativeSpeakerId, string> = {
  vela: '#F4F3EF',
  sora: '#4DD0E1',
  brask: '#FF8A5B',
  maren: '#E8C15D',
  kael: '#3DDC97',
  ilan: '#E8C15D',
  k9: '#4DD0E1',
  custodian: '#FF4D6D',
  dredger_mk3: '#E8C15D',
  slag_sovereign: '#FF633D',
  voltaic_guardian: '#4DD0E1',
  directorate: '#93C5FD',
  iron_nomads: '#E8C15D',
  salvagers_union: '#FF8A5B',
  remnants: '#3DDC97',
};

function SpeakerGlyph({ speaker }: { speaker: NarrativeSpeakerId }) {
  const stroke = SPEAKER_COLOR[speaker];
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="1" y="1" width="30" height="30" stroke="#2E323C" fill="#13151B" />
      {speaker === 'vela' && (
        <>
          <polygon points="16,6 24,22 16,18 8,22" stroke={stroke} strokeWidth="1.6" />
          <circle cx="16" cy="14" r="1.5" fill={stroke} />
        </>
      )}
      {speaker === 'sora' && (
        <>
          <circle cx="16" cy="16" r="4" stroke={stroke} strokeWidth="1.6" />
          <path d="M9 11 A9 9 0 0 0 9 21" stroke={stroke} strokeWidth="1.5" />
          <path d="M23 11 A9 9 0 0 1 23 21" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {speaker === 'brask' && (
        <>
          <polygon points="10,7 22,7 26,16 22,25 10,25 6,16" stroke={stroke} strokeWidth="1.6" />
          <rect x="13" y="13" width="6" height="6" stroke={stroke} strokeWidth="1.4" />
        </>
      )}
      {speaker === 'maren' && (
        <>
          <path d="M7 22 L16 8 L25 22" stroke={stroke} strokeWidth="1.6" />
          <line x1="11" y1="17" x2="21" y2="17" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {speaker === 'kael' && (
        <>
          <circle cx="16" cy="16" r="8" stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="16" x2="22" y2="11" stroke={stroke} strokeWidth="1.7" />
          <circle cx="16" cy="16" r="1.5" fill={stroke} />
        </>
      )}
      {(speaker === 'custodian' || speaker === 'k9') && (
        <>
          <rect x="8" y="8" width="16" height="16" stroke={stroke} strokeWidth="1.6" />
          <line x1="8" y1="16" x2="24" y2="16" stroke={stroke} strokeWidth="1.6" />
          <circle cx="16" cy="12" r="1.6" fill={stroke} />
        </>
      )}
      {speaker === 'ilan' && (
        <>
          <circle cx="16" cy="16" r="6" stroke={stroke} strokeWidth="1.6" />
          <circle cx="16" cy="16" r="1.8" fill={stroke} />
        </>
      )}
      {speaker === 'dredger_mk3' && (
        <>
          <polygon points="16,5 25,11 25,21 16,27 7,21 7,11" stroke={stroke} strokeWidth="1.6" />
          <line x1="11" y1="16" x2="21" y2="16" stroke={stroke} strokeWidth="1.8" />
        </>
      )}
      {speaker === 'slag_sovereign' && (
        <>
          <rect x="7" y="9" width="18" height="14" stroke={stroke} strokeWidth="1.6" />
          <line x1="10" y1="13" x2="22" y2="19" stroke={stroke} strokeWidth="1.5" />
          <line x1="22" y1="13" x2="10" y2="19" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {speaker === 'voltaic_guardian' && (
        <>
          <polygon points="16,5 26,16 16,27 6,16" stroke={stroke} strokeWidth="1.6" />
          <polyline points="17,10 13,16 19,16 15,22" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
      {speaker === 'directorate' && (
        <>
          <rect x="8" y="8" width="16" height="16" stroke={stroke} strokeWidth="1.6" />
          <rect x="13" y="13" width="6" height="6" fill={stroke} />
        </>
      )}
      {speaker === 'iron_nomads' && (
        <>
          <path d="M6 21 L14 10 L20 18 L26 11" stroke={stroke} strokeWidth="1.8" />
          <circle cx="14" cy="10" r="1.5" fill={stroke} />
        </>
      )}
      {speaker === 'salvagers_union' && (
        <>
          <circle cx="16" cy="16" r="8" stroke={stroke} strokeWidth="1.6" />
          <line x1="16" y1="6" x2="16" y2="11" stroke={stroke} strokeWidth="1.6" />
          <line x1="16" y1="21" x2="16" y2="26" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
      {speaker === 'remnants' && (
        <>
          <path d="M16 6 L24 23 H8 Z" stroke={stroke} strokeWidth="1.6" />
          <line x1="16" y1="13" x2="16" y2="20" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

export function RadioTransmissionBanner({
  transmission,
  reducedMotion,
  onDismiss,
  delayedRoute = false,
}: RadioTransmissionBannerProps) {
  const { messages } = useI18n();
  if (!transmission) return null;

  const nm = messages.narrative;
  const accent = SPEAKER_COLOR[transmission.speaker];

  let speakerLabel = nm.protagonistName;
  let roleLabel = nm.radioTag;
  if (
    transmission.speaker === 'dredger_mk3' ||
    transmission.speaker === 'slag_sovereign' ||
    transmission.speaker === 'voltaic_guardian'
  ) {
    speakerLabel = nm.bosses[transmission.speaker].speaker;
  } else if (
    transmission.speaker === 'sora' ||
    transmission.speaker === 'brask' ||
    transmission.speaker === 'maren' ||
    transmission.speaker === 'kael' ||
    transmission.speaker === 'ilan' ||
    transmission.speaker === 'k9' ||
    transmission.speaker === 'custodian'
  ) {
    speakerLabel = nm.cast[transmission.speaker].name;
    roleLabel = nm.cast[transmission.speaker].role;
  } else if (transmission.speaker !== 'vela') {
    speakerLabel = nm.factions[transmission.speaker].name;
  }

  let title = '';
  let body = '';
  if (transmission.channel === 'boss_pre' && (transmission.speaker === 'dredger_mk3' || transmission.speaker === 'slag_sovereign' || transmission.speaker === 'voltaic_guardian')) {
    title = nm.bosses[transmission.speaker].preTitle;
    body = nm.bosses[transmission.speaker].preLine;
  } else if (transmission.channel === 'boss_post' && (transmission.speaker === 'dredger_mk3' || transmission.speaker === 'slag_sovereign' || transmission.speaker === 'voltaic_guardian')) {
    title = nm.bosses[transmission.speaker].postTitle;
    body = nm.bosses[transmission.speaker].postLine;
  } else if (transmission.channel === 'ending') {
    title = nm.ending.title;
    if (transmission.bodyKey.startsWith('endings.')) {
      const eKey = transmission.bodyKey.split('.')[1] as keyof typeof nm.endings;
      body = nm.endings[eKey]?.summary ?? nm.ending.awaitingTurn;
    } else if (transmission.epilogueFaction) {
      body = nm.ending[transmission.epilogueFaction];
    } else {
      body = nm.ending.awaitingTurn;
    }
  } else if (transmission.channel === 'episode') {
    title = nm.episode.anticipationTitle;
    const parts = transmission.bodyKey.split('.');
    const qKey = parts[2] as keyof typeof nm.episode.openQuestions;
    body = nm.episode.openQuestions[qKey]?.anticipationLine ?? nm.mysteryQuestion;
  } else if (transmission.channel === 'relic' && transmission.relicId) {
    title = nm.relicLabels.radioTitle;
    body = nm.relics[transmission.relicId].radioLine;
  } else if (transmission.channel === 'prop' && transmission.propKind) {
    const pCopy = nm.props[transmission.propKind];
    title = pCopy.label;
    body = transmission.bodyKey.endsWith('destroyLine') ? pCopy.destroyLine : pCopy.scanLine;
  } else if (transmission.channel === 'operation' && transmission.operationId) {
    title = nm.opLabels.heading;
    body = nm.operations[transmission.operationId].summary;
  } else if (transmission.channel === 'biome') {
    const biomeKey = transmission.id.replace('biome_', '') as 'fundicion_ceniza' | 'salar_industrial';
    const copy = nm.biomes[biomeKey];
    title = copy?.radioTitle ?? nm.radioTag;
    body = copy?.radioLine ?? '';
  } else if (transmission.channel === 'canon_scene') {
    if (transmission.bodyKey.startsWith('transponder.fragments.')) {
      const parts = transmission.bodyKey.split('.');
      const fragKey = parts[2] as keyof typeof nm.transponder.fragments;
      const isDelayed = parts[3] === 'delayedLine';
      title = nm.transponder.radioTitle;
      body = isDelayed
        ? nm.transponder.fragments[fragKey]?.delayedLine ?? ''
        : nm.transponder.fragments[fragKey]?.line ?? '';
    } else if (transmission.bodyKey === 'scenes.ch2.valveDismantledRadio') {
      title = nm.scenes.ch2.valveDismantledTitle;
      body = nm.scenes.ch2.valveDismantledRadio;
    } else if (transmission.bodyKey.startsWith('discharge.')) {
      title = nm.discharge.interruptedTitle;
      body =
        transmission.bodyKey === 'discharge.interruptedDelayedLine'
          ? nm.discharge.interruptedDelayedLine
          : nm.discharge.interruptedLine;
    } else {
      title = nm.radioTag;
      body = nm.mysteryQuestion;
    }
  } else {
    title = nm.event.radioTitle;
    body =
      transmission.bodyKey === 'event.convoyInterceptedAllied'
        ? nm.event.convoyInterceptedAllied
        : transmission.bodyKey === 'event.convoyIntercepted'
          ? nm.event.convoyIntercepted
          : transmission.bodyKey === 'event.ambushCleared'
            ? nm.event.ambushCleared
            : nm.event.signalLost;
  }

  void getFactionStanding;
  const isIlanCrt = transmission.speaker === 'ilan';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto absolute top-14 right-4 sm:right-5 w-[min(390px,calc(100%-2rem))] bg-[#0E0F12]/94 border border-[#2E323C] p-3 flex items-start gap-3 z-20 ${
        reducedMotion ? '' : 'anim-fracture-settle'
      }`}
    >
      <SpeakerGlyph speaker={transmission.speaker} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono-tabular">
          <span className="truncate font-bold" style={{ color: accent }}>
            {speakerLabel}
          </span>
          <span className="text-[#9296A1] whitespace-nowrap shrink-0">
            {isIlanCrt && delayedRoute ? `${roleLabel} · ${nm.transponder.delayedTag}` : roleLabel}
          </span>
        </div>
        <div className="text-[11px] text-[#9296A1] truncate">{title}</div>
        {isIlanCrt && (
          <div
            aria-hidden="true"
            className="h-5 w-full border border-[#2C2F3A] bg-[#0B0C10] px-2 flex items-center gap-1 overflow-hidden"
          >
            {Array.from({ length: 18 }).map((_, i) => {
              const barH = delayedRoute ? ((i * 7) % 10) + 2 : ((i * 5) % 8) + 4;
              const faded = delayedRoute && i % 3 === 0;
              return (
                <span
                  key={i}
                  className={`flex-1 ${faded ? 'bg-[#9296A1]/30' : 'bg-[#E8C15D]/75'}`}
                  style={{ height: `${barH}px` }}
                />
              );
            })}
          </div>
        )}
        <p className="text-xs text-[#F4F3EF] leading-relaxed">{body}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={nm.radioDismiss}
        className="text-[#9296A1] hover:text-[#F4F3EF] p-1 -m-1 shrink-0 cursor-pointer fracture-focus"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
