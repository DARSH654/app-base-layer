import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUniversalTheme } from '../theme/useTheme';
import { AppText } from '../ui/AppText';

export interface UniversalTabItem {
  key: string;
  label: string;
  icon: (focused: boolean, color: string) => React.ReactNode;
}

export interface UniversalBottomTabBarProps {
  items: UniversalTabItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}

/**
 * Universal bottom tab bar with safe-area padding and theme-aware colors.
 */
export function UniversalBottomTabBar({
  items,
  activeKey,
  onSelect,
}: UniversalBottomTabBarProps) {
  const theme = useUniversalTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {items.map((item) => {
        const focused = item.key === activeKey;
        const color = focused ? theme.primary : theme.textSecondary;

        return (
          <Pressable
            key={item.key}
            onPress={() => onSelect(item.key)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
          >
            {item.icon(focused, color)}
            <AppText
              style={[
                styles.label,
                { color, fontWeight: focused ? '600' : '400' },
              ]}
              numberOfLines={1}
            >
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  label: {
    fontSize: 11,
  },
});
