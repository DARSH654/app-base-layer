import { DarkTheme, DefaultTheme } from 'expo-router';

export const UniversalColors = {
  light: {
    text: '#000000',
    background: '#f5f5f7',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    primary: '#937abd',
    border: 'rgba(0,0,0,0.08)',
  },
  dark: {
    text: '#ffffff',
    background: '#121212',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    primary: '#937abd',
    border: 'rgba(255,255,255,0.08)',
  },
} as const;

export type UniversalThemeColor = keyof typeof UniversalColors.light &
  keyof typeof UniversalColors.dark;

export const UniversalLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: UniversalColors.light.background,
    card: UniversalColors.light.background,
    text: UniversalColors.light.text,
    border: UniversalColors.light.border,
  },
};

export const UniversalDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: UniversalColors.dark.background,
    card: UniversalColors.dark.background,
    text: UniversalColors.dark.text,
    border: UniversalColors.dark.border,
  },
};
