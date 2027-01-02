import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CHAPTER_IDS,
  CHASSIS_LIST,
  FACTION_IDS,
  NARRATIVE_LOG_CATALOG,
  OPERATION_CATALOG,
  RELIC_CATALOG,
  REPLAY_FORMAT_VERSION,
  SUPPORTED_LOCALES,
  WEAPON_LIST,
  WORLD_FLAG_IDS,
  computeEvacuationLevel,
  computeScoreMultiplier,
  getCosmeticsByCategory,
  getDilemmaById,
  getEndingKey,
  getEquippedCosmetics,
  isFactionOperationUnlocked,
  getFactionConsequenceSummary,
  getFactionStanding,
  getFractureMutators,
  getLocalizedChassis,
  getLocalizedWeapon,
  getNarrativeState,
  sanitizeUnlockedCosmetics,
  type ChassisId,
  type CosmeticCategory,
  type ExpeditionMode,
  type FinalGateChoice,
  type FractureLocale,
  type FractureStoredProgress,
  type OperationId,
  type RelicId,
  type SavedReplayEntry,
  type WeaponId,
} from '../fractureCore';
import { useMobileI18n } from '../i18n';
import { MOBILE_COLORS } from '../theme';

interface GarageScreenProps {
  progress: FractureStoredProgress;
  seedInput: string;
  savedReplays: SavedReplayEntry[];
  statusMessage: { ok: boolean; text: string } | null;
  onSelectChassis: (id: ChassisId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onPurchaseCosmetic: (id: string) => void;
  onEquipCosmetic: (id: string) => void;
  onToggleMutator: (id: string) => void;
  onSeedChange: (seed: string) => void;
  onRandomSeed: () => void;
  onToggleMuted: () => void;
  onToggleReducedMotion: () => void;
  onChangeSteerSensitivity: (value: number) => void;
  onToggleCountersteerAssist: () => void;
  onLaunchRun: (mode?: ExpeditionMode) => void;
  onImportReplayCode: (code: string) => void;
  onCopyReplayCode: (entry: SavedReplayEntry) => void;
  onPlayReplay: (entry: SavedReplayEntry) => void;
  onDeleteReplay: (id: string) => void;
  onCopySeedLink: () => void;
  onChangeLocale: (locale: FractureLocale) => void;
  onResolveDilemma: (dilemmaId: string, optionIndex: 0 | 1) => void;
  onSelectOperation?: (opId: OperationId | null) => void;
  onClaimRelic?: (relicId: RelicId) => void;
  onResolveValveChoice?: (choice: 'dismantle' | 'detour') => void;
  onMarkSceneSeen?: (scene: 'chapter_4' | 'chapter_5' | 'common_epilogue') => void;
  onResolveConfession?: (confessed: boolean) => void;
  onResolveFinalGate?: (choice: FinalGateChoice) => void;
  isOperationLocked?: boolean;
}

export function GarageScreen({
  progress,
  seedInput,
  savedReplays,
  statusMessage,
  onSelectChassis,
  onSelectWeapon,
  onPurchaseCosmetic,
  onEquipCosmetic,
  onToggleMutator,
  onSeedChange,
  onRandomSeed,
  onToggleMuted,
  onToggleReducedMotion,
  onChangeSteerSensitivity,
  onToggleCountersteerAssist,
  onLaunchRun,
  onImportReplayCode,
  onCopyReplayCode,
  onPlayReplay,
  onDeleteReplay,
  onCopySeedLink,
  onChangeLocale,
  onResolveDilemma,
  onSelectOperation,
  onClaimRelic,
  onResolveValveChoice,
  onMarkSceneSeen,
  onResolveConfession,
  onResolveFinalGate,
  isOperationLocked = false,
}: GarageScreenProps) {
  const { locale, intlLocale, messages, fmt } = useMobileI18n();
  const [importText, setImportText] = useState('');
  const [selectedMode, setSelectedMode] = useState<ExpeditionMode>('campaign');
  const [cosmeticTab, setCosmeticTab] = useState<CosmeticCategory>('livery');
  const [archiveTab, setArchiveTab] = useState<
    'story' | 'chapters' | 'operations' | 'factions' | 'logs' | 'relics' | 'consequences' | 'dilemma'
  >('story');
  const [holdingValve, setHoldingValve] = useState(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const unlockedCosmetics = sanitizeUnlockedCosmetics(progress.unlockedCosmetics);
  const equippedCosmetics = getEquippedCosmetics(progress);
  const cosmeticItems = getCosmeticsByCategory(cosmeticTab);
  const mutators = getFractureMutators(locale);
  const multiplier = computeScoreMultiplier(progress.activeMutators);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text style={styles.heading}>{messages.garage.heading}</Text>
          <Text style={styles.headerSub}>
            {fmt(messages.garage.mobileStats, {
              best: progress.bestScore.toLocaleString(intlLocale),
              wave: progress.bestWave,
              scrap: progress.totalScrap,
            })}
          </Text>
        </View>
        <Pressable onPress={() => onLaunchRun(selectedMode)} style={styles.launchBtn}>
          <Text style={styles.launchText}>
            {selectedMode === 'campaign'
              ? messages.garage.startCampaign
              : messages.garage.launchSelectedMode}
          </Text>
        </Pressable>
      </View>

      <View style={styles.rowWrap}>
        {([
          ['campaign', messages.garage.modeCampaign],
          ['endless', messages.garage.modeEndless],
          ['time_trial', messages.garage.modeTimeTrial],
          ['drift_challenge', messages.garage.modeDriftChallenge],
          ['slalom', messages.garage.modeSlalom],
        ] as const).map(([modeId, modeLabel]) => {
          const active = selectedMode === modeId;
          return (
            <Pressable
              key={modeId}
              onPress={() => setSelectedMode(modeId)}
              style={[styles.smallBtn, active && { borderColor: MOBILE_COLORS.accent }]}
            >
              <Text
                style={[
                  styles.smallBtnText,
                  active && { color: MOBILE_COLORS.accent, fontWeight: '700' },
                ]}
              >
                {modeLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {statusMessage ? (
        <View
          style={[
            styles.notice,
            statusMessage.ok ? styles.noticeOk : styles.noticeErr,
          ]}
        >
          <Text
            style={[
              styles.noticeText,
              { color: statusMessage.ok ? MOBILE_COLORS.success : MOBILE_COLORS.error },
            ]}
          >
            {statusMessage.text}
          </Text>
        </View>
      ) : null}

      {/* Chasis */}
      <Text style={styles.sectionTitle}>{messages.garage.chassisHeading}</Text>
      <View style={styles.rowWrap}>
        {CHASSIS_LIST.map((ch) => {
          const active = progress.selectedChassis === ch.id;
          const loc = getLocalizedChassis(ch.id, locale);
          return (
            <Pressable
              key={ch.id}
              onPress={() => onSelectChassis(ch.id)}
              style={[styles.chassisItem, active && styles.chassisItemActive]}
            >
              <Text style={[styles.cardCode, active && styles.accentText]}>
                {ch.code} · {loc.name}
              </Text>
              <Text style={styles.cardSub}>{loc.role}</Text>
              <Text style={styles.cardStats}>
                {messages.hud.hpShort} {ch.maxHp} · {messages.garage.statVelShort} {ch.stats.speed} · {messages.garage.statDriftShort} {ch.stats.drift}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Arma de torreta como lista técnica */}
      <Text style={styles.sectionTitle}>{messages.garage.weaponHeading}</Text>
      <View style={styles.ledger}>
        {WEAPON_LIST.map((wp) => {
          const active = progress.selectedWeapon === wp.id;
          const loc = getLocalizedWeapon(wp.id, locale);
          return (
            <Pressable
              key={wp.id}
              onPress={() => onSelectWeapon(wp.id)}
              style={[styles.ledgerRow, active && styles.ledgerRowActive]}
            >
              <View style={styles.ledgerLeft}>
                <Text style={styles.cardCode}>
                  {loc.shortName}
                  {active ? ` · ${messages.garage.activeFem}` : ''}
                </Text>
                <Text style={styles.cardSub}>{loc.role}</Text>
              </View>
              <Text style={styles.cardStats}>
                {messages.garage.damage} {wp.damage} · {messages.garage.cadenceShort} {wp.stats.cadence}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Personalización cosmética con chatarra (solo visual) */}
      <Text style={styles.sectionTitle}>
        {messages.cosmetics.heading} · {fmt(messages.cosmetics.scrapBalance, { scrap: progress.totalScrap })}
      </Text>
      <View style={styles.rowWrap}>
        {(['livery', 'trail', 'reticle'] as const).map((cat) => {
          const active = cosmeticTab === cat;
          return (
            <Pressable
              key={cat}
              onPress={() => setCosmeticTab(cat)}
              style={[styles.smallBtn, active && { borderColor: MOBILE_COLORS.accent }]}
            >
              <Text
                style={[
                  styles.smallBtnText,
                  active && { color: MOBILE_COLORS.accent, fontWeight: '700' },
                ]}
              >
                {messages.cosmetics.categories[cat]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.ledger}>
        {cosmeticItems.map((item) => {
          const owned = unlockedCosmetics.includes(item.id);
          const isEquipped = equippedCosmetics[item.category] === item.id;
          const canAfford = progress.totalScrap >= item.price;
          const itemLoc = messages.cosmetics.items[item.id];
          return (
            <View key={item.id} style={[styles.ledgerRow, isEquipped && styles.ledgerRowActive]}>
              <View style={[styles.ledgerLeft, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                <View style={{ width: 22, height: 22, backgroundColor: item.swatchPrimary, borderWidth: 2, borderColor: item.swatchAccent }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardCode}>{itemLoc.name}</Text>
                  <Text style={styles.cardSub}>
                    {item.isBase
                      ? messages.cosmetics.freeLabel
                      : owned
                        ? messages.cosmetics.owned
                        : fmt(messages.cosmetics.priceScrap, { price: item.price })}
                  </Text>
                </View>
              </View>
              {isEquipped ? (
                <Text style={[styles.cardStats, { color: MOBILE_COLORS.success }]}>
                  {messages.cosmetics.equipped}
                </Text>
              ) : owned ? (
                <Pressable onPress={() => onEquipCosmetic(item.id)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>{messages.cosmetics.equip}</Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={!canAfford}
                  onPress={() => onPurchaseCosmetic(item.id)}
                  style={[
                    styles.smallBtn,
                    canAfford && { borderColor: MOBILE_COLORS.accent },
                    !canAfford && { opacity: 0.45 },
                  ]}
                >
                  <Text style={[styles.smallBtnText, canAfford && { color: MOBILE_COLORS.accent }]}>
                    {messages.cosmetics.buy}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>

      {/* Semilla y preferencias */}
      <View style={styles.twoCol}>
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>{messages.garage.seedHeadingShort}</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={seedInput}
              onChangeText={onSeedChange}
              placeholder="FR-4026"
              placeholderTextColor={MOBILE_COLORS.textSecondary}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Pressable onPress={onRandomSeed} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>{messages.garage.randomShort}</Text>
            </Pressable>
            <Pressable onPress={onCopySeedLink} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>{messages.garage.link}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>{messages.garage.optionsHeading}</Text>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{messages.meta.languageLabel}</Text>
            <View style={styles.langRow}>
              {SUPPORTED_LOCALES.map((code) => {
                const active = locale === code;
                return (
                  <Pressable
                    key={code}
                    onPress={() => onChangeLocale(code)}
                    style={[styles.smallBtn, active && styles.langBtnActive]}
                  >
                    <Text style={[styles.smallBtnText, active && styles.langBtnTextActive]}>
                      {code === 'gl' ? messages.meta.glName : messages.meta.enName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{messages.garage.mutedAudio}</Text>
            <Switch
              value={progress.muted}
              onValueChange={onToggleMuted}
              trackColor={{ false: MOBILE_COLORS.border, true: MOBILE_COLORS.accent }}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{messages.garage.reducedMotionTitle}</Text>
            <Switch
              value={progress.reducedMotion}
              onValueChange={onToggleReducedMotion}
              trackColor={{ false: MOBILE_COLORS.border, true: MOBILE_COLORS.success }}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{messages.garage.countersteerAssistTitle}</Text>
            <Switch
              value={Boolean(progress.touchCountersteerAssist)}
              onValueChange={onToggleCountersteerAssist}
              trackColor={{ false: MOBILE_COLORS.border, true: MOBILE_COLORS.success }}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{messages.garage.steerSensitivityTitle}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[0.8, 1.0, 1.2, 1.4].map((val) => {
                const active = Math.abs((progress.steerSensitivity ?? 1.0) - val) < 0.05;
                return (
                  <Pressable
                    key={val}
                    onPress={() => onChangeSteerSensitivity(val)}
                    style={[
                      styles.smallBtn,
                      active ? { borderColor: MOBILE_COLORS.accent } : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.smallBtnText,
                        active ? { color: MOBILE_COLORS.accent } : null,
                      ]}
                    >
                      {val.toFixed(1)}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>

      {/* Mutadores */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{messages.garage.mutatorsHeading}</Text>
        <Text style={styles.multiplierText}>
          {fmt(messages.garage.multiplier, { value: multiplier.toFixed(2) })}
        </Text>
      </View>
      <View style={styles.ledger}>
        {mutators.map((m) => {
          const active = progress.activeMutators.includes(m.id);
          const isRisk = m.polarity === 'risk';
          return (
            <Pressable
              key={m.id}
              onPress={() => onToggleMutator(m.id)}
              style={[
                styles.ledgerRow,
                active && (isRisk ? styles.ledgerRowActive : styles.ledgerRowSuccess),
              ]}
            >
              <View style={styles.ledgerLeft}>
                <Text style={styles.cardCode}>{m.name}</Text>
                <Text style={styles.cardSub}>{m.description}</Text>
              </View>
              <Text
                style={[
                  styles.mutatorState,
                  {
                    color: active
                      ? isRisk
                        ? MOBILE_COLORS.accent
                        : MOBILE_COLORS.success
                      : isRisk
                        ? MOBILE_COLORS.warning
                        : MOBILE_COLORS.textSecondary,
                  },
                ]}
              >
                {active
                  ? messages.garage.activeMasc
                  : m.scoreDelta > 0
                    ? `+${Math.round(m.scoreDelta * 100)}%`
                    : messages.garage.advantage}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Replays */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>{messages.common.replay} FR11</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={importText}
            onChangeText={setImportText}
            placeholder={messages.garage.importPlaceholderMobile}
            placeholderTextColor={MOBILE_COLORS.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Pressable
            onPress={() => {
              if (importText.trim()) {
                onImportReplayCode(importText.trim());
                setImportText('');
              }
            }}
            style={styles.outlineBtn}
          >
            <Text style={styles.outlineBtnText}>{messages.garage.importBtn}</Text>
          </Pressable>
        </View>

        {savedReplays.length === 0 ? (
          <Text style={styles.cardStats}>
            {messages.garage.noReplaysMobile}
          </Text>
        ) : (
          <View style={styles.replayList}>
            {savedReplays.map((entry) => {
              const isLegacy = (entry.version ?? 1) < REPLAY_FORMAT_VERSION;
              return (
                <View key={entry.id} style={styles.replayRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.replayTitle}>
                      {entry.seed} · {entry.score.toLocaleString(intlLocale)} pts · {messages.common.sector} {entry.sector}
                    </Text>
                    <Text style={styles.cardStats}>
                      {entry.chassisId} / {entry.weaponId} ·{' '}
                      {isLegacy ? fmt(messages.garage.legacyTag, { version: entry.version ?? 1 }) : 'v11'}
                    </Text>
                  </View>
                  {!isLegacy ? (
                    <>
                      <Pressable onPress={() => onPlayReplay(entry)} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>{messages.garage.view}</Text>
                      </Pressable>
                      <Pressable onPress={() => onCopyReplayCode(entry)} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>FR11</Text>
                      </Pressable>
                    </>
                  ) : null}
                  <Pressable onPress={() => onDeleteReplay(entry.id)} style={styles.delBtn}>
                    <Text style={styles.delBtnText}>×</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Arquivo narrativo (misterio central, escenas canónicas, episodio, 6 capítulos, 4 faccións, rexistros e dilema) */}
      {(() => {
        const nm = messages.narrative;
        const sc = nm.scenes;
        const narr = getNarrativeState(progress);
        const pendingDef = getDilemmaById(narr.pendingDilemmaId);
        const evacuationLevel = computeEvacuationLevel(narr);
        const endingKey = getEndingKey(narr.finalGateChoice, narr.confessedToIlan);
        const openQuestion = nm.episode.openQuestions[narr.episode.openQuestionId];
        const hasCh2 = narr.unlockedChapters.includes('chapter_2');
        const hasCh4 = narr.unlockedChapters.includes('chapter_4');
        const hasCh5 = narr.unlockedChapters.includes('chapter_5');
        const hasCh6 = narr.unlockedChapters.includes('chapter_6');
        return (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.heading}>{nm.archiveHeading}</Text>
              <Text style={styles.cardStats}>
                {fmt(nm.progressChapters, {
                  count: narr.unlockedChapters.length,
                  total: CHAPTER_IDS.length,
                })}{' '}
                ·{' '}
                {fmt(nm.progressLogs, {
                  count: narr.unlockedLogs.length,
                  total: NARRATIVE_LOG_CATALOG.length,
                })}
              </Text>
            </View>
            <Text style={styles.headerSub}>
              {nm.protagonistName} · {nm.protagonistRole}
            </Text>
            <Text style={styles.cardStats}>{nm.mysteryQuestion}</Text>
            <Text style={styles.cardStats}>
              {fmt(nm.episode.heading, { num: narr.episode.episodeNumber })} · {openQuestion.title} ·{' '}
              {nm.evacuation.heading}: {nm.evacuation.levels[evacuationLevel]} ·{' '}
              {nm.evacuation.valveStates[narr.valveStatus]}
            </Text>
            <View style={[styles.langRow, { flexWrap: 'wrap' }]}>
              {(['story', 'chapters', 'operations', 'factions', 'logs', 'relics', 'consequences', 'dilemma'] as const).map((t) => {
                const active = archiveTab === t;
                const label =
                  t === 'dilemma' && pendingDef ? `${nm.tabs[t]} (1)` : nm.tabs[t];
                return (
                  <Pressable
                    key={t}
                    onPress={() => setArchiveTab(t)}
                    style={[styles.smallBtn, active && styles.langBtnActive]}
                  >
                    <Text style={[styles.smallBtnText, active && styles.langBtnTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {archiveTab === 'story' ? (
              <View style={styles.replayList}>
                <View style={styles.replayRow}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.replayTitle}>{sc.ch1.title}</Text>
                    <Text style={styles.cardStats}>{sc.ch1.fragmentLine}</Text>
                    <Text style={styles.cardStats}>{sc.ch1.velaLie}</Text>
                  </View>
                </View>

                <View style={styles.replayRow}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.replayTitle}>{sc.ch2.title}</Text>
                    {!hasCh2 && !narr.chapter2Resolved ? (
                      <Text style={styles.cardStats}>{sc.lockedHint}</Text>
                    ) : narr.chapter2Resolved ? (
                      <Text style={styles.cardStats}>
                        {narr.valveStatus === 'dismantled'
                          ? sc.ch2.resolvedDismantled
                          : sc.ch2.resolvedDetour}
                      </Text>
                    ) : (
                      <>
                        <Text style={styles.cardStats}>{sc.ch2.marenOffer}</Text>
                        <Pressable
                          disabled={!onResolveValveChoice}
                          onPressIn={() => {
                            if (!onResolveValveChoice) return;
                            setHoldingValve(true);
                            if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                            holdTimerRef.current = setTimeout(() => {
                              setHoldingValve(false);
                              onResolveValveChoice('dismantle');
                            }, 1200);
                          }}
                          onPressOut={() => {
                            setHoldingValve(false);
                            if (holdTimerRef.current) {
                              clearTimeout(holdTimerRef.current);
                              holdTimerRef.current = null;
                            }
                          }}
                          style={[styles.outlineBtn, { minHeight: 44, justifyContent: 'center' }]}
                        >
                          <Text style={styles.outlineBtnText}>
                            {holdingValve ? sc.ch2.holdingLabel : sc.ch2.holdToDismantle}
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={!onResolveValveChoice}
                          onPress={() => onResolveValveChoice?.('detour')}
                          style={[styles.smallBtn, { minHeight: 44, justifyContent: 'center' }]}
                        >
                          <Text style={styles.smallBtnText}>{sc.ch2.detourBtn}</Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                </View>

                {hasCh4 ? (
                  <View style={styles.replayRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.replayTitle}>{sc.ch4.title}</Text>
                      <Text style={styles.cardStats}>{sc.ch4.logLine}</Text>
                      <Text style={styles.cardStats}>{sc.ch4.soraLieFound}</Text>
                      <Text style={styles.cardStats}>
                        {narr.valveStatus === 'dismantled'
                          ? sc.ch4.soraIfDismantled
                          : sc.ch4.soraIfIntact}
                      </Text>
                      {!narr.chapter4Seen && onMarkSceneSeen ? (
                        <Pressable
                          onPress={() => onMarkSceneSeen('chapter_4')}
                          style={styles.smallBtn}
                        >
                          <Text style={styles.smallBtnText}>{sc.markRead}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {hasCh5 ? (
                  <View style={styles.replayRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.replayTitle}>{sc.ch5.title}</Text>
                      <Text style={styles.cardStats}>{sc.ch5.fullMessage}</Text>
                      <Text style={styles.cardStats}>{sc.ch5.ilanReason}</Text>
                      <Text style={styles.cardStats}>
                        {narr.detourTaken || narr.ilanMemoryLevel === 'faded'
                          ? sc.ch5.memoryFaded
                          : sc.ch5.memoryFull}
                      </Text>
                      <Text style={styles.cardStats}>{sc.ch5.techCompleteNote}</Text>
                    </View>
                  </View>
                ) : null}

                {hasCh6 ? (
                  <View style={styles.replayRow}>
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text style={styles.replayTitle}>{sc.ch6.title}</Text>
                      <Text style={styles.cardStats}>{sc.ch6.ruleOpenVsSeal}</Text>
                      <Text style={styles.cardStats}>
                        {nm.k9Terminal.heading} · {nm.k9Terminal.hoursValue} · {nm.k9Terminal.priorClosureValue}
                      </Text>
                      {!endingKey ? (
                        narr.confessedToIlan === null ? (
                          <>
                            <Text style={styles.cardStats}>{sc.ch6.zeroPenaltyNote}</Text>
                            <Pressable
                              onPress={() => onResolveConfession?.(true)}
                              style={[styles.smallBtn, { minHeight: 44, justifyContent: 'center' }]}
                            >
                              <Text style={styles.smallBtnText}>{sc.ch6.confessBtn}</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => onResolveConfession?.(false)}
                              style={[styles.smallBtn, { minHeight: 44, justifyContent: 'center' }]}
                            >
                              <Text style={styles.smallBtnText}>{sc.ch6.silentBtn}</Text>
                            </Pressable>
                          </>
                        ) : (
                          <>
                            <Pressable
                              onPress={() => onResolveFinalGate?.('open')}
                              style={[styles.launchBtn, { minHeight: 44, justifyContent: 'center' }]}
                            >
                              <Text style={styles.launchText}>{sc.ch6.openGateBtn}</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => onResolveFinalGate?.('seal')}
                              style={[styles.outlineBtn, { minHeight: 44, justifyContent: 'center' }]}
                            >
                              <Text style={styles.outlineBtnText}>{sc.ch6.sealLineBtn}</Text>
                            </Pressable>
                          </>
                        )
                      ) : (
                        <>
                          <Text style={styles.replayTitle}>{nm.endings[endingKey].title}</Text>
                          <Text style={styles.cardStats}>{nm.endings[endingKey].line}</Text>
                          <Text style={styles.cardStats}>{nm.commonEpilogue.setting}</Text>
                          <Text style={styles.cardStats}>
                            {narr.confessedToIlan
                              ? nm.commonEpilogue.confessedLine
                              : nm.commonEpilogue.silentLine}
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : archiveTab === 'chapters' ? (
              <View style={styles.replayList}>
                {CHAPTER_IDS.map((chId) => {
                  const unlocked = narr.unlockedChapters.includes(chId);
                  const copy = nm.chapters[chId];
                  return (
                    <View key={chId} style={styles.replayRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.replayTitle}>{copy.title}</Text>
                        <Text style={styles.cardStats}>
                          {unlocked ? copy.summary : copy.unlockHint}
                        </Text>
                      </View>
                      <Text style={styles.cardStats}>
                        {unlocked ? nm.chapterUnlocked : nm.chapterLocked}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : archiveTab === 'operations' ? (() => {
              const baseOps = OPERATION_CATALOG.filter((o) => o.category === 'story_core');
              const factionOps = OPERATION_CATALOG.filter((o) => o.category === 'faction_exclusive');
              const renderOpRow = (op: (typeof OPERATION_CATALOG)[number]) => {
                const copy = nm.operations[op.id];
                const isCompleted = narr.completedOperationIds.includes(op.id);
                const isActive = narr.activeOperationId === op.id;
                const isUnlocked = isFactionOperationUnlocked(op.id, narr);
                const stepCounts = narr.operationStepProgress[op.id] ?? op.steps.map(() => 0);
                return (
                  <View key={op.id} style={styles.replayRow}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.replayTitle}>
                        {copy.title}
                        {op.faction ? ` · ${nm.factions[op.faction].name}` : ''}
                      </Text>
                      <Text style={styles.cardStats}>{copy.summary}</Text>
                      <Text style={styles.cardStats}>
                        {op.steps
                          .map((s, idx) => `${copy.steps[idx]} (${stepCounts[idx] ?? 0}/${s.target})`)
                          .join(' · ')}
                      </Text>
                    </View>
                    {isCompleted ? (
                      <Text style={styles.cardStats}>{nm.opLabels.completed}</Text>
                    ) : !isUnlocked ? (
                      <Text style={styles.cardStats}>{nm.chapterLocked}</Text>
                    ) : (
                      <Pressable
                        disabled={isOperationLocked || !onSelectOperation}
                        onPress={() => onSelectOperation?.(isActive ? null : op.id)}
                        style={styles.smallBtn}
                      >
                        <Text style={styles.smallBtnText}>
                          {isOperationLocked
                            ? nm.opLabels.lockedPlaying
                            : isActive
                              ? nm.opLabels.deselect
                              : nm.opLabels.select}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              };
              return (
                <View style={styles.replayList}>
                  {baseOps.map(renderOpRow)}
                  <Text style={[styles.cardStats, { color: MOBILE_COLORS.accent, marginTop: 6 }]}>
                    {nm.factionOpsHeading}
                  </Text>
                  {factionOps.map(renderOpRow)}
                </View>
              );
            })() : archiveTab === 'factions' ? (
              <View style={styles.replayList}>
                {FACTION_IDS.map((fId) => {
                  const rep = narr.factionReputation[fId];
                  const standing = getFactionStanding(rep);
                  const consequences = getFactionConsequenceSummary(fId, narr);
                  const copy = nm.factions[fId];
                  return (
                    <View key={fId} style={styles.replayRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.replayTitle}>
                          {copy.name} · {nm.standings[standing]} ({rep > 0 ? `+${rep}` : rep})
                        </Text>
                        <Text style={styles.cardStats}>
                          {copy.philosophy} · {nm.evacuation.routeSupport[consequences.routeSupport]} ·{' '}
                          {nm.evacuation.convoyStates[consequences.convoyPresence]}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : archiveTab === 'logs' ? (
              <View style={styles.replayList}>
                {NARRATIVE_LOG_CATALOG.map((item) => {
                  const unlocked = narr.unlockedLogs.includes(item.id);
                  const copy = nm.logs[item.id];
                  return (
                    <View key={item.id} style={styles.replayRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.replayTitle}>{copy.title}</Text>
                        <Text style={styles.cardStats}>
                          {unlocked ? copy.body : nm.logLocked}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : archiveTab === 'relics' ? (
              <View style={styles.replayList}>
                <Text style={styles.cardStats}>
                  {fmt(nm.relicLabels.propsCount, { count: narr.storyPropsInteracted })}
                </Text>
                {RELIC_CATALOG.map((relic) => {
                  const copy = nm.relics[relic.id];
                  const recovered = narr.recoveredRelics.includes(relic.id);
                  const claimed = narr.claimedRelicRewards.includes(relic.id);
                  return (
                    <View key={relic.id} style={styles.replayRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.replayTitle}>{copy.name}</Text>
                        <Text style={styles.cardStats}>
                          {recovered ? copy.lore : nm.logLocked}
                        </Text>
                      </View>
                      {!recovered ? (
                        <Text style={styles.cardStats}>{nm.relicLabels.locked}</Text>
                      ) : claimed ? (
                        <Text style={styles.cardStats}>{nm.relicLabels.claimed}</Text>
                      ) : (
                        <Pressable
                          disabled={!onClaimRelic}
                          onPress={() => onClaimRelic?.(relic.id)}
                          style={styles.smallBtn}
                        >
                          <Text style={styles.smallBtnText}>
                            {fmt(nm.relicLabels.claim, { scrap: relic.rewardScrap })}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            ) : archiveTab === 'consequences' ? (
              <View style={styles.replayList}>
                {WORLD_FLAG_IDS.map((flagId) => {
                  const active = narr.worldFlags.includes(flagId);
                  const copy = nm.worldFlags[flagId];
                  return (
                    <View key={flagId} style={styles.replayRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.replayTitle}>{copy.title}</Text>
                        <Text style={styles.cardStats}>{copy.desc}</Text>
                      </View>
                      <Text style={styles.cardStats}>
                        {active ? nm.flagLabels.activeTag : nm.flagLabels.inactiveTag}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : !pendingDef ? (
              <Text style={styles.cardStats}>{nm.noPendingDilemma}</Text>
            ) : (
              <View style={{ gap: 8 }}>
                <Text style={styles.replayTitle}>{nm.dilemmas[pendingDef.id].title}</Text>
                <Text style={styles.cardStats}>{nm.dilemmas[pendingDef.id].prompt}</Text>
                {([0, 1] as const).map((idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => onResolveDilemma(pendingDef.id, idx)}
                    style={idx === 0 ? styles.launchBtn : styles.outlineBtn}
                  >
                    <Text style={idx === 0 ? styles.launchText : styles.outlineBtnText}>
                      {nm.dilemmas[pendingDef.id].options[idx].label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      })()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MOBILE_COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 30 },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingBottom: 12,
  },
  headerCopy: { gap: 2 },
  heading: { color: MOBILE_COLORS.textPrimary, fontSize: 22, fontWeight: '700' },
  headerSub: { color: MOBILE_COLORS.textSecondary, fontSize: 11 },
  launchBtn: {
    backgroundColor: MOBILE_COLORS.accent,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  launchText: { color: MOBILE_COLORS.accentInk, fontSize: 12, fontWeight: '700' },
  notice: { padding: 10, borderWidth: 1, backgroundColor: MOBILE_COLORS.surface },
  noticeOk: { borderColor: MOBILE_COLORS.success },
  noticeErr: { borderColor: MOBILE_COLORS.error },
  noticeText: { fontSize: 12, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionTitle: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  multiplierText: {
    color: MOBILE_COLORS.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chassisItem: {
    flex: 1,
    minWidth: 170,
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderTopWidth: 2,
    borderColor: MOBILE_COLORS.border,
    borderTopColor: 'transparent',
    padding: 12,
    gap: 4,
  },
  chassisItemActive: {
    backgroundColor: MOBILE_COLORS.surfaceElevated,
    borderTopColor: MOBILE_COLORS.accent,
  },
  ledger: {
    borderTopWidth: 1,
    borderTopColor: MOBILE_COLORS.border,
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    borderLeftWidth: 2,
    borderLeftColor: 'transparent',
  },
  ledgerRowActive: {
    backgroundColor: MOBILE_COLORS.surfaceElevated,
    borderLeftColor: MOBILE_COLORS.accent,
  },
  ledgerRowSuccess: {
    backgroundColor: MOBILE_COLORS.surfaceElevated,
    borderLeftColor: MOBILE_COLORS.success,
  },
  ledgerLeft: { flex: 1, gap: 2 },
  cardCode: { color: MOBILE_COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  accentText: { color: MOBILE_COLORS.accent },
  cardSub: { color: MOBILE_COLORS.textSecondary, fontSize: 11 },
  cardStats: { color: MOBILE_COLORS.textSecondary, fontSize: 11 },
  mutatorState: { fontSize: 11, fontWeight: '700' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  sectionBlock: {
    flex: 1,
    minWidth: 240,
    gap: 10,
    paddingTop: 4,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    color: MOBILE_COLORS.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    backgroundColor: MOBILE_COLORS.surface,
  },
  smallBtnText: { color: MOBILE_COLORS.textPrimary, fontSize: 11, fontWeight: '600' },
  outlineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.accent,
  },
  outlineBtnText: { color: MOBILE_COLORS.accent, fontSize: 11, fontWeight: '700' },
  delBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.error,
  },
  delBtnText: { color: MOBILE_COLORS.error, fontSize: 12, fontWeight: '700' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingBottom: 8,
  },
  toggleLabel: { color: MOBILE_COLORS.textSecondary, fontSize: 12 },
  langRow: { flexDirection: 'row', gap: 6 },
  langBtnActive: {
    borderColor: MOBILE_COLORS.accent,
    backgroundColor: MOBILE_COLORS.accent,
  },
  langBtnTextActive: {
    color: MOBILE_COLORS.accentInk,
    fontWeight: '700',
  },
  replayList: { borderTopWidth: 1, borderTopColor: MOBILE_COLORS.border },
  replayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingVertical: 9,
  },
  replayTitle: { color: MOBILE_COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
});
