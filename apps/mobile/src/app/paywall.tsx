import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  Alert,
  Image,
  Animated,
  Easing,
  ImageSourcePropType,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { Colors } from '@/constants/theme';
import { globalCompareSheetRef } from '@/utils/globalRefs';
import { getTrustedNetworkTime } from '@/utils/trustedTime';
import { getMakeupStyleImageUrl } from '@/lib/glamlySupabase';

const MARQUEE_COLUMN_WIDTH = 132;
const MARQUEE_GAP = 10;
const MARQUEE_SPEED_PX_PER_SEC = 38;

type MarqueeTile = {
  src: ImageSourcePropType;
  height: number;
};

type MarqueeColumnData = {
  tiles: MarqueeTile[];
};

const look = (num: string): ImageSourcePropType => ({
  uri: getMakeupStyleImageUrl(`look-${num}.jpg`),
});

// All portrait heights (height > MARQUEE_COLUMN_WIDTH) looping the 11 curated looks
const MARQUEE_BASE_COLUMNS: MarqueeColumnData[] = [
  {
    tiles: [
      { src: look('203'), height: 240 },
      { src: look('132'), height: 170 },
      { src: look('009'), height: 210 },
      { src: look('184'), height: 185 },
    ],
  },
  {
    tiles: [
      { src: look('206'), height: 172 },
      { src: look('150'), height: 252 },
      { src: look('201'), height: 180 },
      { src: look('198'), height: 215 },
    ],
  },
  {
    tiles: [
      { src: look('141'), height: 215 },
      { src: look('097'), height: 182 },
      { src: look('144'), height: 245 },
      { src: look('203'), height: 175 },
    ],
  },
  {
    tiles: [
      { src: look('132'), height: 255 },
      { src: look('009'), height: 168 },
      { src: look('184'), height: 200 },
      { src: look('206'), height: 190 },
    ],
  },
  {
    tiles: [
      { src: look('150'), height: 175 },
      { src: look('201'), height: 220 },
      { src: look('198'), height: 248 },
      { src: look('141'), height: 185 },
    ],
  },
  {
    tiles: [
      { src: look('097'), height: 205 },
      { src: look('144'), height: 250 },
      { src: look('203'), height: 172 },
      { src: look('132'), height: 195 },
    ],
  },
  {
    tiles: [
      { src: look('009'), height: 180 },
      { src: look('184'), height: 192 },
      { src: look('206'), height: 252 },
      { src: look('201'), height: 170 },
    ],
  },
];

const MARQUEE_SINGLE_SET_WIDTH =
  MARQUEE_BASE_COLUMNS.length * (MARQUEE_COLUMN_WIDTH + MARQUEE_GAP);
const MARQUEE_DURATION =
  (MARQUEE_SINGLE_SET_WIDTH / MARQUEE_SPEED_PX_PER_SEC) * 1000;

function PaywallMasonryBackground() {
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    translateX.setValue(0);
    const animation = Animated.loop(
      Animated.timing(translateX, {
        toValue: -MARQUEE_SINGLE_SET_WIDTH,
        duration: MARQUEE_DURATION,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [translateX]);

  const allColumns = [...MARQUEE_BASE_COLUMNS, ...MARQUEE_BASE_COLUMNS];

  return (
    <View pointerEvents="none" style={styles.marqueeContainer}>
      <Animated.View
        style={[
          styles.marqueeTrack,
          {
            transform: [{ translateX }],
          },
        ]}
      >
        {allColumns.map((col, colIdx) => (
          <View key={colIdx} style={styles.marqueeColumn}>
            {col.tiles.map((tile, tileIdx) => (
              <View
                key={tileIdx}
                style={[
                  styles.marqueeCard,
                  {
                    height: tile.height,
                    marginBottom: MARQUEE_GAP,
                  },
                ]}
              >
                <Image
                  source={tile.src}
                  style={styles.marqueeCardImage}
                  resizeMode="cover"
                />
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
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

  const isPro = useScanStore((s) => s.isPro);
  const activePlan = useScanStore((s) => s.activePlan);
  const setIsPro = useScanStore((s) => s.setIsPro);

  // Selected plan: auto-select the other plan if user is already subscribed
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'weekly'>(
    isPro && activePlan === 'yearly' ? 'weekly' : 'yearly'
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const isProcessingRef = useRef(false);

  const handleClose = () => {
    if (!isProcessing) {
      router.back();
    }
  };

  const handleSubscribe = async () => {
    // ── ANTI-EXPLOIT: Thread-level synchronous lock & same-plan guard ──
    if (isPro && activePlan === selectedPlan) {
      router.back();
      return;
    }
    if (isProcessingRef.current || isProcessing) return;
    isProcessingRef.current = true;
    setIsProcessing(true);

    // Capture selected plan before any async boundary (prevents TOCTOU plan-swap)
    const planAtPurchase = selectedPlan;

    try {
      const productId =
        planAtPurchase === 'yearly'
          ? 'glamly_yearly:yearly-plan:sw-auto'
          : 'glamly_weekly:weekly-plan:sw-auto';

      let result: any = null;
      try {
        result = await purchase(productId);
      } catch (innerErr: any) {
        const fallbackId = planAtPurchase === 'yearly' ? 'glamly_yearly' : 'glamly_weekly';
        result = await purchase(fallbackId);
      }

      if (result && ((result as any).type === 'purchased' || (result as any).type === 'restored')) {
        const isFreshPurchase = (result as any).type === 'purchased';
        const trustedNow = await getTrustedNetworkTime();
        setIsPro(true, planAtPurchase, undefined, trustedNow ?? undefined, isFreshPurchase);
        router.back();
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
    <View style={[styles.container, { backgroundColor: isDark ? Colors.dark.background : '#f8fafc' }]}>
      {/* ── Layer 1: Moving Masonry Background ── */}
      <PaywallMasonryBackground />

      {/* ── Top-Right Close 'X' Button (Clean, no background circle) ── */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleClose}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={[styles.closeBtn, { top: insets.top + 8 }]}
      >
        <X size={24} color="#ffffff" strokeWidth={2.5} />
      </TouchableOpacity>

      {/* ── Layer 2: Gradient-merged bottom section (no bottom sheet box) ── */}
      <LinearGradient
        colors={
          isDark
            ? ['transparent', 'rgba(18,18,18,0.7)', 'rgba(18,18,18,0.95)', '#121212']
            : ['transparent', 'rgba(248,250,252,0.7)', 'rgba(248,250,252,0.95)', '#f8fafc']
        }
        locations={[0, 0.14, 0.28, 0.38]}
        style={styles.sheetContainer}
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
            disabled={isProcessing || (isPro && activePlan === 'weekly')}
            onPress={() => setSelectedPlan('weekly')}
            style={[
              styles.planCard,
              {
                elevation: isPro && activePlan === 'weekly' ? 0 : 3,
                shadowOpacity: isPro && activePlan === 'weekly' ? 0 : 0.08,
                backgroundColor:
                  isPro && activePlan === 'weekly'
                    ? isDark
                      ? '#18181b'
                      : '#f4f4f5'
                    : selectedPlan === 'weekly'
                    ? isDark
                      ? '#27272a'
                      : '#ffffff'
                    : isDark
                    ? '#1f1f23'
                    : '#ffffff',
                borderColor:
                  isPro && activePlan === 'weekly'
                    ? isDark
                      ? '#27272a'
                      : '#e5e7eb'
                    : selectedPlan === 'weekly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#27272a'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'weekly' && !(isPro && activePlan === 'weekly') ? 2.5 : 1,
              },
            ]}
          >
            <View style={[styles.planCardInner, isPro && activePlan === 'weekly' && { opacity: 0.45 }]}>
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
                  Billed weekly
                </Text>
              </View>
            </View>
          </Pressable>

          {/* Yearly Plan (Right - Default Selected) */}
          <Pressable
            disabled={isProcessing || (isPro && activePlan === 'yearly')}
            onPress={() => setSelectedPlan('yearly')}
            style={[
              styles.planCard,
              {
                elevation: isPro && activePlan === 'yearly' ? 0 : 3,
                shadowOpacity: isPro && activePlan === 'yearly' ? 0 : 0.08,
                backgroundColor:
                  isPro && activePlan === 'yearly'
                    ? isDark
                      ? '#18181b'
                      : '#f4f4f5'
                    : selectedPlan === 'yearly'
                    ? isDark
                      ? '#27272a'
                      : '#ffffff'
                    : isDark
                    ? '#1f1f23'
                    : '#ffffff',
                borderColor:
                  isPro && activePlan === 'yearly'
                    ? isDark
                      ? '#27272a'
                      : '#e5e7eb'
                    : selectedPlan === 'yearly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#27272a'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'yearly' && !(isPro && activePlan === 'yearly') ? 2.5 : 1,
              },
            ]}
          >
            {/* Floating Top Badge: SAVE 92% */}
            <View
              style={[
                styles.saveBadge,
                {
                  backgroundColor:
                    isPro && activePlan === 'yearly'
                      ? isDark
                        ? '#4c3f6e'
                        : '#cabee0'
                      : PRIMARY_COLOR,
                },
              ]}
            >
              <Text style={styles.saveBadgeText}>SAVE 92%</Text>
            </View>

            <View style={[styles.planCardInner, isPro && activePlan === 'yearly' && { opacity: 0.45 }]}>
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
            {isProcessing
              ? 'Processing...'
              : isPro
              ? selectedPlan === 'yearly'
                ? 'Upgrade to Yearly'
                : 'Switch to Weekly'
              : 'Unlock Glamly Pro'}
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
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  marqueeContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  marqueeTrack: {
    flexDirection: 'row',
    paddingTop: 16,
  },
  marqueeColumn: {
    width: MARQUEE_COLUMN_WIDTH,
    marginRight: MARQUEE_GAP,
  },
  marqueeCard: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#e5e5ea',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  marqueeCardImage: {
    width: '100%',
    height: '100%',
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
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  sheetContent: {
    paddingHorizontal: 22,
    paddingTop: 56,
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
    minHeight: 131,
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
    marginBottom: 1,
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
