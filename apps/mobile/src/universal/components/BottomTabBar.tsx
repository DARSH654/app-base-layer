import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

const BAR_PADDING = 6;
const TAB_GAP = 4;

/**
 * Universal floating pill-shaped black & white bottom tab bar
 * with a spring-animated sliding active pill (matching the Figma prototype).
 */
export function UniversalBottomTabBar({
  items,
  activeKey,
  onSelect,
}: UniversalBottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.key === activeKey)
  );

  const tabWidth =
    barWidth > 0 && items.length > 0
      ? (barWidth - BAR_PADDING * 2 - TAB_GAP * (items.length - 1)) / items.length
      : 0;

  useEffect(() => {
    if (tabWidth <= 0) return;
    const targetX = activeIndex * (tabWidth + TAB_GAP);
    Animated.spring(slideAnim, {
      toValue: targetX,
      stiffness: 320,
      damping: 22,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, tabWidth, slideAnim]);

  const handleLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 12) },
      ]}
      pointerEvents="box-none"
    >
      <View style={styles.pillBar} onLayout={handleLayout}>
        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              {
                width: tabWidth,
                transform: [{ translateX: slideAnim }],
              },
            ]}
          />
        )}

        {items.map((item) => {
          const focused = item.key === activeKey;
          return (
            <Pressable
              key={item.key}
              onPress={() => onSelect(item.key)}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
            >
              <View style={focused ? styles.iconActive : styles.iconInactive}>
                {item.icon(focused, '#000000')}
              </View>
              <AppText
                style={[
                  styles.label,
                  { fontWeight: focused ? '600' : '500' },
                ]}
                numberOfLines={1}
              >
                {item.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    padding: BAR_PADDING,
    gap: TAB_GAP,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  activePill: {
    position: 'absolute',
    left: BAR_PADDING,
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    borderRadius: 999,
    backgroundColor: '#ECECEE',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
    borderRadius: 999,
  },
  iconActive: {
    transform: [{ scale: 1.08 }],
  },
  iconInactive: {
    transform: [{ scale: 1 }],
  },
  label: {
    fontSize: 11,
    color: '#000000',
  },
});
