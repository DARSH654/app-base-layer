import { useEffect } from 'react';
import { Platform, StatusBar } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';
import { UniversalColors } from '../theme/colors';
import { useIsDark } from '../theme/useTheme';

/**
 * Syncs Android system navigation bar and status bar appearance
 * with the active universal light/dark theme.
 */
export function SystemNavBar() {
  const isDark = useIsDark();

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const bgColor = isDark
      ? UniversalColors.dark.background
      : UniversalColors.light.background;

    NavigationBar.setBackgroundColorAsync(bgColor).catch(() => {});
    NavigationBar.setButtonStyleAsync(isDark ? 'light' : 'dark').catch(() => {});
  }, [isDark]);

  return (
    <StatusBar
      barStyle={isDark ? 'light-content' : 'dark-content'}
      backgroundColor={
        isDark ? UniversalColors.dark.background : UniversalColors.light.background
      }
    />
  );
}
