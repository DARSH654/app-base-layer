import React, { useEffect, useRef, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, Pressable, StyleSheet, Animated as RNAnimated, useWindowDimensions, PanResponder } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ScanFace, Images, GitCompare } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { CustomProgressIcon, CustomHomeIcon } from './custom-icons';
import { Colors } from '@/constants/theme';
import { ScanOptionSheet, ScanOptionSheetRef } from './ScanOptionSheet';
import { CompareSheet, CompareSheetRef } from './CompareSheet';
import {
  globalScanSheetRef,
  globalCompareSheetRef,
  setTabBarVisibleRef,
  notifyTabBarVisibility,
} from '@/utils/globalRefs';
import { useScanStore } from '@/store/scanStore';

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
        { color: textColor, fontWeight: '800' }
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function CustomTabBar({ state, descriptors, emitter, navigateToTab }: any) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  // Use global refs so any screen can open sheets directly
  const scanSheetRef = globalScanSheetRef as React.MutableRefObject<ScanOptionSheetRef | null>;
  const compareSheetRef = globalCompareSheetRef as React.MutableRefObject<CompareSheetRef | null>;
  const currentRouteName = state.routes[state.index]?.name;

  const isPro = useScanStore((s) => s.isPro);
  const purchasedCredits = useScanStore((s) => s.purchasedCredits);

  // ── YouTube-style auto-hide bottom tab bar on scroll ────────────────────
  const tabBarTranslateY = useSharedValue(0);
  const hideOffset = Math.max(insets.bottom + 12, 20) + 64 + 28;

  useEffect(() => {
    setTabBarVisibleRef.current = (visible: boolean) => {
      tabBarTranslateY.value = withTiming(visible ? 0 : hideOffset, { duration: 220 });
      notifyTabBarVisibility(visible);
    };
    return () => {
      setTabBarVisibleRef.current = null;
    };
  }, [tabBarTranslateY, hideOffset]);

  // Always show tab bar when switching tabs
  useEffect(() => {
    tabBarTranslateY.value = withTiming(0, { duration: 220 });
    notifyTabBarVisibility(true);
  }, [currentRouteName, tabBarTranslateY]);

  const animatedTabBarStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: tabBarTranslateY.value }],
  }));

  const [toastVisible, setToastVisible] = useState(false);
  const toastTranslateX = useRef(new RNAnimated.Value(SCREEN_WIDTH)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissCompareToast = (toValue = SCREEN_WIDTH) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    RNAnimated.timing(toastTranslateX, {
      toValue,
      duration: 240,
      useNativeDriver: true,
    }).start(() => {
      setToastVisible(false);
    });
  };

  const showCompareToast = () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastVisible(true);
    toastTranslateX.setValue(SCREEN_WIDTH);
    RNAnimated.spring(toastTranslateX, {
      toValue: 0,
      damping: 22,
      stiffness: 240,
      useNativeDriver: true,
    }).start();
    toastTimerRef.current = setTimeout(() => {
      dismissCompareToast(SCREEN_WIDTH);
    }, 3000);
  };

  const toastPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, gs) => Math.abs(gs.dx) > 6,
      onPanResponderMove: (_e, gs) => {
        toastTranslateX.setValue(gs.dx);
      },
      onPanResponderRelease: (_e, gs) => {
        if (Math.abs(gs.dx) > 60 || Math.abs(gs.vx) > 0.4) {
          dismissCompareToast(gs.dx >= 0 ? SCREEN_WIDTH : -SCREEN_WIDTH);
        } else {
          RNAnimated.spring(toastTranslateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  return (
    <>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.container,
          {
            bottom: Math.max(insets.bottom + 12, 20),
          },
          animatedTabBarStyle,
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

            if (!['index', 'scan', 'photos'].includes(route.name)) return null;

            // Pure navigation focus: Home or Photos
            const isFocused = route.name === currentRouteName;

            const onPress = () => {
              if (route.name === 'scan') {
                scanSheetRef.current?.present();
                return;
              }

              // Normal tab click navigates between actual screens (Home <-> Photos)
              // expo-router 58 (SDK 58) replaced React Navigation's `navigation` prop with
              // `emitter` + `navigateToTab` in the tabBar render prop. Same behavior as before.
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

          let Icon = null;
          if (route.name === 'index') Icon = CustomHomeIcon;
          else if (route.name === 'scan') Icon = ScanFace;
          else if (route.name === 'photos') Icon = Images;
          else Icon = CustomHomeIcon;

            const tabItem = (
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

            if (route.name === 'scan') {
              return (
                <React.Fragment key={route.key}>
                  {tabItem}
                  <TabItem
                    key="progress"
                    routeName="progress"
                    isFocused={false}
                    isDark={isDark}
                    onPress={() => {
                      if (!isPro && purchasedCredits <= 0) {
                        showCompareToast();
                        return;
                      }
                      compareSheetRef.current?.present();
                    }}
                    label="Compare"
                    Icon={GitCompare}
                  />
                </React.Fragment>
              );
            }

            return tabItem;
          })}
        </View>
      </Animated.View>
      <ScanOptionSheet
        ref={scanSheetRef}
        isDark={isDark}
      />
      <CompareSheet
        ref={compareSheetRef}
        isDark={isDark}
      />
      {toastVisible && (
        <RNAnimated.View
          {...toastPanResponder.panHandlers}
          style={[
            styles.toastContainer,
            {
              top: insets.top + 12,
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
              transform: [{ translateX: toastTranslateX }],
            },
          ]}
        >
          <Text style={[styles.toastText, { color: isDark ? '#ffffff' : '#111827' }]}>
            Upgrade to compare photos
          </Text>
        </RNAnimated.View>
      )}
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
    fontWeight: '800',
  },
  toastContainer: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  toastText: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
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
      <Tabs.Screen name="photos" options={{ title: 'Photos' }} />

    </Tabs>
  );
}
