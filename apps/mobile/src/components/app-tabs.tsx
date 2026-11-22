import React, { useEffect, useRef, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ScanFace, Images, GitCompare } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { CustomProgressIcon, CustomHomeIcon } from './custom-icons';
import { Colors } from '@/constants/theme';
import { ScanOptionSheet, ScanOptionSheetRef } from './ScanOptionSheet';
import { CompareSheet, CompareSheetRef } from './CompareSheet';
import { globalScanSheetRef, globalCompareSheetRef } from '@/utils/globalRefs';

function TabItem({ routeName, isFocused, isDark, onPress, label, Icon }: any) {
  const isActionTab = routeName === 'scan' || routeName === 'progress';
  // Action buttons (Scan & Compare) trigger sheets and don't hold permanent navigation focus
  const showActiveState = !isActionTab && isFocused;

  const textColor = showActiveState
    ? (isDark ? '#ffffff' : '#000000') 
    : (isDark ? '#71717a' : '#9ca3af');

  const iconColor = showActiveState
    ? Colors.light.primary
    : (isDark ? '#71717a' : '#9ca3af');

  const pillBgColor = isDark ? '#2d253c' : '#e8e3f1';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={showActiveState ? { selected: true } : {}}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tabItem,
        // Responsive press feedback for action buttons (standard industry pattern)
        isActionTab && { transform: [{ scale: pressed ? 0.92 : 1 }] },
      ]}
    >
      <View style={styles.iconContainer}>
        {showActiveState && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.iconActivePill,
              { backgroundColor: pillBgColor },
            ]}
          />
        )}
        <View>
          {Icon && (
            <Icon 
              size={26} 
              color={iconColor} 
              strokeWidth={showActiveState ? 2.2 : 1.8} 
            />
          )}
        </View>
      </View>
      <Text style={[
        styles.tabLabel,
        { color: textColor, fontWeight: showActiveState ? '700' : '500' }
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function CustomTabBar({ state, descriptors, navigation }: any) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Use global refs so any screen can open sheets directly
  const scanSheetRef = globalScanSheetRef as React.MutableRefObject<ScanOptionSheetRef | null>;
  const compareSheetRef = globalCompareSheetRef as React.MutableRefObject<CompareSheetRef | null>;

  const currentRouteName = state.routes[state.index]?.name;
  if (currentRouteName === 'profile') {
    return null;
  }

  return (
    <>
      <View 
        pointerEvents="box-none"
        style={[
          styles.container, 
          { 
            bottom: Math.max(insets.bottom + 12, 20),
          },
        ]}
      >
        <View style={[
          styles.tabBar,
          isDark ? styles.tabBarDark : styles.tabBarLight
        ]}>
          {state.routes.map((route: any) => {
            const { options } = descriptors[route.key];
            const label =
              options.tabBarLabel !== undefined
                ? options.tabBarLabel
                : options.title !== undefined
                ? options.title
                : route.name;

            if (!['index', 'progress', 'scan', 'photos'].includes(route.name)) return null;

            // Pure navigation focus: Home or Photos
            const isFocused = route.name === currentRouteName;

            const onPress = () => {
              if (route.name === 'progress') {
                compareSheetRef.current?.present();
                return;
              }

              if (route.name === 'scan') {
                scanSheetRef.current?.present();
                return;
              }

              // Normal tab click navigates between actual screens (Home <-> Photos)
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };

          let Icon = null;
          if (route.name === 'index') Icon = CustomHomeIcon;
          else if (route.name === 'progress') Icon = GitCompare;
          else if (route.name === 'scan') Icon = ScanFace;
          else if (route.name === 'photos') Icon = Images;
          else Icon = CustomHomeIcon;

            return (
              <TabItem
                key={route.name}
                routeName={route.name}
                isFocused={isFocused}
                isDark={isDark}
                onPress={onPress}
                label={label as string}
                Icon={Icon}
              />
            );
          })}
        </View>
      </View>
      <ScanOptionSheet
        ref={scanSheetRef}
        isDark={isDark}
      />
      <CompareSheet
        ref={compareSheetRef}
        isDark={isDark}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    width: '100%',
    maxWidth: 520,
    height: 64,
    borderRadius: 36, // Floating Pill shape
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
  tabBarLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#e5e7eb',
  },
  tabBarDark: {
    backgroundColor: 'rgba(24, 24, 27, 0.96)',
    borderColor: '#27272a',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 1,
  },
  iconContainer: {
    width: 54,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActivePill: {
    borderRadius: 16,
  },
  iconActiveLight: {
    backgroundColor: '#e9d5ff',
  },
  iconActiveDark: {
    backgroundColor: 'rgba(192, 132, 252, 0.3)',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});

export default function AppTabs() {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  return (
    <Tabs
      backBehavior="history"
      tabBar={props => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: isDark ? '#121212' : '#F5F5F7',
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan' }} />
      <Tabs.Screen name="progress" options={{ title: 'Compare' }} />
      <Tabs.Screen name="photos" options={{ title: 'Photos' }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}
