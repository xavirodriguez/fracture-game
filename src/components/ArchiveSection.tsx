import { useState } from 'react';
import { Check, Lock, Radio, ShieldAlert, ShieldCheck, Scale } from 'lucide-react';
import {
  CHAPTER_IDS,
  EPISODE_BEATS,
  FACTION_IDS,
  NARRATIVE_LOG_CATALOG,
  OPERATION_CATALOG,
  RELIC_CATALOG,
  WORLD_FLAG_IDS,
  computeEvacuationLevel,
  getDilemmaById,
  getEndingKey,
  getFactionConsequenceSummary,
  getFactionStanding,
  getNarrativeState,
  isFactionOperationUnlocked,
} from '../fracture/narrative';
import type {
  FactionStanding,
  FinalGateChoice,
  FractureStoredProgress,
  OperationId,
  RelicId,
} from '../fracture/types';
import { useI18n } from '../i18n/I18nContext';
import { CanonScenesPanel } from './CanonScenesPanel';
import { FractureButton } from './ui/FractureUI';

type ArchiveTab =
  | 'story'
  | 'chapters'
  | 'operations'
  | 'factions'
  | 'logs'
  | 'relics'
  | 'consequences'
  | 'dilemma';

interface ArchiveSectionProps {
  progress: FractureStoredProgress;
  onResolveDilemma: (dilemmaId: string, optionIndex: 0 | 1) => void;
  onSelectOperation?: (opId: OperationId | null) => void;
  onClaimRelic?: (relicId: RelicId) => void;
  onResolveValveChoice?: (choice: 'dismantle' | 'detour') => void;
  onMarkSceneSeen?: (scene: 'chapter_4' | 'chapter_5' | 'common_epilogue') => void;
  onResolveConfession?: (confessed: boolean) => void;
  onResolveFinalGate?: (choice: FinalGateChoice) => void;
  onPlayEndingAudio?: (kind: 'open' | 'seal' | 'epilogue') => void;
  isOperationLocked?: boolean;
  defaultTab?: ArchiveTab;
}

function standingClass(standing: FactionStanding): string {
  if (standing === 'allied') return 'text-[#3DDC97]';
  if (standing === 'hostile') return 'text-[#FF4D6D]';
  if (standing === 'cautious') return 'text-[#E8C15D]';
  return 'text-[#9296A1]';
}

function StandingIcon({ standing }: { standing: FactionStanding }) {
  if (standing === 'allied') return <ShieldCheck className="w-3.5 h-3.5 text-[#3DDC97]" aria-hidden="true" />;
  if (standing === 'hostile' || standing === 'cautious') {
    return (
      <ShieldAlert
        className={`w-3.5 h-3.5 ${standing === 'hostile' ? 'text-[#FF4D6D]' : 'text-[#E8C15D]'}`}
        aria-hidden="true"
      />
    );
  }
  return <Scale className="w-3.5 h-3.5 text-[#9296A1]" aria-hidden="true" />;
}

export function ArchiveSection({
  progress,
  onResolveDilemma,
  onSelectOperation,
  onClaimRelic,
  onResolveValveChoice,
  onMarkSceneSeen,
  onResolveConfession,
  onResolveFinalGate,
  onPlayEndingAudio,
  isOperationLocked = false,
  defaultTab,
}: ArchiveSectionProps) {
  const { messages, fmt } = useI18n();
  const nm = messages.narrative;
  const narrative = getNarrativeState(progress);
  const pendingDef = getDilemmaById(narrative.pendingDilemmaId);
  const pendingCanonDecision =
    (narrative.unlockedChapters.includes('chapter_2') && !narrative.chapter2Resolved) ||
    (narrative.unlockedChapters.includes('chapter_6') && narrative.finalGateChoice === null);
  const initialTab: ArchiveTab =
    defaultTab ?? (pendingCanonDecision ? 'story' : pendingDef ? 'dilemma' : 'story');
  const [tab, setTab] = useState<ArchiveTab>(initialTab);

  const evacuationLevel = computeEvacuationLevel(narrative);
  const endingKey = getEndingKey(narrative.finalGateChoice, narrative.confessedToIlan);
  const openQuestion = nm.episode.openQuestions[narrative.episode.openQuestionId];

  const tabs: Array<{ id: ArchiveTab; label: string }> = [
    {
      id: 'story',
      label: pendingCanonDecision ? `${nm.tabs.story} (!)` : nm.tabs.story,
    },
    { id: 'chapters', label: nm.tabs.chapters },
    { id: 'operations', label: nm.tabs.operations },
    { id: 'factions', label: nm.tabs.factions },
    { id: 'logs', label: nm.tabs.logs },
    { id: 'relics', label: nm.tabs.relics },
    { id: 'consequences', label: nm.tabs.consequences },
    {
      id: 'dilemma',
      label: pendingDef ? `${nm.tabs.dilemma} (1)` : nm.tabs.dilemma,
    },
  ];

  const logRegions: Array<{
    key: 'patio_ocre' | 'fundicion_ceniza' | 'salar_industrial' | 'faction';
    label: string;
    mystery?: string;
  }> = [
    {
      key: 'patio_ocre',
      label: messages.biomes.patio_ocre.name,
      mystery: nm.regionalMysteries.patio_ocre,
    },
    {
      key: 'fundicion_ceniza',
      label: messages.biomes.fundicion_ceniza.name,
      mystery: nm.regionalMysteries.fundicion_ceniza,
    },
    {
      key: 'salar_industrial',
      label: messages.biomes.salar_industrial.name,
      mystery: nm.regionalMysteries.salar_industrial,
    },
    {
      key: 'faction',
      label: nm.logGroupFaction,
    },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {nm.archiveHeading}
          </h2>
          <p className="text-xs text-[#9296A1]">{nm.archiveSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#9296A1]">
          <span>
            {fmt(nm.progressChapters, {
              count: narrative.unlockedChapters.length,
              total: CHAPTER_IDS.length,
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {fmt(nm.progressLogs, {
              count: narrative.unlockedLogs.length,
              total: NARRATIVE_LOG_CATALOG.length,
            })}
          </span>
        </div>
      </div>

      {/* Protagonist & central mystery header (clean unboxed hairline block) */}
      <div className="border-y border-[#2E323C] py-4 grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#FF633D] font-bold">
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{nm.protagonistName}</span>
          </div>
          <div className="text-xs text-[#9296A1]">{nm.protagonistRole}</div>
          <p className="text-xs text-[#F4F3EF]/90 leading-relaxed pt-1">
            {nm.protagonistMotivation}
          </p>
        </div>
        <div className="md:col-span-7 md:border-l md:border-[#2E323C] md:pl-5 space-y-2">
          <div className="text-xs font-mono-tabular text-[#E8C15D]">{nm.mysteryLabel}</div>
          <p className="text-sm text-[#F4F3EF] leading-relaxed">{nm.mysteryQuestion}</p>

          {/* Living Episode 4-beat & Open Question status */}
          <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-tabular">
            <span className="text-[#4DD0E1]">
              {fmt(nm.episode.heading, { num: narrative.episode.episodeNumber })}
            </span>
            <span aria-hidden="true" className="text-[#9296A1]">·</span>
            {EPISODE_BEATS.map((beat, idx) => {
              const done =
                beat === 'intrigue'
                  ? narrative.episode.intrigueShown
                  : beat === 'discovery'
                    ? narrative.episode.discoveryUnlocked
                    : beat === 'revelation'
                      ? narrative.episode.revelationUnlocked
                      : narrative.episode.anticipationPending || narrative.lastRunAnticipationReady;
              return (
                <span key={beat} className="inline-flex items-center gap-1.5">
                  <span className={done ? 'text-[#3DDC97]' : 'text-[#9296A1]'}>
                    {nm.episode.beats[beat]}
                  </span>
                  {idx < EPISODE_BEATS.length - 1 && (
                    <span aria-hidden="true" className="text-[#2E323C]">/</span>
                  )}
                </span>
              );
            })}
          </div>
          <div className="text-xs text-[#9296A1]">
            <span>{nm.episode.openQuestionLabel}: </span>
            <span className="text-[#F4F3EF]">{openQuestion.title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-tabular text-[#9296A1]">
            <span>
              {nm.evacuation.heading}:{' '}
              <strong className="text-[#F4F3EF]">{nm.evacuation.levels[evacuationLevel]}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {nm.evacuation.valveLabel}:{' '}
              <strong
                className={
                  narrative.valveStatus === 'dismantled'
                    ? 'text-[#FF633D]'
                    : narrative.valveStatus === 'intact'
                      ? 'text-[#3DDC97]'
                      : 'text-[#F4F3EF]'
                }
              >
                {nm.evacuation.valveStates[narrative.valveStatus]}
              </strong>
            </span>
            {endingKey && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#3DDC97]">{nm.endings[endingKey].title}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Segmented tabs */}
      <div
        role="tablist"
        aria-label={nm.archiveHeading}
        className="inline-flex flex-wrap gap-1 p-1 bg-[#16181E] border border-[#2E323C]"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors fracture-focus ${
                active
                  ? 'bg-[#FF633D] text-[#0B0C0F] font-bold'
                  : 'text-[#9296A1] hover:text-[#F4F3EF]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'story' && (
        <CanonScenesPanel
          narrative={narrative}
          reducedMotion={progress.reducedMotion}
          onResolveValveChoice={onResolveValveChoice}
          onMarkSceneSeen={onMarkSceneSeen}
          onResolveConfession={onResolveConfession}
          onResolveFinalGate={onResolveFinalGate}
          onPlayEndingAudio={onPlayEndingAudio}
        />
      )}

      {tab === 'chapters' && (
        <div className="divide-y divide-[#2E323C] border-t border-b border-[#2E323C]">
          {CHAPTER_IDS.map((chId) => {
            const unlocked = narrative.unlockedChapters.includes(chId);
            const copy = nm.chapters[chId];
            return (
              <div
                key={chId}
                className="py-3.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    {!unlocked && <Lock className="w-3.5 h-3.5 text-[#9296A1]" aria-hidden="true" />}
                    <span
                      className={`text-sm font-semibold ${
                        unlocked ? 'text-[#F4F3EF]' : 'text-[#9296A1]'
                      }`}
                    >
                      {copy.title}
                    </span>
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">
                    {unlocked ? copy.summary : copy.unlockHint}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono-tabular whitespace-nowrap shrink-0 ${
                    unlocked ? 'text-[#3DDC97]' : 'text-[#9296A1]'
                  }`}
                >
                  {unlocked ? nm.chapterUnlocked : nm.chapterLocked}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'operations' && (() => {
        const baseOps = OPERATION_CATALOG.filter((o) => o.category === 'story_core');
        const factionOps = OPERATION_CATALOG.filter((o) => o.category === 'faction_exclusive');
        const renderOp = (op: (typeof OPERATION_CATALOG)[number]) => {
          const copy = nm.operations[op.id];
          const isCompleted = narrative.completedOperationIds.includes(op.id);
          const isActive = narrative.activeOperationId === op.id;
          const isUnlocked = isFactionOperationUnlocked(op.id, narrative);
          const stepCounts = narrative.operationStepProgress[op.id] ?? op.steps.map(() => 0);
          const contactCopy =
            op.contact === 'sora' ||
            op.contact === 'brask' ||
            op.contact === 'maren' ||
            op.contact === 'kael' ||
            op.contact === 'custodian'
              ? nm.cast[op.contact]
              : null;
          return (
            <div key={op.id} className="py-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
                    <span className="font-display text-lg font-bold text-[#F4F3EF]">
                      {copy.title}
                    </span>
                    <span aria-hidden="true" className="text-[#9296A1]">·</span>
                    <span className="text-[#9296A1]">{messages.biomes[op.biomeId].name}</span>
                    {contactCopy && (
                      <>
                        <span aria-hidden="true" className="text-[#9296A1]">·</span>
                        <span className="text-[#E8C15D]">{contactCopy.name}</span>
                      </>
                    )}
                    {op.faction && (
                      <>
                        <span aria-hidden="true" className="text-[#9296A1]">·</span>
                        <span className="text-[#4DD0E1]">{nm.factions[op.faction].name}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">{copy.summary}</p>
                  <div className="text-[11px] font-mono-tabular text-[#3DDC97]">
                    {fmt(nm.opLabels.reward, { scrap: op.rewardScrap })}
                    <span aria-hidden="true" className="mx-1.5 text-[#9296A1]">·</span>
                    <span className="text-[#9296A1]">{nm.relics[op.rewardRelic].name}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-[#3DDC97] whitespace-nowrap shrink-0">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {nm.opLabels.completed}
                    </span>
                  ) : !isUnlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-[#9296A1] whitespace-nowrap shrink-0">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      {nm.chapterLocked}
                    </span>
                  ) : (
                    <FractureButton
                      variant={isActive ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={isOperationLocked || !onSelectOperation}
                      onClick={() => onSelectOperation?.(isActive ? null : op.id)}
                    >
                      {isOperationLocked
                        ? nm.opLabels.lockedPlaying
                        : isActive
                          ? nm.opLabels.deselect
                          : nm.opLabels.select}
                    </FractureButton>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {op.steps.map((step, idx) => {
                  const count = stepCounts[idx] ?? 0;
                  const done = count >= step.target;
                  return (
                    <div
                      key={step.id}
                      className="border border-[#2E323C] bg-[#16181E]/55 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className={done ? 'text-[#3DDC97]' : 'text-[#F4F3EF]/90'}>
                        {copy.steps[idx]}
                      </span>
                      <span
                        className={`font-mono-tabular whitespace-nowrap shrink-0 ${
                          done ? 'text-[#3DDC97]' : 'text-[#9296A1]'
                        }`}
                      >
                        {count}/{step.target}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        };
        return (
          <div className="space-y-6">
            <div className="divide-y divide-[#2E323C] border-t border-b border-[#2E323C]">
              {baseOps.map(renderOp)}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-mono-tabular text-[#4DD0E1] tracking-wide uppercase">
                {nm.factionOpsHeading}
              </div>
              <div className="divide-y divide-[#2E323C] border-t border-b border-[#2E323C]">
                {factionOps.map(renderOp)}
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'factions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 border-t border-[#2E323C]">
          {FACTION_IDS.map((fId) => {
            const rep = narrative.factionReputation[fId];
            const standing = getFactionStanding(rep);
            const consequences = getFactionConsequenceSummary(fId, narrative);
            const copy = nm.factions[fId];
            const lastDilemmaId = narrative.lastDecisionByFaction[fId];
            return (
              <div
                key={fId}
                className="py-4 px-4 border-b border-[#2E323C] md:odd:border-r bg-[#16181E]/55 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-[#F4F3EF]">{copy.name}</h3>
                  <div className="flex items-center gap-1.5 text-xs font-mono-tabular whitespace-nowrap shrink-0">
                    <StandingIcon standing={standing} />
                    <span className={standingClass(standing)}>{nm.standings[standing]}</span>
                    <span aria-hidden="true" className="text-[#9296A1]">·</span>
                    <span className="text-[#F4F3EF]">{rep > 0 ? `+${rep}` : rep}</span>
                  </div>
                </div>
                <div className="space-y-1 text-xs">
                  <div>
                    <span className="text-[#9296A1]">{nm.philosophyLabel}: </span>
                    <span className="text-[#F4F3EF]">{copy.philosophy}</span>
                  </div>
                  <div>
                    <span className="text-[#9296A1]">{nm.interestLabel}: </span>
                    <span className="text-[#F4F3EF]/90">{copy.interest}</span>
                  </div>
                  <div>
                    <span className="text-[#9296A1]">{nm.tensionLabel}: </span>
                    <span className="text-[#E8C15D]">{copy.tension}</span>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-[#9296A1]">
                    <span>
                      {nm.evacuation.routeSupportLabel}:{' '}
                      <strong className="text-[#F4F3EF]">
                        {nm.evacuation.routeSupport[consequences.routeSupport]}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {nm.evacuation.convoyLabel}:{' '}
                      <strong
                        className={
                          consequences.convoyPresence === 'allied'
                            ? 'text-[#3DDC97]'
                            : consequences.convoyPresence === 'hostile'
                              ? 'text-[#FF4D6D]'
                              : 'text-[#F4F3EF]'
                        }
                      >
                        {nm.evacuation.convoyStates[consequences.convoyPresence]}
                      </strong>
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#9296A1]">
                    {nm.lastDecisionLabel}:{' '}
                    {lastDilemmaId ? nm.dilemmas[lastDilemmaId].title : nm.noDecisionYet}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'logs' && (
        <div className="space-y-6">
          {logRegions.map((group) => {
            const items = NARRATIVE_LOG_CATALOG.filter((l) => l.region === group.key);
            return (
              <div key={group.key} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#2E323C] pb-1.5">
                  <h3 className="text-sm font-semibold text-[#F4F3EF]">{group.label}</h3>
                  {group.mystery && (
                    <span className="text-xs text-[#9296A1]">{group.mystery}</span>
                  )}
                </div>
                <div className="divide-y divide-[#2E323C]/70">
                  {items.map((item) => {
                    const unlocked = narrative.unlockedLogs.includes(item.id);
                    const copy = nm.logs[item.id];
                    return (
                      <div key={item.id} className="py-2.5 space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          {!unlocked && (
                            <Lock className="w-3 h-3 text-[#9296A1]" aria-hidden="true" />
                          )}
                          <span
                            className={`font-semibold ${
                              unlocked ? 'text-[#F4F3EF]' : 'text-[#9296A1]'
                            }`}
                          >
                            {copy.title}
                          </span>
                        </div>
                        <p className="text-xs text-[#9296A1] leading-relaxed">
                          {unlocked ? copy.body : nm.logLocked}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'relics' && (
        <div className="space-y-3">
          <div className="text-xs font-mono-tabular text-[#9296A1]">
            {fmt(nm.relicLabels.propsCount, { count: narrative.storyPropsInteracted })}
          </div>
          <div className="divide-y divide-[#2E323C] border-t border-b border-[#2E323C]">
            {RELIC_CATALOG.map((relic) => {
              const copy = nm.relics[relic.id];
              const recovered = narrative.recoveredRelics.includes(relic.id);
              const claimed = narrative.claimedRelicRewards.includes(relic.id);
              return (
                <div
                  key={relic.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {!recovered && (
                        <Lock className="w-3.5 h-3.5 text-[#9296A1]" aria-hidden="true" />
                      )}
                      <span
                        className={`text-sm font-semibold ${
                          recovered ? 'text-[#F4F3EF]' : 'text-[#9296A1]'
                        }`}
                      >
                        {copy.name}
                      </span>
                      <span aria-hidden="true" className="text-[#9296A1]">·</span>
                      <span className="font-mono-tabular text-[#9296A1]">
                        {messages.biomes[relic.biomeId].name}
                      </span>
                    </div>
                    <p className="text-xs text-[#9296A1] leading-relaxed">
                      {recovered ? copy.lore : nm.logLocked}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {!recovered ? (
                      <span className="text-xs font-mono-tabular text-[#9296A1] whitespace-nowrap">
                        {nm.relicLabels.locked}
                      </span>
                    ) : claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-[#3DDC97] whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {nm.relicLabels.claimed}
                      </span>
                    ) : (
                      <FractureButton
                        variant="primary"
                        size="sm"
                        disabled={!onClaimRelic}
                        onClick={() => onClaimRelic?.(relic.id)}
                      >
                        {fmt(nm.relicLabels.claim, { scrap: relic.rewardScrap })}
                      </FractureButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'consequences' && (
        <div className="divide-y divide-[#2E323C] border-t border-b border-[#2E323C]">
          {WORLD_FLAG_IDS.map((flagId) => {
            const active = narrative.worldFlags.includes(flagId);
            const copy = nm.worldFlags[flagId];
            return (
              <div
                key={flagId}
                className="py-3 flex items-baseline justify-between gap-3"
              >
                <div className="space-y-0.5 max-w-2xl">
                  <div className={`text-sm font-semibold ${active ? 'text-[#F4F3EF]' : 'text-[#9296A1]'}`}>
                    {copy.title}
                  </div>
                  <p className="text-xs text-[#9296A1] leading-relaxed">{copy.desc}</p>
                </div>
                <span
                  className={`text-xs font-mono-tabular whitespace-nowrap shrink-0 ${
                    active ? 'text-[#3DDC97]' : 'text-[#9296A1]'
                  }`}
                >
                  {active ? nm.flagLabels.activeTag : nm.flagLabels.inactiveTag}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'dilemma' && (
        <div className="border border-[#2E323C] bg-[#16181E] p-5 space-y-4">
          {!pendingDef ? (
            <p className="text-xs text-[#9296A1]">{nm.noPendingDilemma}</p>
          ) : (
            (() => {
              const copy = nm.dilemmas[pendingDef.id];
              return (
                <>
                  <div className="space-y-1">
                    <div className="text-xs font-mono-tabular text-[#E8C15D]">
                      {nm.dilemmaPromptLabel}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F4F3EF]">{copy.title}</h3>
                    <p className="text-xs text-[#9296A1] leading-relaxed max-w-2xl">
                      {copy.prompt}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {([0, 1] as const).map((idx) => (
                      <div
                        key={idx}
                        className="border border-[#2E323C] bg-[#0E0F12]/70 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-[#F4F3EF]">
                            {copy.options[idx].label}
                          </div>
                          <div className="text-xs font-mono-tabular text-[#9296A1]">
                            {copy.options[idx].consequence}
                          </div>
                        </div>
                        <FractureButton
                          variant={idx === 0 ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => onResolveDilemma(pendingDef.id, idx)}
                        >
                          {copy.options[idx].label}
                        </FractureButton>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}
    </section>
  );
}
