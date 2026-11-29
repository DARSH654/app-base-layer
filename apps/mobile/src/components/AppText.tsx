import React from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
  Platform,
  TextStyle,
} from 'react-native';

// ═════════════════════════════════════════════════════════════════════════════
// CENTRALIZED TYPOGRAPHY
//
// How billion-dollar apps do it: ONE Text component used everywhere that
// normalizes font weight to a restrained scale (400 / 500 / 600 / 700 only).
// No 800/900 in UI (those are display-only weights). The component resolves
// each normalized weight to its real Montserrat file so Android never stacks
// synthetic bold on top of a real weight file.
//
// Caller stylesheets are NEVER edited — fontWeight values stay exactly as
// written; this wrapper maps them to the visually-correct weight.
// ═════════════════════════════════════════════════════════════════════════════

// ── Normalization: requested weight → visual weight ─────────────────────────
// Montserrat (geometric sans) runs heavy, so heavy weights are pulled back.
// Max = 700 Bold. Anything above 700 caps to 700; 700→600, 600→500, etc.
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

// ── Visual weight → Montserrat file ─────────────────────────────────────────
const FONT_BY_WEIGHT: Record<string, string> = {
  '400': 'Montserrat_400Regular',
  '500': 'Montserrat_500Medium',
  '600': 'Montserrat_600SemiBold',
  '700': 'Montserrat_700Bold',
};

const BASE = StyleSheet.create({
  text: {
    includeFontPadding: false, // no Android glyph clipping / mis-centering
  },
});

export type TextProps = RNTextProps & {
  maxFontSizeMultiplier?: number;
};

// ── Base Text ───────────────────────────────────────────────────────────────
export function Text({ style, maxFontSizeMultiplier = 1.0, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;

  // Caller-provided fontFamily always wins (explicit brand uses).
  const resolvedFamily =
    flat?.fontFamily ??
    FONT_BY_WEIGHT[NORMALIZE_WEIGHT[String(flat?.fontWeight ?? '400')] ?? '400'] ??
    'Montserrat_400Regular';

  // Strip fontWeight — the Montserrat file already encodes the weight, so
  // Android never stacks synthetic bold on top of it.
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

// ── Semantic variants (optional; styles override) ───────────────────────────
export function TitleText(props: TextProps) {
  return <Text maxFontSizeMultiplier={1.0} {...props} />;
}

export function BodyText(props: TextProps) {
  return <Text maxFontSizeMultiplier={1.2} {...props} />;
}

export default Text;
