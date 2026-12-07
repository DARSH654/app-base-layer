import { create } from 'zustand';
import { Appearance, ColorSchemeName } from 'react-native';

export type ThemeOption = 'light' | 'dark' | 'system';

interface UniversalThemeState {
  colorScheme: ColorSchemeName;
  selectedOption: ThemeOption;
  setColorScheme: (scheme: ThemeOption) => void;
}

export const useUniversalThemeStore = create<UniversalThemeState>((set) => ({
  colorScheme: (Appearance.getColorScheme() as ColorSchemeName) ?? 'light',
  selectedOption: 'system',
  setColorScheme: (scheme) => {
    const resolvedScheme = scheme === 'system' ? Appearance.getColorScheme() : scheme;

    set({
      colorScheme: resolvedScheme ?? 'light',
      selectedOption: scheme,
    });

    Appearance.setColorScheme(scheme === 'system' ? 'unspecified' : scheme);
  },
}));

Appearance.addChangeListener(({ colorScheme }) => {
  if (useUniversalThemeStore.getState().selectedOption === 'system') {
    useUniversalThemeStore.setState({ colorScheme: colorScheme ?? 'light' });
  }
});
