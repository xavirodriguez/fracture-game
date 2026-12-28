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
  WEAPON_LIST,
  computeScoreMultiplier,
  getFractureMutators,
  type ChassisId,
  type FractureStoredProgress,
  type SavedReplayEntry,
  type WeaponId,
} from '../fractureCore';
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
  onLaunchRun: () => void;
  onImportReplayCode: (code: string) => void;
  onCopyReplayCode: (entry: SavedReplayEntry) => void;
  onPlayReplay: (entry: SavedReplayEntry) => void;
  onDeleteReplay: (id: string) => void;
  onCopySeedLink: () => void;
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
  onLaunchRun,
  onImportReplayCode,
  onCopyReplayCode,
  onPlayReplay,
  onDeleteReplay,
  onCopySeedLink,
}: GarageScreenProps) {
  const [importText, setImportText] = useState('');
  const mutators = getFractureMutators();
  const multiplier = computeScoreMultiplier(progress.activeMutators);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>GARAJE TÁCTICO</Text>
          <Text style={styles.heading}>Configuración de salida</Text>
        </View>
        <Pressable onPress={onLaunchRun} style={styles.launchBtn}>
          <Text style={styles.launchText}>DESPLEGAR</Text>
        </Pressable>
      </View>

      {statusMessage ? (
        <View
          style={[
            styles.notice,
            statusMessage.ok ? styles.noticeOk : styles.noticeErr,
          ]}
        >
          <Text style={styles.noticeText}>{statusMessage.text}</Text>
        </View>
      ) : null}

      {/* Chassis */}
      <Text style={styles.sectionTitle}>CHASIS</Text>
      <View style={styles.rowWrap}>
        {CHASSIS_LIST.map((ch) => {
          const active = progress.selectedChassis === ch.id;
          return (
            <Pressable
              key={ch.id}
              onPress={() => onSelectChassis(ch.id)}
              style={[styles.card, active && styles.cardActiveCyan]}
            >
              <Text style={[styles.cardCode, active && styles.accentCyan]}>
                {ch.code} · {ch.name}
              </Text>
              <Text style={styles.cardSub}>{ch.role}</Text>
              <Text style={styles.cardStats}>
                HP {ch.maxHp} · VEL {ch.stats.speed} · DER {ch.stats.drift}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Weapons */}
      <Text style={styles.sectionTitle}>ARMA DE TORRETA</Text>
      <View style={styles.rowWrap}>
        {WEAPON_LIST.map((wp) => {
          const active = progress.selectedWeapon === wp.id;
          return (
            <Pressable
              key={wp.id}
              onPress={() => onSelectWeapon(wp.id)}
              style={[styles.card, active && styles.cardActiveAmber]}
            >
              <Text style={[styles.cardCode, active && styles.accentAmber]}>
                {wp.shortName}
              </Text>
              <Text style={styles.cardSub}>{wp.role}</Text>
              <Text style={styles.cardStats}>
                DMG {wp.damage} · CAD {wp.stats.cadence}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Seed + Preferences */}
      <View style={styles.twoCol}>
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>SEMILLA Y ENLACE</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={seedInput}
              onChangeText={onSeedChange}
              placeholder="FR-4026"
              placeholderTextColor={MOBILE_COLORS.textMuted}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Pressable onPress={onRandomSeed} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>AZAR</Text>
            </Pressable>
            <Pressable onPress={onCopySeedLink} style={styles.smallBtn}>
              <Text style={styles.smallBtnText}>LINK</Text>
            </Pressable>
          </View>
          <Text style={styles.cardStats}>
            Récord: {progress.bestScore} · Mejor oleada: {progress.bestWave} · Chatarra: {progress.totalScrap}
          </Text>
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>OPCIONES</Text>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Audio silenciado</Text>
            <Switch
              value={progress.muted}
              onValueChange={onToggleMuted}
              trackColor={{ false: '#2e333c', true: MOBILE_COLORS.amber }}
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Reducir movimiento</Text>
            <Switch
              value={progress.reducedMotion}
              onValueChange={onToggleReducedMotion}
              trackColor={{ false: '#2e333c', true: MOBILE_COLORS.cyan }}
            />
          </View>
        </View>
      </View>

      {/* Mutators */}
      <Text style={styles.sectionTitle}>
        MUTADORES (MULT ×{multiplier.toFixed(2)})
      </Text>
      <View style={styles.rowWrap}>
        {mutators.map((m) => {
          const active = progress.activeMutators.includes(m.id);
          return (
            <Pressable
              key={m.id}
              onPress={() => onToggleMutator(m.id)}
              style={[
                styles.card,
                active &&
                  (m.polarity === 'risk'
                    ? styles.cardActiveAmber
                    : styles.cardActiveCyan),
              ]}
            >
              <Text style={styles.cardCode}>
                {m.name} {m.scoreDelta > 0 ? `(+${Math.round(m.scoreDelta * 100)}%)` : ''}
              </Text>
              <Text style={styles.cardSub}>{m.description}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Replays */}
      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>IMPORTAR / GESTIONAR REPLAYS FR4</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={importText}
            onChangeText={setImportText}
            placeholder="Pega código FR4-..."
            placeholderTextColor={MOBILE_COLORS.textMuted}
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
            style={styles.smallBtn}
          >
            <Text style={styles.smallBtnText}>IMPORTAR</Text>
          </Pressable>
        </View>

        {savedReplays.length === 0 ? (
          <Text style={styles.cardStats}>
            Aún no hay replays guardados. Termina una expedición o importa un código FR4-.
          </Text>
        ) : (
          <View style={styles.replayList}>
            {savedReplays.map((entry) => (
              <View key={entry.id} style={styles.replayRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.replayTitle}>
                    {entry.seed} · {entry.score} pts · Sector {entry.sector}
                  </Text>
                  <Text style={styles.cardStats}>
                    {entry.chassisId} / {entry.weaponId} · v{entry.version ?? 4}
                  </Text>
                </View>
                <Pressable onPress={() => onPlayReplay(entry)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>VER</Text>
                </Pressable>
                <Pressable onPress={() => onCopyReplayCode(entry)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>FR4</Text>
                </Pressable>
                <Pressable onPress={() => onDeleteReplay(entry.id)} style={styles.delBtn}>
                  <Text style={styles.delBtnText}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MOBILE_COLORS.chromeBg },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    color: MOBILE_COLORS.amber,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  heading: { color: MOBILE_COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  launchBtn: {
    backgroundColor: MOBILE_COLORS.cyan,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
  },
  launchText: { color: MOBILE_COLORS.inkDark, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  notice: { padding: 10, borderRadius: 6, borderWidth: 1 },
  noticeOk: { borderColor: MOBILE_COLORS.repair, backgroundColor: 'rgba(52, 211, 153, 0.12)' },
  noticeErr: { borderColor: MOBILE_COLORS.danger, backgroundColor: 'rgba(220, 38, 38, 0.14)' },
  noticeText: { color: MOBILE_COLORS.textPrimary, fontSize: 12 },
  sectionTitle: {
    color: MOBILE_COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: {
    flex: 1,
    minWidth: 160,
    backgroundColor: MOBILE_COLORS.panelSurface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    borderRadius: 8,
    padding: 10,
    gap: 3,
  },
  cardActiveCyan: { borderColor: MOBILE_COLORS.cyan, backgroundColor: 'rgba(34, 211, 238, 0.08)' },
  cardActiveAmber: { borderColor: MOBILE_COLORS.amber, backgroundColor: 'rgba(245, 158, 11, 0.08)' },
  cardCode: { color: MOBILE_COLORS.textPrimary, fontSize: 12, fontWeight: '800' },
  accentCyan: { color: MOBILE_COLORS.cyan },
  accentAmber: { color: MOBILE_COLORS.amber },
  cardSub: { color: MOBILE_COLORS.textSecondary, fontSize: 11 },
  cardStats: { color: MOBILE_COLORS.textMuted, fontSize: 10 },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  panel: {
    flex: 1,
    minWidth: 240,
    backgroundColor: MOBILE_COLORS.panelSurface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.chromeBg,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    color: MOBILE_COLORS.textPrimary,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    backgroundColor: MOBILE_COLORS.chromeBg,
  },
  smallBtnText: { color: MOBILE_COLORS.textPrimary, fontSize: 11, fontWeight: '800' },
  delBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.danger,
  },
  delBtnText: { color: MOBILE_COLORS.danger, fontSize: 12, fontWeight: '900' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: { color: MOBILE_COLORS.textSecondary, fontSize: 12 },
  replayList: { gap: 6 },
  replayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: MOBILE_COLORS.panelBorder,
    paddingTop: 8,
  },
  replayTitle: { color: MOBILE_COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
});
