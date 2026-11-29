import React, { useEffect, useRef, useCallback } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Text } from '@/components/AppText';
import { Star } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface FavoriteToastProps {
  visible: boolean;
  added: boolean;
  triggerKey: number;
  message?: string;
  hideIcon?: boolean;
  onHide: () => void;
}

export function FavoriteToast({
  visible,
  added,
  triggerKey,
  message,
  hideIcon = false,
  onHide,
}: FavoriteToastProps) {
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;

  const translateX = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onHideRef = useRef(onHide);
  onHideRef.current = onHide;

  const dismiss = useCallback(
    (toValue = SCREEN_WIDTH) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      Animated.timing(translateX, {
        toValue,
        duration: 240,
        useNativeDriver: true,
      }).start(() => {
        onHideRef.current();
      });
    },
    [translateX, SCREEN_WIDTH]
  );

  useEffect(() => {
    if (!visible) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    translateX.setValue(SCREEN_WIDTH);
    Animated.spring(translateX, {
      toValue: 0,
      damping: 22,
      stiffness: 240,
      useNativeDriver: true,
    }).start();
    timerRef.current = setTimeout(() => {
      dismiss(SCREEN_WIDTH);
    }, 3000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, triggerKey]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, gs) => Math.abs(gs.dx) > 6,
      onPanResponderMove: (_e, gs) => {
        translateX.setValue(gs.dx);
      },
      onPanResponderRelease: (_e, gs) => {
        if (Math.abs(gs.dx) > 60 || Math.abs(gs.vx) > 0.4) {
          dismiss(gs.dx >= 0 ? SCREEN_WIDTH : -SCREEN_WIDTH);
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!visible) return null;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.toastContainer,
        {
          top: insets.top + 12,
          backgroundColor: isDark ? '#18181b' : '#ffffff',
          borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
          transform: [{ translateX }],
        },
      ]}
    >
      {!hideIcon && (
        <Star
          size={17}
          color={added ? PRIMARY_COLOR : (isDark ? '#ffffff' : '#09090b')}
          fill={added ? PRIMARY_COLOR : 'transparent'}
          strokeWidth={2.2}
        />
      )}
      <Text style={[styles.toastText, { color: isDark ? '#ffffff' : '#111827' }]}>
        {message ?? (added ? 'Added to favorites' : 'Removed from favorites')}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  toastText: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
});
