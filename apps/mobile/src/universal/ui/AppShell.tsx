import React, { useEffect } from 'react';
import { ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_700Bold,
} from '@expo-google-fonts/roboto';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { UniversalDarkTheme, UniversalLightTheme } from '../theme/colors';
import { useIsDark } from '../theme/useTheme';
import { SystemNavBar } from './SystemNavBar';

// CONTEXT: Keep the native splash screen visible until Roboto fonts finish loading
// so text never flickers on app startup.
SplashScreen.preventAutoHideAsync().catch(() => {});

export interface UniversalAppShellProps {
  children: React.ReactNode;
}

/**
 * CONTEXT: Universal App Startup & Font Loader.
 * Wrap your root `_layout.tsx` content with <UniversalAppShell>...</UniversalAppShell>
 * to automatically get:
 * 1. Roboto font loading + splash screen hold
 * 2. Light / Dark theme provider + Android SystemNavBar sync
 * 3. GestureHandler, SafeAreaProvider, and BottomSheetModalProvider
 */
export function UniversalAppShell({ children }: UniversalAppShellProps) {
  const isDark = useIsDark();

  const [fontsLoaded, fontError] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <BottomSheetModalProvider>
          <ThemeProvider
            value={isDark ? UniversalDarkTheme : UniversalLightTheme}
          >
            <SystemNavBar />
            {children}
          </ThemeProvider>
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
