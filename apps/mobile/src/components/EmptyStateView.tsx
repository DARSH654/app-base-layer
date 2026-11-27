import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { LucideIcon } from 'lucide-react-native';

interface EmptyStateViewProps {
  Icon: LucideIcon;
  title: string;
  compactTopPadding?: boolean;
}

export function EmptyStateView({ Icon, title, compactTopPadding = false }: EmptyStateViewProps) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  return (
    <View style={[styles.container, compactTopPadding && styles.containerCompact]}>
      <View
        style={[
          styles.iconCircle,
          isDark ? styles.iconCircleDark : styles.iconCircleLight,
        ]}
      >
        <Icon
          size={38}
          color={isDark ? '#ffffff' : '#09090b'}
          strokeWidth={2.2}
        />
      </View>
      <Text style={[styles.title, { color: isDark ? '#ffffff' : '#111827' }]}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: '28%',
  },
  containerCompact: {
    minHeight: 380,
    paddingBottom: '18%',
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  iconCircleDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 20,
  },
});
