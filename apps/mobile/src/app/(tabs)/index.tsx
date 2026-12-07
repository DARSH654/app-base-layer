import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, useUniversalTheme } from '@/universal';

export default function HomeScreen() {
  const theme = useUniversalTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <AppText style={[styles.title, { color: theme.text }]}>Home</AppText>
      <AppText style={[styles.subtitle, { color: theme.textSecondary }]}>
        Base app layer ready.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
  },
});
