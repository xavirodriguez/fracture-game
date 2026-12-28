import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MOBILE_COLORS } from '../theme';

const GUIDE_SECTIONS = [
  {
    title: 'CONDUCCIÓN TWIN-STICK',
    items: [
      'Stick izquierdo: acelera, frena y gira el chasis con física arcade.',
      'Stick derecho: apunta la torreta de forma independiente y auto-dispara al superar el umbral.',
      'DERRAPE: reduce agarre lateral, carga turbo y dispara el bonus de roce cercano.',
      'TURBO: impulso de velocidad e impacto de embestida contra drones.',
    ],
  },
  {
    title: 'BUCLE DE EXPEDICIÓN',
    items: [
      'Limpia cada sector aprovechando barriles explosivos y reacciones en cadena.',
      'Al completar un sector elige una de las rutas tácticas con módulos y riesgo.',
      'Los jefes aparecen con fases, láseres telegrafiados y nodos débiles destructibles.',
    ],
  },
  {
    title: 'PARIDAD Y REPLAYS FR4',
    items: [
      'Toda partida usa paso fijo de 60 Hz y entradas cuantizadas compatibles con la versión Web.',
      'Comparte códigos FR4-... desde el Garaje para verificar 0 divergencias entre móvil y escritorio.',
      'El botón Atrás de Android pausa o reanuda la partida; salir a segundo plano pausa automáticamente.',
    ],
  },
];

export function GuideScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>MANUAL OPERATIVO</Text>
      <Text style={styles.heading}>Guía rápida de piloto</Text>
      <View style={styles.grid}>
        {GUIDE_SECTIONS.map((section) => (
          <View key={section.title} style={styles.card}>
            <Text style={styles.cardTitle}>{section.title}</Text>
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
    marginBottom: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    flex: 1,
    minWidth: 220,
    backgroundColor: MOBILE_COLORS.panelSurface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.panelBorder,
    borderRadius: 8,
    padding: 14,
    gap: 6,
  },
  cardTitle: {
    color: MOBILE_COLORS.cyan,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2,
  },
  item: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
