import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TouchableOpacity,
  Dimensions,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Download,
  Ban,
  Crown,
  Check,
} from 'lucide-react-native';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { globalCompareSheetRef } from '@/utils/globalRefs';

export default function PreRollPaywallScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { purchase } = useSuperwall();

  // Selected plan: 'yearly' (default recommended) or 'weekly'
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'weekly'>('yearly');
  const [isProcessing, setIsProcessing] = useState(false);

  const setIsPro = useScanStore((s) => s.setIsPro);

  // ── Living ambient pulse animation ──
  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.7);
  const glowTranslateY = useSharedValue(0);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.95, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.9, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.55, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    glowTranslateY.value = withRepeat(
      withSequence(
        withTiming(15, { duration: 4000, easing: Easing.inOut(Easing.quad) }),
        withTiming(-15, { duration: 4000, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );
  }, []);

  const animatedGlowStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: pulseScale.value },
      { translateY: glowTranslateY.value },
    ],
    opacity: pulseOpacity.value,
  }));

  const handleClose = () => {
    router.back();
  };

  const handleSubscribe = async () => {
    setIsProcessing(true);
    try {
      const productId =
        selectedPlan === 'yearly'
          ? 'glamly_yearly:yearly-plan:sw-auto'
          : 'glamly_weekly:weekly-plan:sw-auto';
      const result = await purchase(productId);

      if (result && (result.type === 'purchased' || result.type === 'restored')) {
        setIsPro(true);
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
      setIsProcessing(false);
    }
  };

  const features = [
    {
      title: 'Unlock all premium makeup styles',
      desc: 'All trending European and US glam styles',
    },
    {
      title: 'Ultra HD export up to 4K',
      desc: 'Crystal-clear resolution with natural skin texture',
    },
    {
      title: 'Zero watermarks & instant download',
      desc: 'Studio-grade portraits ready to share anywhere',
    },
    {
      title: 'Generous generation credits',
      desc: 'Regularly replenished credits to refine your looks',
    },
  ];

  return (
    <View style={[styles.container, isDark ? styles.bgDark : styles.bgLight]}>
      {/* ── Living Primary Gradient Halo (Top blend) ── */}
      <View style={styles.topBackdrop} pointerEvents="none">
        {/* Animated pulsating primary glow orb */}
        <Animated.View style={[styles.glowOrbContainer, animatedGlowStyle]}>
          <LinearGradient
            colors={[
              '#937abd',
              'rgba(147, 122, 189, 0.45)',
              'rgba(214, 203, 232, 0.1)',
              'transparent',
            ]}
            locations={[0, 0.4, 0.75, 1]}
            style={styles.glowOrb}
          />
        </Animated.View>

        {/* Smooth top-to-bottom blend into background */}
        <LinearGradient
          colors={[
            isDark ? 'rgba(147, 122, 189, 0.35)' : 'rgba(147, 122, 189, 0.28)',
            isDark ? 'rgba(18, 18, 18, 0.85)' : 'rgba(255, 255, 255, 0.85)',
            isDark ? '#121212' : '#ffffff',
          ]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      </View>

      {/* Main Single Static View (Scrolls safely only if screen height is constrained) */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 28,
            paddingBottom: Math.max(insets.bottom + 10, 16),
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Crown Badge */}
        <View style={styles.crownBadgeRow}>
          <View style={styles.crownBadge}>
            <Crown size={13} color="#ffffff" strokeWidth={2.5} />
            <Text style={styles.crownBadgeText}>GLAMLY PRO ACCESS</Text>
          </View>
        </View>

        {/* Hero Title & Subtitle */}
        <Text style={[styles.heroTitle, { color: isDark ? '#ffffff' : '#111827' }]}>
          Unlock All Makeup Styles
        </Text>
        <Text style={[styles.heroSubtitle, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
          Upgrade to unlock all makeup styles, high resolution generation with no watermarks and comparison.
        </Text>

        {/* Feature List (Compact 1-Page Layout, no separator lines) */}
        <View
          style={[
            styles.featuresCard,
            {
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e5e7eb',
            },
          ]}
        >
          {features.map((item, idx) => (
            <View key={idx} style={styles.featureRow}>
              {/* Check circle centrally aligned to title + subtitle */}
              <View style={styles.featureIconBox}>
                <Check size={14} color="#ffffff" strokeWidth={3} />
              </View>
              {/* Text container with title and subtitle tightly grouped */}
              <View style={styles.featureTextContainer}>
                <Text style={[styles.featureTitle, { color: isDark ? '#ffffff' : '#111827' }]}>
                  {item.title}
                </Text>
                <Text style={[styles.featureDesc, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
                  {item.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Plans Selection ── */}
        <View style={styles.plansContainer}>
          {/* 1 Week Plan */}
          <Pressable
            onPress={() => setSelectedPlan('weekly')}
            style={[
              styles.planCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPlan === 'weekly' ? '#937abd' : isDark ? '#27272a' : '#e5e7eb',
                borderWidth: selectedPlan === 'weekly' ? 2.5 : 1.5,
              },
            ]}
          >
            <View style={styles.planCardTopRow}>
              <View style={styles.planRadioRow}>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPlan === 'weekly' && styles.radioCircleActive,
                  ]}
                >
                  {selectedPlan === 'weekly' && <View style={styles.radioDot} />}
                </View>
                <View style={styles.planInfoColumn}>
                  <Text style={[styles.planName, { color: isDark ? '#ffffff' : '#111827' }]}>
                    1 Week
                  </Text>
                  <Text
                    style={[styles.planBilledNotice, { color: isDark ? '#9ca3af' : '#6b7280' }]}
                    numberOfLines={1}
                  >
                    Billed weekly
                  </Text>
                </View>
              </View>

              <View style={styles.priceContainerRight}>
                <View style={styles.perWeekRow}>
                  <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                    $6.99
                  </Text>
                  <Text style={[styles.perWeekLabel, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
                    / wk
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>

          {/* 12 Months Plan (With inline POPULAR badge next to 12 Months) */}
          <Pressable
            onPress={() => setSelectedPlan('yearly')}
            style={[
              styles.planCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPlan === 'yearly' ? '#937abd' : isDark ? '#27272a' : '#e5e7eb',
                borderWidth: selectedPlan === 'yearly' ? 2.5 : 1.5,
              },
            ]}
          >
            <View style={styles.planCardTopRow}>
              <View style={styles.planRadioRow}>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPlan === 'yearly' && styles.radioCircleActive,
                  ]}
                >
                  {selectedPlan === 'yearly' && <View style={styles.radioDot} />}
                </View>
                <View style={styles.planInfoColumn}>
                  <View style={styles.planTitleBadgeRow}>
                    <Text style={[styles.planName, { color: isDark ? '#ffffff' : '#111827' }]}>
                      12 Months
                    </Text>
                    <View style={styles.inlineBadge}>
                      <Text style={styles.inlineBadgeText}>POPULAR!</Text>
                    </View>
                  </View>
                  <View style={styles.strikePriceRow}>
                    <Text style={[styles.strikeThroughPrice, { color: isDark ? '#71717a' : '#9ca3af' }]}>
                      $363.48
                    </Text>
                    <Text style={[styles.originalPriceText, { color: isDark ? '#e4e4e7' : '#18181b' }]}>
                      $29.99 / yr
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.priceContainerRight}>
                <View style={styles.perWeekRow}>
                  <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                    $0.57
                  </Text>
                  <Text style={[styles.perWeekLabel, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
                    / wk
                  </Text>
                </View>
              </View>
            </View>
          </Pressable>
        </View>

        {/* CTA Button placed above the cancel notice */}
        <View style={styles.inlineCtaWrapper}>
          <Pressable
            onPress={handleSubscribe}
            disabled={isProcessing}
            style={({ pressed }) => [
              styles.ctaButton,
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
          >
            <Sparkles size={17} color="#ffffff" strokeWidth={2.5} />
            <Text style={styles.ctaButtonText}>
              {isProcessing ? 'Unlocking Styles...' : 'Try Our Styles Now'}
            </Text>
          </Pressable>
        </View>

        {/* Trust Badges / Guarantees placed directly below CTA Button */}
        <View style={styles.trustBadgesRow}>
          <ShieldCheck size={15} color="#937abd" />
          <Text style={[styles.trustText, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
            Cancel anytime in App Store. No commitments.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bgLight: { backgroundColor: '#F5F5F7' },
  bgDark: { backgroundColor: '#121212' },

  topBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 380,
    overflow: 'hidden',
  },
  glowOrbContainer: {
    position: 'absolute',
    top: -120,
    left: -60,
    right: -60,
    height: 420,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowOrb: {
    width: '120%',
    height: '100%',
    borderRadius: 240,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    alignItems: 'center',
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },

  crownBadgeRow: {
    marginBottom: 10,
  },
  crownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#937abd',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 100,
  },
  crownBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },

  heroTitle: {
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
    marginBottom: 12,
  },

  featuresCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    gap: 12,
  },
  featureIconBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#937abd',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
  },
  featureDesc: {
    fontSize: 13,
    lineHeight: 16,
    marginTop: 1,
  },

  plansContainer: {
    width: '100%',
    gap: 14,
  },
  planTitleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineBadge: {
    backgroundColor: '#937abd',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inlineBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  planCard: {
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 16,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  planCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planRadioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  planInfoColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#9ca3af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: '#937abd',
  },
  radioDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#937abd',
  },
  planName: {
    fontSize: 18,
    fontWeight: '800',
  },
  planBilledNotice: {
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 3,
  },
  strikePriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  strikeThroughPrice: {
    fontSize: 13.5,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  originalPriceText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  priceContainerRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  perWeekRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  priceBig: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  perWeekLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  billedFullAmount: {
    fontSize: 11,
    marginTop: 2,
  },

  inlineCtaWrapper: {
    width: '100%',
    marginTop: 12,
    marginBottom: 0,
  },
  ctaButton: {
    width: '100%',
    height: 52,
    borderRadius: 100,
    backgroundColor: '#937abd',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#937abd',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },

  trustBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
    marginBottom: 4,
  },
  trustText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
