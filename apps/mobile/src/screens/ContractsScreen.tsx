import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FRACTURE_SOUND_IDS } from '../fractureCore';
import { useMobileI18n } from '../i18n';
import { MOBILE_COLORS } from '../theme';

export function ContractsScreen({ replayCount }: { replayCount: number }) {
  const { messages, fmt } = useMobileI18n();
  const cMessages = messages.contracts;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>{cMessages.mobileHeading}</Text>
        <Text style={styles.meta}>
          {fmt(cMessages.mobileMeta, { count: replayCount })}
        </Text>
      </View>

      <View style={styles.list}>
        {cMessages.mobileItems.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.id}>{c.id}</Text>
              <Text style={styles.status}>{cMessages.mobileStatusActive}</Text>
            </View>
            <Text style={styles.title}>{c.title}</Text>
            <Text style={styles.detail}>
              {fmt(c.detail, { count: FRACTURE_SOUND_IDS.length })}
            </Text>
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
