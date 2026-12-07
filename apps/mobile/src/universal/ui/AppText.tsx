import React from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
  Platform,
  TextStyle,
} from 'react-native';

export const UNIVERSAL_ROBOTO_FONTS = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  bold: 'Roboto_700Bold',
} as const;

const NORMALIZE_WEIGHT: Record<string, string> = {
  '100': '400',
  '200': '400',
  '300': '400',
  normal: '400',
  '400': '400',
  '500': '500',
  '600': '500',
  bold: '600',
  '700': '600',
  '800': '700',
  '900': '700',
};

const FONT_BY_WEIGHT: Record<string, string> = {
  '400': UNIVERSAL_ROBOTO_FONTS.regular,
  '500': UNIVERSAL_ROBOTO_FONTS.medium,
  '600': UNIVERSAL_ROBOTO_FONTS.bold,
  '700': UNIVERSAL_ROBOTO_FONTS.bold,
};

const BASE = StyleSheet.create({
  text: {
    includeFontPadding: false,
  },
});

export type AppTextProps = RNTextProps & {
  maxFontSizeMultiplier?: number;
};

export function AppText({ style, maxFontSizeMultiplier = 1.0, ...props }: AppTextProps) {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;

  const resolvedFamily =
    flat?.fontFamily ??
    FONT_BY_WEIGHT[NORMALIZE_WEIGHT[String(flat?.fontWeight ?? '400')] ?? '400'] ??
    UNIVERSAL_ROBOTO_FONTS.regular;

  const { fontWeight: _fw, ...rest } = flat ?? {};

  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      textBreakStrategy={Platform.OS === 'android' ? 'simple' : undefined}
      style={[BASE.text, rest, { fontFamily: resolvedFamily }]}
      {...props}
    />
  );
}

export function TitleText(props: AppTextProps) {
  return <AppText maxFontSizeMultiplier={1.0} {...props} />;
}

export function BodyText(props: AppTextProps) {
  return <AppText maxFontSizeMultiplier={1.2} {...props} />;
}

export default AppText;
