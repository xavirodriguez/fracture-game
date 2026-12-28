import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FRACTURE_SOUND_IDS } from '../fractureCore';
import { MOBILE_COLORS } from '../theme';

const CONTRACTS = [
  {
    id: 'CORE-60HZ',
    title: 'Simulación fija 60 Hz',
    detail: 'FractureSimulation y FractureLoopCoordinator corren sin DOM ni React en el bucle crítico.',
    status: 'ACTIVO',
  },
  {
    id: 'REPLAY-FR4',
    title: 'Replays deterministas v4',
    detail: 'Codificación Base64URL pura (encoding.ts) y entradas cuantizadas (inputFusion.ts).',
    status: 'ACTIVO',
  },
  {
    id: 'RENDER-SKIA',
    title: 'Renderizado GPU Skia',
    detail: 'Cámara adaptativa (cameraMath.ts) y geometría de cintas (trailParity.ts) compartidas.',
    status: 'ACTIVO',
  },
  {
    id: 'STORAGE-ASYNC',
    title: 'Persistencia tipada',
    detail: 'AsyncStorage sobre AsyncKeyValueStorage con errores tipados y saneado de esquema.',
    status: 'ACTIVO',
  },
  {
    id: 'AUDIO-WAV',
    title: 'Audio pre-renderizado',
    detail: `${FRACTURE_SOUND_IDS.length} pistas WAV generadas desde FRACTURE_RECIPES (sin wavefile en Hermes).`,
    status: 'ACTIVO',
  },
];

export function ContractsScreen({ replayCount }: { replayCount: number }) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>CONTRATOS DE ARQUITECTURA</Text>
      <Text style={styles.heading}>Estado del núcleo móvil</Text>
      <Text style={styles.meta}>
        Replays almacenados: {replayCount} · Motor: Hermes / Skia / Expo SDK
      </Text>

      <View style={styles.list}>
        {CONTRACTS.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.id}>{c.id}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{c.status}</Text>
              </View>
            </View>
            <Text style={styles.title}>{c.title}</Text>
            <Text style={styles.detail}>{c.detail}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.chromeBg,
  },
  content: {
    padding: 18,
    gap: 10,
  },
  eyebrow: {
    color: MOBILE_COLORS.amber,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  heading: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  meta: {
    color: MOBILE_COLORS.textMuted,
    fontSize: 12,
    marginBottom: 4,
  },
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  row: {
    flex: 1,
    minWidth: 220,
    backgroundColor: MOBILE_COLORS.panelSurface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  id: {
    color: MOBILE_COLORS.cyan,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  badge: {
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    borderColor: MOBILE_COLORS.repair,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    color: MOBILE_COLORS.repair,
    fontSize: 9,
    fontWeight: '800',
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  detail: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
});
