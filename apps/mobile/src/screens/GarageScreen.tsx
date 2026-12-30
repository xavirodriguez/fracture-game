import React, { useState } from 'react';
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
  CHASSIS_LIST,
  SUPPORTED_LOCALES,
  WEAPON_LIST,
  computeScoreMultiplier,
  getFractureMutators,
  getLocalizedChassis,
  getLocalizedWeapon,
  type ChassisId,
  type ExpeditionMode,
  type FractureLocale,
  type FractureStoredProgress,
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
}

export function GarageScreen({
  progress,
  seedInput,
  savedReplays,
  statusMessage,
  onSelectChassis,
  onSelectWeapon,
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
}: GarageScreenProps) {
  const { locale, intlLocale, messages, fmt } = useMobileI18n();
  const [importText, setImportText] = useState('');
  const [selectedMode, setSelectedMode] = useState<ExpeditionMode>('campaign');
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
        <Text style={styles.sectionTitle}>{messages.common.replay} FR8</Text>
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
              const isLegacy = (entry.version ?? 1) < 8;
              return (
                <View key={entry.id} style={styles.replayRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.replayTitle}>
                      {entry.seed} · {entry.score.toLocaleString(intlLocale)} pts · {messages.common.sector} {entry.sector}
                    </Text>
                    <Text style={styles.cardStats}>
                      {entry.chassisId} / {entry.weaponId} ·{' '}
                      {isLegacy ? fmt(messages.garage.legacyTag, { version: entry.version ?? 1 }) : 'v8'}
                    </Text>
                  </View>
                  {!isLegacy ? (
                    <>
                      <Pressable onPress={() => onPlayReplay(entry)} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>{messages.garage.view}</Text>
                      </Pressable>
                      <Pressable onPress={() => onCopyReplayCode(entry)} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>FR8</Text>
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
