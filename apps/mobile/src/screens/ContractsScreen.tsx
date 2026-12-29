import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FRACTURE_SOUND_IDS } from '../fractureCore';
import { MOBILE_COLORS } from '../theme';

const CONTRACTS = [
  {
    id: 'CORE-60HZ',
    title: 'Simulación fija 60 Hz',
    detail: 'FractureSimulation y FractureLoopCoordinator corren sin DOM ni React en el bucle crítico.',
    status: 'Activo',
  },
  {
    id: 'REPLAY-FR5',
    title: 'Replays deterministas v5',
    detail: 'Codificación Base64URL pura (encoding.ts) y entradas cuantizadas (inputFusion.ts).',
    status: 'Activo',
  },
  {
    id: 'RENDER-SKIA',
    title: 'Renderizado GPU Skia',
    detail: 'Cámara adaptativa (cameraMath.ts) y geometría de cintas (trailParity.ts) compartidas.',
    status: 'Activo',
  },
  {
    id: 'STORAGE-ASYNC',
    title: 'Persistencia tipada',
    detail: 'AsyncStorage sobre AsyncKeyValueStorage con errores tipados y saneado de esquema.',
    status: 'Activo',
  },
  {
    id: 'AUDIO-WAV',
    title: 'Audio pre-renderizado',
    detail: `${FRACTURE_SOUND_IDS.length} pistas WAV generadas desde FRACTURE_RECIPES (sin wavefile en Hermes).`,
    status: 'Activo',
  },
];

export function ContractsScreen({ replayCount }: { replayCount: number }) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>Estado del núcleo móvil</Text>
        <Text style={styles.meta}>
          Replays almacenados: {replayCount} · Motor: Hermes / Skia / Expo SDK
        </Text>
      </View>

      <View style={styles.list}>
        {CONTRACTS.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.id}>{c.id}</Text>
              <Text style={styles.status}>{c.status}</Text>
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
    backgroundColor: MOBILE_COLORS.bg,
  },
  content: {
    padding: 18,
    gap: 14,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingBottom: 12,
    gap: 3,
  },
  heading: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  meta: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: MOBILE_COLORS.border,
  },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_COLORS.border,
    paddingVertical: 12,
    gap: 3,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  id: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  status: {
    color: MOBILE_COLORS.success,
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  detail: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
