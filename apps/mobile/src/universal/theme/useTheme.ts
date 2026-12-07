import { UniversalColors } from './colors';
import { useUniversalThemeStore } from './themeStore';

export function useUniversalColorScheme() {
  return useUniversalThemeStore((state) => state.colorScheme);
}

export function useIsDark() {
  return useUniversalColorScheme() === 'dark';
}

export function useUniversalTheme() {
  const isDark = useIsDark();
  return UniversalColors[isDark ? 'dark' : 'light'];
}
