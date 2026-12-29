import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMobileI18n } from '../i18n';
import { MOBILE_COLORS } from '../theme';

export function GuideScreen() {
  const { messages } = useMobileI18n();
  const guide = messages.guide;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>{guide.heading}</Text>
      </View>
      <View style={styles.list}>
        {guide.mobileSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.items.map((item) => (
              <Text key={item} style={styles.item}>
                • {item}
              </Text>
            ))}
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
  },
  heading: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  list: {
    gap: 16,
  },
  section: {
    borderLeftWidth: 2,
    borderLeftColor: MOBILE_COLORS.accent,
    paddingLeft: 14,
    gap: 6,
  },
  sectionTitle: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  item: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
