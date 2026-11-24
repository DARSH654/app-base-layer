import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  Alert,
  Image,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { Colors } from '@/constants/theme';
import { globalCompareSheetRef } from '@/utils/globalRefs';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ── Default Styles from Home Screen ───────────────────────────────────────────
const HOME_STYLE_PHOTOS = [
  'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1512361436605-a484bdb34b5f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1524502397800-2eeaad7c3fe5?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1491349174775-aaaefdd81942?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1468971050039-be99497410af?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1504257432389-52343af06ae3?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1573461160327-9f4a5ba57a24?auto=format&fit=crop&w=600&q=80',
];

// ── Single Scrolling Column Component ─────────────────────────────────────────
// Wider cards & tighter gaps so cards bleed into screen edges extensively
const CARD_WIDTH = SCREEN_WIDTH * 0.48;
const CARD_HEIGHT = CARD_WIDTH * 1.45;
const CARD_GAP = 12;

function MarqueeColumn({
  images,
  direction = 'up',
  duration = 24000,
}: {
  images: string[];
  direction?: 'up' | 'down';
  duration?: number;
}) {
  const animatedValue = useRef(new Animated.Value(0)).current;

  // Total height of one loop sequence
  const singleLoopHeight = images.length * (CARD_HEIGHT + CARD_GAP);

  useEffect(() => {
    animatedValue.setValue(0);
    const anim = Animated.loop(
      Animated.timing(animatedValue, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    anim.start();

    return () => anim.stop();
  }, [duration, singleLoopHeight]);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange:
      direction === 'up'
        ? [0, -singleLoopHeight]
        : [-singleLoopHeight, 0],
  });

  // Quadruple items to guarantee the column is never empty at extreme tilts
  const quadrupledImages = useMemo(() => [...images, ...images, ...images, ...images], [images]);

  return (
    <View style={styles.columnWrapper}>
      <Animated.View
        style={[
          styles.columnTrack,
          {
            transform: [{ translateY }],
          },
        ]}
      >
        {quadrupledImages.map((uri, index) => (
          <View key={`${uri}-${index}`} style={styles.tiltedCard}>
            <Image
              source={{ uri }}
              style={styles.tiltedCardImage}
              resizeMode="cover"
            />
            {/* Subtle gloss overlay */}
            <View style={styles.cardGlossOverlay} />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

// ── 5-Column Wide Tilted Diagonally Moving Marquee Wall ───────────────────────
// Cards bleed continuously behind the sheet corners so zero purple wedges appear
function SlantedMarqueeWall({
  userPhotos,
}: {
  userPhotos: string[];
}) {
  const allImages = useMemo(() => {
    return [
      ...userPhotos,
      ...HOME_STYLE_PHOTOS,
      ...HOME_STYLE_PHOTOS,
      ...HOME_STYLE_PHOTOS,
      ...HOME_STYLE_PHOTOS,
    ];
  }, [userPhotos]);

  const col1 = useMemo(() => allImages.filter((_, i) => i % 6 === 0), [allImages]);
  const col2 = useMemo(() => allImages.filter((_, i) => i % 6 === 1), [allImages]);
  const col3 = useMemo(() => allImages.filter((_, i) => i % 6 === 2), [allImages]);
  const col4 = useMemo(() => allImages.filter((_, i) => i % 6 === 3), [allImages]);
  const col5 = useMemo(() => allImages.filter((_, i) => i % 6 === 4), [allImages]);
  const col6 = useMemo(() => allImages.filter((_, i) => i % 6 === 5), [allImages]);

  return (
    <View style={styles.slantedWallContainer} pointerEvents="none">
      <View style={styles.tiltedRotatedWrapper}>
        <MarqueeColumn images={col1} direction="up" duration={22000} />
        <MarqueeColumn images={col2} direction="down" duration={26000} />
        <MarqueeColumn images={col3} direction="up" duration={20000} />
        <MarqueeColumn images={col4} direction="down" duration={25000} />
        <MarqueeColumn images={col5} direction="up" duration={21000} />
        <MarqueeColumn images={col6} direction="down" duration={24000} />
      </View>
    </View>
  );
}

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const router = useRouter();
  const { purchase } = useSuperwall();

  // Selected plan: 'yearly' (default recommended) or 'weekly'
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'weekly'>('yearly');
  const [isProcessing, setIsProcessing] = useState(false);
  const isProcessingRef = useRef(false);

  const setIsPro = useScanStore((s) => s.setIsPro);

  // User photos from scanStore
  const savedPhotos = useScanStore((s) => s.savedPhotos);
  const selectedPhotoForHome = useScanStore((s) => s.selectedPhotoForHome);
  const imageUri = useScanStore((s) => s.imageUri);
  const generatedPhotoUri = useScanStore((s) => s.generatedPhotoUri);

  const userPhotos = useMemo(() => {
    const list: string[] = [];
    if (selectedPhotoForHome) list.push(selectedPhotoForHome);
    if (generatedPhotoUri && !list.includes(generatedPhotoUri)) list.push(generatedPhotoUri);
    if (imageUri && !list.includes(imageUri)) list.push(imageUri);
    savedPhotos.forEach((p) => {
      if (p.uri && !list.includes(p.uri)) {
        list.push(p.uri);
      }
    });
    return list;
  }, [selectedPhotoForHome, generatedPhotoUri, imageUri, savedPhotos]);

  const handleClose = () => {
    if (!isProcessing) {
      router.back();
    }
  };

  const handleSubscribe = async () => {
    // ── ANTI-EXPLOIT: Thread-level synchronous lock ──
    if (isProcessingRef.current || isProcessing) return;
    isProcessingRef.current = true;
    setIsProcessing(true);

    try {
      const productId =
        selectedPlan === 'yearly'
          ? 'glamly_yearly:yearly-plan:sw-auto'
          : 'glamly_weekly:weekly-plan:sw-auto';

      let result: any = null;
      try {
        result = await purchase(productId);
      } catch (innerErr: any) {
        const fallbackId = selectedPlan === 'yearly' ? 'glamly_yearly' : 'glamly_weekly';
        result = await purchase(fallbackId);
      }

      if (result && ((result as any).type === 'purchased' || (result as any).type === 'restored')) {
        setIsPro(true, selectedPlan);
        router.back();
        setTimeout(() => {
          globalCompareSheetRef.current?.present();
        }, 300);
        return;
      } else if (result && result.type === 'failed') {
        Alert.alert('Payment', result.error || 'Payment could not be completed.');
      }
    } catch (e: any) {
      Alert.alert('Payment', e.message || 'Payment could not be completed.');
    } finally {
      isProcessingRef.current = false;
      setIsProcessing(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: PRIMARY_COLOR }]}>
      {/* ── Layer 1: Full screen marquee wall — independent, fills entire screen ── */}
      <View style={{ position: 'absolute', top: 0, left: 0, width: SCREEN_WIDTH, height: SCREEN_HEIGHT, backgroundColor: PRIMARY_COLOR }}>
        <SlantedMarqueeWall userPhotos={userPhotos} />
      </View>

      {/* ── Top-Right Close 'X' Button (Clean, no background circle) ── */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleClose}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={[styles.closeBtn, { top: insets.top + 8 }]}
      >
        <X size={24} color="#ffffff" strokeWidth={2.5} />
      </TouchableOpacity>

      {/* ── Layer 2: Sheet — absolutely positioned sibling of Layer 1, NOT a child ── */}
      <View
        style={[
          styles.sheetContainer,
          {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: isDark ? '#121212' : '#f8fafc',
          },
        ]}
      >
        <View style={[styles.sheetContent, { paddingBottom: insets.bottom + 8 }]}>
        {/* ── Main Title ── */}
        <Text
          style={[
            styles.mainTitle,
            { color: isDark ? '#ffffff' : '#111827' },
          ]}
        >
          Unlock Full Access
        </Text>

        {/* ── Header: 3 Overlapping Avatars + Social Proof Title ── */}
        <View style={styles.socialHeaderRow}>
          <View style={styles.avatarStack}>
            <Image
              source={require('@/assets/images/avatar1.webp')}
              style={[
                styles.avatarCircle,
                styles.avatarFirst,
                { borderColor: isDark ? '#121212' : '#f8fafc' },
              ]}
            />
            <Image
              source={require('@/assets/images/avatar2.webp')}
              style={[
                styles.avatarCircle,
                styles.avatarSecond,
                { borderColor: isDark ? '#121212' : '#f8fafc' },
              ]}
            />
            <Image
              source={require('@/assets/images/avatar3.webp')}
              style={[
                styles.avatarCircle,
                styles.avatarThird,
                { borderColor: isDark ? '#121212' : '#f8fafc' },
              ]}
            />
          </View>
          <Text
            style={[
              styles.socialHeaderText,
              { color: isDark ? '#ffffff' : '#111827' },
            ]}
          >
            Loved by 40,000+ beauty lovers
          </Text>
        </View>

        {/* ── Side-by-Side Plans Row ── */}
        <View style={styles.plansRow}>
          {/* Weekly Plan (Left) */}
          <Pressable
            onPress={() => setSelectedPlan('weekly')}
            style={[
              styles.planCard,
              {
                backgroundColor:
                  selectedPlan === 'weekly'
                    ? isDark
                      ? '#27272a'
                      : '#ffffff'
                    : isDark
                    ? '#1f1f23'
                    : '#ffffff',
                borderColor:
                  selectedPlan === 'weekly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#27272a'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'weekly' ? 2.5 : 1,
              },
            ]}
          >
            <View style={styles.planCardInner}>
              <View style={styles.planHeader}>
                <Text
                  style={[
                    styles.planTitle,
                    { color: isDark ? '#ffffff' : '#111827' },
                  ]}
                >
                  Weekly
                </Text>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPlan === 'weekly' && { borderColor: PRIMARY_COLOR },
                  ]}
                >
                  {selectedPlan === 'weekly' && (
                    <View style={[styles.radioDot, { backgroundColor: PRIMARY_COLOR }]} />
                  )}
                </View>
              </View>

              <View style={styles.planBody}>
                <View style={styles.priceRow}>
                  <Text
                    style={[
                      styles.bigPrice,
                      { color: isDark ? '#ffffff' : '#111827' },
                    ]}
                  >
                    $6.99
                  </Text>
                  <Text
                    style={[
                      styles.periodText,
                      {
                        color:
                          selectedPlan === 'weekly'
                            ? isDark
                              ? '#ffffff'
                              : '#111827'
                            : isDark
                            ? '#71717a'
                            : '#9ca3af',
                      },
                    ]}
                  >
                    /week
                  </Text>
                </View>

                <Text
                  style={[
                    styles.subRateText,
                    { color: isDark ? '#71717a' : '#9ca3af' },
                  ]}
                >
                  Standard rate
                </Text>
              </View>
            </View>
          </Pressable>

          {/* Yearly Plan (Right - Default Selected) */}
          <Pressable
            onPress={() => setSelectedPlan('yearly')}
            style={[
              styles.planCard,
              {
                backgroundColor:
                  selectedPlan === 'yearly'
                    ? isDark
                      ? '#27272a'
                      : '#ffffff'
                    : isDark
                    ? '#1f1f23'
                    : '#ffffff',
                borderColor:
                  selectedPlan === 'yearly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#27272a'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'yearly' ? 2.5 : 1,
              },
            ]}
          >
            {/* Floating Top Badge: SAVE 92% */}
            <View
              style={[
                styles.saveBadge,
                { backgroundColor: PRIMARY_COLOR },
              ]}
            >
              <Text style={styles.saveBadgeText}>SAVE 92%</Text>
            </View>

            <View style={styles.planCardInner}>
              <View style={styles.planHeader}>
                <Text
                  style={[
                    styles.planTitle,
                    { color: isDark ? '#ffffff' : '#111827' },
                  ]}
                >
                  Yearly
                </Text>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPlan === 'yearly' && { borderColor: PRIMARY_COLOR },
                  ]}
                >
                  {selectedPlan === 'yearly' && (
                    <View style={[styles.radioDot, { backgroundColor: PRIMARY_COLOR }]} />
                  )}
                </View>
              </View>

              <View style={styles.planBody}>
                <View style={styles.priceRow}>
                  <Text
                    style={[
                      styles.bigPrice,
                      { color: isDark ? '#ffffff' : '#111827' },
                    ]}
                  >
                    $0.57
                  </Text>
                  <Text
                    style={[
                      styles.periodText,
                      {
                        color:
                          selectedPlan === 'yearly'
                            ? isDark
                              ? '#ffffff'
                              : '#111827'
                            : isDark
                            ? '#71717a'
                            : '#9ca3af',
                      },
                    ]}
                  >
                    {' '}/week
                  </Text>
                </View>

                <View style={styles.strikethroughPriceRow}>
                  <Text
                    style={[
                      styles.strikethroughPrice,
                      { color: isDark ? '#71717a' : '#9ca3af' },
                    ]}
                  >
                    $363
                  </Text>
                  <Text
                    style={[
                      styles.yearlySubPrice,
                      {
                        color:
                          selectedPlan === 'yearly'
                            ? isDark
                              ? '#ffffff'
                              : '#111827'
                            : isDark
                            ? '#71717a'
                            : '#9ca3af',
                      },
                    ]}
                  >
                    $29.99
                  </Text>
                  <Text
                    style={[
                      styles.periodTextSmall,
                      {
                        color:
                          selectedPlan === 'yearly'
                            ? isDark
                              ? '#ffffff'
                              : '#111827'
                            : isDark
                            ? '#71717a'
                            : '#9ca3af',
                      },
                    ]}
                  >
                    /year
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>
        </View>

        {/* ── Main Action Button ── */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={handleSubscribe}
          disabled={isProcessing}
          style={[
            styles.ctaButton,
            { backgroundColor: PRIMARY_COLOR, opacity: isProcessing ? 0.75 : 1 },
          ]}
        >
          <Text style={styles.ctaButtonText}>
            {isProcessing ? 'Processing...' : 'Unlock Glamly Pro'}
          </Text>
        </TouchableOpacity>

        {/* ── Cancel Notice (Exact Casing: Only N is Capital) ── */}
        <Text
          style={[
            styles.cancelNoticeText,
            { color: isDark ? '#a1a1aa' : '#6b7280' },
          ]}
        >
          No commitment, cancel anytime.
        </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  slantedWallContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiltedRotatedWrapper: {
    flexDirection: 'row',
    gap: CARD_GAP,
    width: SCREEN_WIDTH * 3.4,
    height: SCREEN_HEIGHT * 4.2,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-24deg' }],
  },
  columnWrapper: {
    width: CARD_WIDTH,
    height: '100%',
  },
  columnTrack: {
    gap: CARD_GAP,
  },
  tiltedCard: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  tiltedCardImage: {
    width: '100%',
    height: '100%',
  },
  cardGlossOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  closeBtn: {
    position: 'absolute',
    right: 18,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
  sheetContainer: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 12,
  },
  sheetContent: {
    paddingHorizontal: 22,
    paddingTop: 24,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 8,
    textAlign: 'center',
  },
  socialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  avatarStack: {
    width: 64,
    height: 32,
    position: 'relative',
  },
  avatarCircle: {
    position: 'absolute',
    top: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: '#d1d5db',
  },
  avatarFirst: {
    left: 0,
    zIndex: 3,
  },
  avatarSecond: {
    left: 16,
    zIndex: 2,
  },
  avatarThird: {
    left: 32,
    zIndex: 1,
  },
  socialHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    flex: 1,
    lineHeight: 19,
  },
  plansRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 10,
  },
  planCard: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    position: 'relative',
    minHeight: 134,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  saveBadge: {
    position: 'absolute',
    top: -13,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    zIndex: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  saveBadgeText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  planCardInner: {
    width: '100%',
    flex: 1,
    justifyContent: 'space-between',
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  planBody: {
    justifyContent: 'flex-end',
  },
  planTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#9ca3af',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignSelf: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bigPrice: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  periodText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  periodTextSmall: {
    fontSize: 13,
    fontWeight: '700',
  },
  subRateText: {
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
  },
  strikethroughPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 4,
  },
  strikethroughPrice: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  yearlySubPrice: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  ctaButton: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 8,
  },
  ctaButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cancelNoticeText: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
});
