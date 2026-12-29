import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MOBILE_COLORS } from '../theme';

const GUIDE_SECTIONS = [
  {
    title: 'Conducción twin-stick',
    items: [
      'Stick izquierdo: acelera, frena y gira el chasis con física arcade.',
      'Stick derecho: apunta la torreta de forma independiente y auto-dispara al superar el umbral.',
      'Derrape: reduce agarre lateral, carga turbo y dispara el bonus de roce cercano.',
      'Turbo: impulso de velocidad e impacto de embestida contra drones.',
    ],
  },
  {
    title: 'Bucle de expedición',
    items: [
      'Limpia cada sector aprovechando barriles explosivos y reacciones en cadena.',
      'Al completar un sector elige una de las rutas tácticas con módulos y riesgo.',
      'Los jefes aparecen con fases, láseres telegrafiados y nodos débiles destructibles.',
    ],
  },
  {
    title: 'Paridad y replays FR5',
    items: [
      'Toda partida usa paso fijo de 60 Hz y entradas cuantizadas compatibles con la versión Web.',
      'Comparte códigos FR5-... desde el Garaje para verificar 0 divergencias entre móvil y escritorio.',
      'El botón Atrás de Android pausa o reanuda la partida; salir a segundo plano pausa automáticamente.',
    ],
  },
];

export function GuideScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>Guía de expedición</Text>
      </View>
      <View style={styles.list}>
        {GUIDE_SECTIONS.map((section) => (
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
