import React, { useEffect, useRef, useState } from 'react';
import { View, Image, StyleSheet, Platform, Animated, Easing } from 'react-native';
import { Text } from '@/components/AppText';
import { BlurView } from 'expo-blur';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useScanStore } from '@/store/scanStore';

const LOADING_MESSAGES = [
  'Analyzing your image...',
  'Applying makeup style...',
  'Creating your photo...',
  'Just a second...',
];

export function GeneratingOverlay({ blurTarget }: { blurTarget?: React.RefObject<any> }) {
  const isGenerating = useScanStore((s) => s.isGenerating);
  const isDark = useColorScheme() === 'dark';
  const primaryColor = isDark ? Colors.dark.primary : Colors.light.primary;

  const [loadingStep, setLoadingStep] = useState(0);
  const spinAnim = useRef(new Animated.Value(0)).current;
  const shownAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isGenerating) {
      if (shownAtRef.current !== null) {
        console.log('[GEN_DEBUG][Overlay] Hidden', { totalLoaderMs: Date.now() - shownAtRef.current });
        shownAtRef.current = null;
      }
      setLoadingStep(0);
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
      return;
    }
    shownAtRef.current = Date.now();
    console.log('[GEN_DEBUG][Overlay] Shown', { t: shownAtRef.current });

    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();

    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev < LOADING_MESSAGES.length - 1 ? prev + 1 : prev));
    }, 2200);

    return () => {
      clearInterval(interval);
      loop.stop();
    };
  }, [isGenerating, spinAnim]);

  if (!isGenerating) return null;

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.root} pointerEvents="auto">
      <BlurView
        intensity={Platform.OS === 'ios' ? 85 : 70}
        tint={isDark ? 'dark' : 'light'}
        blurTarget={blurTarget}
        blurMethod={Platform.OS === 'ios' ? undefined : 'dimezisBlurView'}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.tintVeil,
          {
            backgroundColor: isDark
              ? 'rgba(12, 12, 16, 0.35)'
              : 'rgba(255, 255, 255, 0.25)',
          },
        ]}
      />
      <View style={styles.center}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/images/app_logo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={[styles.brandText, { color: isDark ? '#ffffff' : '#09090b' }]}>
            Glamly AI
          </Text>
        </View>

        <Animated.View
          style={[
            styles.spinner,
            {
              borderColor: isDark ? 'rgba(167,139,250,0.25)' : 'rgba(147,122,189,0.28)',
              borderTopColor: primaryColor,
              borderRightColor: primaryColor,
              transform: [{ rotate: spinRotate }],
            },
          ]}
        />

        <Text style={[styles.statusText, { color: isDark ? '#f4f4f5' : '#111827' }]}>
          {LOADING_MESSAGES[loadingStep]}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 99999,
    elevation: 99999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tintVeil: {
    ...StyleSheet.absoluteFill,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 9,
  },
  brandText: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  spinner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 5,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
});
