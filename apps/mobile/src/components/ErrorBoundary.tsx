import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMessages } from '../fractureCore';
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
      message: error?.message || getMessages().errorBoundary.fallback,
    };
  }

  componentDidCatch(error: Error): void {
    console.warn('[fracture:mobile] ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      const m = getMessages().errorBoundary;
      return (
        <View style={styles.container}>
          <View style={styles.panel}>
            <Text style={styles.title}>{m.title}</Text>
            <Text style={styles.message}>{this.state.message}</Text>
            <Pressable
              onPress={() => this.setState({ hasError: false, message: '' })}
              style={styles.button}
            >
              <Text style={styles.buttonText}>{m.retry}</Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  panel: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: MOBILE_COLORS.surface,
    borderWidth: 1,
    borderColor: MOBILE_COLORS.border,
    borderTopWidth: 2,
    borderTopColor: MOBILE_COLORS.error,
    padding: 24,
    gap: 12,
  },
  title: {
    color: MOBILE_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  message: {
    color: MOBILE_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  button: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    backgroundColor: MOBILE_COLORS.accent,
  },
  buttonText: {
    color: MOBILE_COLORS.accentInk,
    fontSize: 13,
    fontWeight: '700',
  },
});
