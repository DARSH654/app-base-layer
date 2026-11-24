import '@/lib/globalNavigationGuard';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useFonts, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold } from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';

const CustomLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#F5F5F7',
    card: '#F5F5F7',
    text: '#000000',
    border: 'rgba(0,0,0,0.08)',
  },
};

const CustomDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#121212',
    card: '#121212',
    text: '#ffffff',
    border: 'rgba(255,255,255,0.08)',
  },
};

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SuperwallProvider, useSuperwall, useUser } from 'expo-superwall';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScanStore } from '@/store/scanStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, useSegments } from 'expo-router';

import React, { useEffect, useState } from 'react';

import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Screens allowed to be viewed freely even when user has not completed onboarding
const PUBLIC_ONBOARDING_ALLOWED_ROUTES = new Set([
  'onboarding',
  'privacy-policy',
  'terms-of-service',
  'refund-cancellation',
  'data-deletion',
]);

function OnboardingAuthGate({
  onReady,
}: {
  onReady: () => void;
}) {
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem('has_completed_onboarding')
      .then((val) => {
        if (!isMounted) return;
        const currentRoute = segments[0] || '';
        const inOnboarding = currentRoute === 'onboarding';
        const isAllowedPublic = PUBLIC_ONBOARDING_ALLOWED_ROUTES.has(currentRoute);

        if (val !== 'true') {
          // If user has NOT completed onboarding and tries to access non-whitelisted pages (like (tabs)), redirect to onboarding
          if (!isAllowedPublic && !inOnboarding) {
            router.replace('/onboarding/page-1');
          }
        } else if (val === 'true' && inOnboarding) {
          // If user HAS completed onboarding and is sitting on onboarding, send them to home
          router.replace('/(tabs)');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) {
          onReady();
        }
      });

    return () => {
      isMounted = false;
    };
  }, [segments, onReady]);

  return null;
}

function SubscriptionSync() {
  const subscriptionStatus = useSuperwall((s) => s.subscriptionStatus);
  const { user, update } = useUser();
  const setIsPro = useScanStore((s) => s.setIsPro);
  const checkAndRefillWeeklyPool = useScanStore((s) => s.checkAndRefillWeeklyPool);

  useEffect(() => {
    // Automatically check for 7-day weekly allowance refill on app startup
    checkAndRefillWeeklyPool();
  }, [checkAndRefillWeeklyPool]);

  useEffect(() => {
    if (subscriptionStatus.status === 'ACTIVE') {
      const hasPro = subscriptionStatus.entitlements.some((e) => e.id === 'pro');
      // ── ANTI-EXPLOIT 7: Reinstall & Cache Clear Cloud Timestamp Sync ──
      // Reads cloud timestamp if local storage was wiped on reinstall
      const cloudTimestamp = user?.attributes?.last_refill_timestamp
        ? Number(user.attributes.last_refill_timestamp)
        : undefined;

      setIsPro(hasPro, undefined, cloudTimestamp);
      checkAndRefillWeeklyPool();

      // Ensure cloud attributes stay synced with the current refill timestamp
      const currentTs = useScanStore.getState().lastRefillTimestamp;
      if (currentTs && user?.attributes?.last_refill_timestamp !== currentTs) {
        update({ last_refill_timestamp: currentTs });
      }
    } else if (subscriptionStatus.status === 'INACTIVE') {
      setIsPro(false);
    }
  }, [subscriptionStatus, user, update, setIsPro, checkAndRefillWeeklyPool]);

  return null;
}

function RootStack({ isDark }: { isDark: boolean }) {
  const insets = useSafeAreaInsets();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        navigationBarColor: isDark ? '#000000' : '#F5F5F7',
        contentStyle: {
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: isDark ? '#121212' : '#F5F5F7',
        },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ contentStyle: { paddingLeft: 0, paddingRight: 0 } }} />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="privacy-policy" />
      <Stack.Screen name="terms-of-service" />
      <Stack.Screen name="refund-cancellation" />
      <Stack.Screen name="data-deletion" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="camera" />
      <Stack.Screen name="select-scans" />
      <Stack.Screen name="credits" />
      <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [authChecked, setAuthChecked] = useState(false);

  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
    Outfit_900Black: require('../../assets/fonts/Outfit_900Black.ttf'),
    Montserrat_600SemiBold: require('../../assets/fonts/Montserrat_600SemiBold.ttf'),
    Montserrat_700Bold: require('../../assets/fonts/Montserrat_700Bold.ttf'),
    Montserrat_800ExtraBold: require('../../assets/fonts/Montserrat_800ExtraBold.ttf'),
  });

  const onGateReady = React.useCallback(() => {
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (fontsLoaded && authChecked) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, authChecked]);

  if (!fontsLoaded || !authChecked) {
    return (
      <View style={{ flex: 1, backgroundColor: colorScheme === 'dark' ? '#121212' : '#F5F5F7' }}>
        <OnboardingAuthGate onReady={onGateReady} />
      </View>
    );
  }

  const isDark = colorScheme === 'dark';

  return (
    <SuperwallProvider
      apiKeys={{
        android: process.env.EXPO_PUBLIC_SUPERWALL_API_KEY || 'pk_F0SMlJOPcPVvqPpImL_md',
      }}
    >
      <SubscriptionSync />
      <OnboardingAuthGate onReady={onGateReady} />
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <BottomSheetModalProvider>
            <ThemeProvider value={isDark ? CustomDarkTheme : CustomLightTheme}>
              <RootStack isDark={isDark} />
            </ThemeProvider>
          </BottomSheetModalProvider>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </SuperwallProvider>
  );
}
