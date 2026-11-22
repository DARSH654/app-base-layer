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
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

import React from 'react';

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
      <Stack.Screen name="camera" />
      <Stack.Screen name="select-scans" />
      <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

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

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colorScheme === 'dark' ? '#121212' : '#F5F5F7' }} />;
  }

  const isDark = colorScheme === 'dark';

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <BottomSheetModalProvider>
          <ThemeProvider value={isDark ? CustomDarkTheme : CustomLightTheme}>
            <RootStack isDark={isDark} />
          </ThemeProvider>
        </BottomSheetModalProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
