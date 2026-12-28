import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_COLORS } from '../theme';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado en la aplicación.',
    };
  }

  componentDidCatch(error: Error): void {
    console.warn('[fracture:mobile] ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.tag}>FRACTURE // RECUPERACIÓN</Text>
          <Text style={styles.title}>Algo interrumpió la partida</Text>
          <Text style={styles.message}>{this.state.message}</Text>
          <Pressable
            onPress={() => this.setState({ hasError: false, message: '' })}
            style={styles.button}
          >
            <Text style={styles.buttonText}>REINTENTAR</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.chromeBg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  tag: {
    color: MOBILE_COLORS.amber,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  message: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 420,
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.cyan,
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
  },
  buttonText: {
    color: MOBILE_COLORS.cyan,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
