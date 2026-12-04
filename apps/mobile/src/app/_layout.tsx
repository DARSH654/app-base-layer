import '@/lib/globalNavigationGuard';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useFonts, Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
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
import { NavigationBar } from 'expo-navigation-bar';
import { detectActivePlanFromCustomerInfo } from '@/utils/purchaseCredits';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScanStore, cleanupTempCacheFiles } from '@/store/scanStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { GeneratingOverlay } from '@/components/GeneratingOverlay';
import { BlurTargetView } from 'expo-blur';

import React, { useEffect } from 'react';

import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync().catch(() => {});

function SubscriptionSync() {
  const subscriptionStatus = useSuperwall((s) => s.subscriptionStatus);
  const customerInfo = useSuperwall((s) => s.customerInfo);
  const { user, update } = useUser();
  const setIsPro = useScanStore((s) => s.setIsPro);
  const checkAndRefillWeeklyPool = useScanStore((s) => s.checkAndRefillWeeklyPool);
  const lastSyncedTxIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    // Automatically check for 7-day weekly allowance refill on app startup
    checkAndRefillWeeklyPool();
    void cleanupTempCacheFiles();
  }, [checkAndRefillWeeklyPool]);

  useEffect(() => {
    if (subscriptionStatus.status === 'ACTIVE') {
      const hasPro = subscriptionStatus.entitlements.some((e) => e.id === 'pro');
      const detectedPlan = detectActivePlanFromCustomerInfo(customerInfo);
      // ── ANTI-EXPLOIT 7: Reinstall & Cache Clear Cloud Timestamp Sync ──
      // Reads cloud timestamp if local storage was wiped on reinstall
      const cloudTimestamp = user?.attributes?.last_refill_timestamp
        ? Number(user.attributes.last_refill_timestamp)
        : undefined;

      setIsPro(hasPro, detectedPlan, cloudTimestamp);
      const txId =
        (customerInfo as any)?.subscriptions?.[0]?.originalTransactionIdentifier ||
        (customerInfo as any)?.subscriptions?.[0]?.transactionId ||
        (user as any)?.appUserId ||
        null;
      if (hasPro && txId) {
        useScanStore.getState().setStoreTransactionId(txId);
        if (lastSyncedTxIdRef.current !== txId) {
          const resolvedPlan = detectedPlan || useScanStore.getState().activePlan;
          if (resolvedPlan) {
            lastSyncedTxIdRef.current = txId;
            useScanStore.getState().syncWalletFromCloud(txId, resolvedPlan);
          }
        }
      }
      checkAndRefillWeeklyPool();

      // Ensure cloud attributes stay synced with the current refill timestamp
      const currentTs = useScanStore.getState().lastRefillTimestamp;
      if (currentTs && user?.attributes?.last_refill_timestamp !== currentTs) {
        update({ last_refill_timestamp: currentTs });
      }
    } else if (subscriptionStatus.status === 'INACTIVE') {
      setIsPro(false);
    }
  }, [subscriptionStatus, customerInfo, user, update, setIsPro, checkAndRefillWeeklyPool]);

  return null;
}

function RootStack({ isDark, isCompleted }: { isDark: boolean; isCompleted: boolean }) {
  const insets = useSafeAreaInsets();

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: {
            paddingLeft: insets.left,
            paddingRight: insets.right,
            backgroundColor: isDark ? '#09090b' : '#f8fafc',
          },
        }}
      >
        <Stack.Protected guard={!isCompleted}>
          <Stack.Screen name="onboarding" options={{ animation: 'slide_from_left' }} />
        </Stack.Protected>

        <Stack.Protected guard={isCompleted}>
          <Stack.Screen name="(tabs)" options={{ animation: 'none', contentStyle: { paddingLeft: 0, paddingRight: 0 } }} />
          <Stack.Screen name="profile" />
          <Stack.Screen name="favorites" />
          <Stack.Screen name="search" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="camera" />
          <Stack.Screen name="select-scans" />
          <Stack.Screen name="credits" />
          <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>

        <Stack.Screen name="privacy-policy" />
        <Stack.Screen name="terms-of-service" />
        <Stack.Screen name="refund-cancellation" />
        <Stack.Screen name="data-deletion" />
      </Stack>
      {/* Edge-to-edge: the system nav bar is transparent, so it always shows the
          app content behind it. Disabling contrast (config plugin + theme) removes
          the OS light scrim, and this keeps the nav-bar buttons readable by flipping
          their color with the app theme. `dark`/`light` below refer to the bar
          background the buttons are drawn for (per expo-navigation-bar). */}
      <NavigationBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const checkOnboardingStatus = useOnboardingStore((s) => s.checkOnboardingStatus);
  const blurTargetRef = React.useRef<any>(null);

  // Single app-wide font family: Montserrat. Every weight comes from the package so
  // all Android devices render identical weights (no local files to go missing).
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });

  useEffect(() => {
    checkOnboardingStatus();
  }, [checkOnboardingStatus]);

  const isAuthReady = hasCompletedOnboarding !== null;

  useEffect(() => {
    if (fontsLoaded && isAuthReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, isAuthReady]);

  if (!fontsLoaded || !isAuthReady) {
    return (
      <View style={{ flex: 1, backgroundColor: colorScheme === 'dark' ? '#121212' : '#F5F5F7' }} />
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
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <BottomSheetModalProvider>
            <ThemeProvider value={isDark ? CustomDarkTheme : CustomLightTheme}>
              <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
                <RootStack isDark={isDark} isCompleted={hasCompletedOnboarding} />
              </BlurTargetView>
              <GeneratingOverlay blurTarget={blurTargetRef} />
            </ThemeProvider>
          </BottomSheetModalProvider>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </SuperwallProvider>
  );
}
