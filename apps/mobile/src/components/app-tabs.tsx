import React, { useEffect, useRef, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ScanFace, Images, GitCompare, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { CustomProgressIcon, CustomHomeIcon } from './custom-icons';
import { Colors } from '@/constants/theme';
import { ScanOptionSheet, ScanOptionSheetRef } from './ScanOptionSheet';
import { CompareSheet, CompareSheetRef } from './CompareSheet';
import { globalScanSheetRef, globalCompareSheetRef } from '@/utils/globalRefs';

function TabItem({ routeName, isFocused, isDark, onPress, label, Icon }: any) {
  const textColor = isFocused
    ? (isDark ? '#ffffff' : '#000000') 
    : (isDark ? '#71717a' : '#9ca3af');

  const iconColor = isFocused
    ? Colors.light.primary
    : (isDark ? '#71717a' : '#9ca3af');

  const pillBgColor = isDark ? '#2d253c' : '#e8e3f1';

  const progress = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(isFocused ? 1 : 0, { duration: 160 });
  }, [isFocused]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.6 + progress.value * 0.4 }],
    opacity: progress.value,
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      onPress={onPress}
      style={styles.tabItem}
    >
      <View style={styles.iconContainer}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.iconActivePill,
            { backgroundColor: pillBgColor },
            animatedStyle,
          ]}
        />
        <View>
          {Icon && (
            <Icon 
              size={26} 
              color={iconColor} 
              strokeWidth={isFocused ? 2.2 : 1.8} 
            />
          )}
        </View>
      </View>
      <Text style={[
        styles.tabLabel,
        { color: textColor, fontWeight: isFocused ? '700' : '500' }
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

  // Active overlay tab override when Scan or Compare sheet is open
  const [activeSheetTab, setActiveSheetTab] = useState<'scan' | 'progress' | null>(null);

  const currentRouteName = state.routes[state.index]?.name;
  if (currentRouteName === 'profile') {
    return null;
  }

  // If a sheet is currently open, highlight that sheet's tab; otherwise follow actual route
  const displayedActiveTab = activeSheetTab || currentRouteName;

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

            if (!['index', 'progress', 'scan', 'photos', 'profile'].includes(route.name)) return null;

            // Highlights the active sheet tab when a sheet is open, otherwise the active page route
            const isFocused = route.name === displayedActiveTab;

            const onPress = () => {
              if (route.name === 'progress') {
                setActiveSheetTab('progress');
                compareSheetRef.current?.present();
                return;
              }

              if (route.name === 'scan') {
                setActiveSheetTab('scan');
                scanSheetRef.current?.present();
                return;
              }

              // Normal tab click closes any open sheet highlight and changes route
              setActiveSheetTab(null);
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
          else if (route.name === 'profile') Icon = User;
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
        onOpen={() => setActiveSheetTab('scan')}
        onClose={() => setActiveSheetTab(null)}
      />
      <CompareSheet
        ref={compareSheetRef}
        isDark={isDark}
        onOpen={() => setActiveSheetTab('progress')}
        onClose={() => setActiveSheetTab(null)}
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
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
