import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TouchableOpacity,
  Alert,
  Image,
  PanResponder,
  Platform,
  Linking,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import {
  Sparkles,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Zap,
  MoveRight,
  AlertCircle,
} from 'lucide-react-native';
import { useScanStore } from '@/store/scanStore';
import { useThemeStore } from '@/store/themeStore';
import { Colors } from '@/constants/theme';
import { useSuperwall } from 'expo-superwall';
import { CreditPackSheet } from '@/components/CreditPackSheet';
import { executeCreditPackPurchase } from '@/utils/purchaseCredits';

export default function CreditsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;

  const [showCreditSheet, setShowCreditSheet] = useState(false);

  const toggleTheme = () => {
    useThemeStore.getState().setColorScheme(isDark ? 'light' : 'dark');
  };

  const isPro = useScanStore((s) => s.isPro);
  const activePlan = useScanStore((s) => s.activePlan);
  const userTokens = useScanStore((s) => s.userTokens);
  const weeklyAllowance = useScanStore((s) => s.weeklyAllowance) ?? 0;
  const purchasedCredits = useScanStore((s) => s.purchasedCredits) || 0;
  const maxWeeklyPool = useScanStore((s) => s.maxWeeklyPool) || 20;
  const lastRefillTimestamp = useScanStore((s) => s.lastRefillTimestamp);
  const hasGrantedInitialProAllowance = useScanStore((s) => s.hasGrantedInitialProAllowance);
  const addTokens = useScanStore((s) => s.addTokens);
  const checkAndRefillWeeklyPool = useScanStore((s) => s.checkAndRefillWeeklyPool);

  useEffect(() => {
    // Automatically verify and refill weekly allowance if 7 days have passed
    checkAndRefillWeeklyPool();
  }, [checkAndRefillWeeklyPool]);

  const { purchase, queryInAppPurchases, consume } = useSuperwall();
  const [selectedPack, setSelectedPack] = useState<'pack_starter' | 'pack_pro' | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);
  const [scaleStep, setScaleStep] = useState<number>(0); // 0: High Quality, 1: Full HD, 2: Cinema 4K

  const QUALITY_LEVELS = [
    { title: 'High Quality', credits: '2 Credits' },
    { title: 'Full HD Quality', credits: '4 Credits' },
    { title: 'Cinema 4K Ultra', credits: '8 Credits' },
  ];

  const trackWidthRef = useRef<number>(260);

  const updateStepFromX = (x: number) => {
    const width = trackWidthRef.current || 260;
    const clampedX = Math.max(0, Math.min(width, x));
    const ratio = clampedX / width;
    const step = Math.round(ratio * 2);
    setScaleStep(Math.max(0, Math.min(2, step)));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        updateStepFromX(evt.nativeEvent.locationX - 18);
      },
      onPanResponderMove: (evt) => {
        updateStepFromX(evt.nativeEvent.locationX - 18);
      },
      onPanResponderRelease: (evt) => {
        updateStepFromX(evt.nativeEvent.locationX - 18);
      },
    })
  ).current;

  const toggleFaq = (index: number) => {
    setExpandedFaqIndex((prev) => (prev === index ? null : index));
  };

  const faqs = [
    {
      q: 'Do top-up credits ever expire?',
      a: 'No. Extra purchased credits never expire and roll over permanently, even if your weekly subscription resets.',
    },
    {
      q: 'When does my weekly credit pool refresh?',
      a: 'Your weekly allowance replenishes automatically every 7 days from the start of your subscription, giving you a fresh batch of generation credits each week.',
    },
    {
      q: 'Which credits are deducted first?',
      a: 'Your weekly pool credits are always consumed first. Your purchased top-up credits remain safely banked and are only used once your weekly allowance is exhausted.',
    },
    {
      q: 'What happens if a generation fails?',
      a: 'If a generation is cancelled, interrupted, or fails due to network issues, no credits are deducted from your balance.',
    },
  ];

  // Progress bar tracks weekly allowance pool cleanly (0 to maxWeeklyPool)
  // For free pack users with no weekly pool, bar represents their active permanent balance (100%)
  const poolRatio = isPro
    ? Math.min(1, Math.max(0, weeklyAllowance / maxWeeklyPool))
    : purchasedCredits > 0
    ? 1
    : 0;
  const poolPercentage = Math.round(poolRatio * 100);

  // Compute remaining days until the next 7-day auto refill
  const getDaysUntilRefill = () => {
    if (!lastRefillTimestamp) return 7;
    const elapsed = Date.now() - lastRefillTimestamp;
    const remainingMs = Math.max(0, 7 * 24 * 60 * 60 * 1000 - elapsed);
    const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
    return days <= 0 ? 1 : days;
  };
  const daysUntilRefill = getDaysUntilRefill();

  const isPurchasingRef = useRef(false);

  const handleBuyCredits = async () => {
    if (!selectedPack) return;
    if (isPurchasingRef.current || isPurchasing) return;
    isPurchasingRef.current = true;
    setIsPurchasing(true);

    try {
      await executeCreditPackPurchase({
        packId: selectedPack,
        purchase,
        queryInAppPurchases,
        consume,
        addTokens,
        onSuccess: () => {
          setSelectedPack(null);
        },
      });
    } finally {
      isPurchasingRef.current = false;
      setIsPurchasing(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#121212' : '#f8fafc', paddingTop: insets.top }]}>
      {/* ── Top Nav Bar (Exact same layout as Home Page) ── */}
      <View style={styles.navBar}>
        <View style={styles.brandRow}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.back()}
            style={[styles.backBtn, isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight]}
          >
            <ChevronLeft size={22} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
          </TouchableOpacity>
          <Image
            source={require('@/assets/images/app_logo.webp')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={[styles.brandTitle, { color: isDark ? '#ffffff' : '#09090b' }]}>
            Glamly AI
          </Text>
        </View>

        <View style={styles.rightNavActions}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setShowCreditSheet(true)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              backgroundColor: PRIMARY_COLOR,
              marginRight: 6,
            }}
          >
            <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
              Test Sheet
            </Text>
          </TouchableOpacity>
          <Pressable
            onPress={toggleTheme}
            style={[styles.themeBtn, isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight]}
          >
            {isDark ? (
              <Sun size={18} color="#a1a1aa" />
            ) : (
              <Moon size={18} color="#4b5563" />
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: selectedPack
              ? Math.max(insets.bottom + 90, 110)
              : Math.max(insets.bottom + 20, 36),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section Title for Plan ── */}
        <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
          Your Current Plan
        </Text>

        {/* ── Weekly Credit Pool Card ── */}
        <View
          style={[
            styles.poolCard,
            {
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              borderColor: isDark ? '#27272a' : '#e5e7eb',
            },
          ]}
        >
          <View style={styles.poolHeaderRow}>
            <View style={[styles.poolIconBadge, { backgroundColor: PRIMARY_COLOR }]}>
              <Zap size={22} color="#ffffff" fill="#ffffff" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={styles.titleRow}>
                <Text style={[styles.poolBadgeTitle, { color: isDark ? '#ffffff' : '#111827' }]}>
                  {isPro
                    ? activePlan === 'yearly'
                      ? 'Yearly Pro Account'
                      : 'Weekly Pro Account'
                    : 'Free Account'}
                </Text>
                {isPro ? (
                  <View style={[styles.activePill, { backgroundColor: PRIMARY_COLOR }]}>
                    <Zap size={11} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.activePillText}>ACTIVE</Text>
                  </View>
                ) : hasGrantedInitialProAllowance ? (
                  <View style={[styles.activePill, { backgroundColor: isDark ? '#3f3f46' : '#ef4444' }]}>
                    <AlertCircle size={11} color="#ffffff" />
                    <Text style={styles.activePillText}>EXPIRED</Text>
                  </View>
                ) : (
                  <View style={[styles.activePill, { backgroundColor: isDark ? '#27272a' : '#e5e7eb' }]}>
                    <Text style={[styles.activePillText, { color: isDark ? '#d4d4d8' : '#374151' }]}>FREE</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.poolBadgeSubtitle, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
                {isPro
                  ? `Weekly pool refills in ${daysUntilRefill} ${daysUntilRefill === 1 ? 'day' : 'days'}`
                  : hasGrantedInitialProAllowance
                  ? 'Renew plan to restore weekly credits'
                  : 'Upgrade to get automatic weekly credits'}
              </Text>
            </View>
          </View>

          {/* Credits Left Count */}
          <View style={styles.creditsCountRow}>
            <Text style={[styles.creditsBigNum, { color: isDark ? '#ffffff' : '#09090b' }]}>
              {userTokens}
            </Text>
            <Text style={[styles.creditsLabel, { color: isDark ? '#d4d4d8' : '#374151' }]}>
              credits available
            </Text>
          </View>

          {/* Progress Bar Container */}
          <View style={styles.progressSection}>
            <View style={styles.progressLabelsRow}>
              <View
                style={[
                  styles.allowancePill,
                  {
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    borderColor: isDark ? '#27272a' : '#e5e7eb',
                  },
                ]}
              >
                <Text style={[styles.progressStatusText, { color: isDark ? '#e4e4e7' : '#18181b' }]}>
                  {isPro
                    ? `Weekly Allowance (${weeklyAllowance}/${maxWeeklyPool})`
                    : purchasedCredits > 0
                    ? `Purchased Pack (${purchasedCredits} credits)`
                    : `Free Plan (0/${maxWeeklyPool})`}
                </Text>
              </View>
              <Text style={[styles.progressPercentText, { color: isDark ? '#ffffff' : '#09090b' }]}>
                {poolPercentage}%
              </Text>
            </View>
            <View style={[styles.progressBarBg, { backgroundColor: isDark ? '#27272a' : '#f3f4f6' }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${poolPercentage}%`,
                    backgroundColor: PRIMARY_COLOR,
                  },
                ]}
              />
            </View>
          </View>

          {/* Reassurance text */}
          <View style={styles.poolInfoFooter}>
            <Text style={[styles.poolFooterText, { color: isDark ? '#71717a' : '#9ca3af' }]}>
              {isPro
                ? purchasedCredits > 0
                  ? weeklyAllowance === 0
                    ? `Weekly pool exhausted. Now drawing from your ${purchasedCredits} permanent pack credits.`
                    : `Weekly pool: ${weeklyAllowance}/${maxWeeklyPool} credits. +${purchasedCredits} extra pack credits banked permanently.`
                  : `Standard pool: ${weeklyAllowance}/${maxWeeklyPool} credits left this week. Extra purchased credits never expire.`
                : purchasedCredits > 0
                ? `${purchasedCredits} purchased credits available in your wallet. Top-up credits never expire.`
                : 'Subscribe to a plan to unlock a guaranteed 20 credits weekly pool.'}
            </Text>
          </View>
        </View>

        {/* ── Buy Extra Credits Section (Active Pro Only) ── */}
        {isPro && (
          <View style={styles.buyCreditsSection}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
            Buy Extra Credits
          </Text>

          {/* Pack Options: Side-by-Side Square/Card Grid */}
          <View style={styles.packsGridRow}>
            {/* Starter Pack: 30 Credits */}
            <Pressable
              onPress={() => setSelectedPack((prev) => (prev === 'pack_starter' ? null : 'pack_starter'))}
              style={[
                styles.packGridCard,
                isDark ? styles.packCardElevatedDark : styles.packCardElevatedLight,
                {
                  borderColor: selectedPack === 'pack_starter' ? PRIMARY_COLOR : isDark ? '#27272a' : '#e5e7eb',
                  borderWidth: selectedPack === 'pack_starter' ? 2.5 : 1,
                },
              ]}
            >
              <View style={styles.packGridInner}>
                <View style={styles.packGridHeader}>
                  <Text style={[styles.packName, { color: isDark ? '#ffffff' : '#111827' }]}>
                    Starter Pack
                  </Text>
                  <View
                    style={[
                      styles.radioCircle,
                      selectedPack === 'pack_starter' && { borderColor: PRIMARY_COLOR },
                    ]}
                  >
                    {selectedPack === 'pack_starter' && (
                      <View style={[styles.radioDot, { backgroundColor: PRIMARY_COLOR }]} />
                    )}
                  </View>
                </View>

                <View style={styles.packGridBody}>
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                      $4.99
                    </Text>
                    <Text
                      style={[
                        styles.periodText,
                        {
                          color:
                            selectedPack === 'pack_starter'
                              ? isDark
                                ? '#ffffff'
                                : '#111827'
                              : isDark
                              ? '#71717a'
                              : '#9ca3af',
                        },
                      ]}
                    >
                      /∞
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.subRateText,
                      { color: isDark ? '#71717a' : '#9ca3af' },
                    ]}
                  >
                    30 credits
                  </Text>
                </View>
              </View>
            </Pressable>

            {/* Pro Pack: 90 Credits */}
            <Pressable
              onPress={() => setSelectedPack((prev) => (prev === 'pack_pro' ? null : 'pack_pro'))}
              style={[
                styles.packGridCard,
                isDark ? styles.packCardElevatedDark : styles.packCardElevatedLight,
                {
                  borderColor: selectedPack === 'pack_pro' ? PRIMARY_COLOR : isDark ? '#27272a' : '#e5e7eb',
                  borderWidth: selectedPack === 'pack_pro' ? 2.5 : 1,
                },
              ]}
            >
              {/* Floating Top Badge: 3X VALUE (like SAVE 92%) */}
              <View style={[styles.saveBadge, { backgroundColor: PRIMARY_COLOR }]}>
                <Text style={styles.saveBadgeText}>3X VALUE</Text>
              </View>

              <View style={styles.packGridInner}>
                <View style={styles.packGridHeader}>
                  <Text style={[styles.packName, { color: isDark ? '#ffffff' : '#111827' }]}>
                    Pro Pack
                  </Text>
                  <View
                    style={[
                      styles.radioCircle,
                      selectedPack === 'pack_pro' && { borderColor: PRIMARY_COLOR },
                    ]}
                  >
                    {selectedPack === 'pack_pro' && (
                      <View style={[styles.radioDot, { backgroundColor: PRIMARY_COLOR }]} />
                    )}
                  </View>
                </View>

                <View style={styles.packGridBody}>
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                      $9.99
                    </Text>
                    <Text
                      style={[
                        styles.periodText,
                        {
                          color:
                            selectedPack === 'pack_pro'
                              ? isDark
                                ? '#ffffff'
                                : '#111827'
                              : isDark
                              ? '#71717a'
                              : '#9ca3af',
                        },
                      ]}
                    >
                      /∞
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.subRateText,
                      { color: isDark ? '#71717a' : '#9ca3af' },
                    ]}
                  >
                    90 credits
                  </Text>
                </View>
              </View>
            </Pressable>
          </View>
          </View>
        )}

        {/* ── Credit Rate Calculator Section ── */}
        <View style={styles.calculatorSection}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
            Credit Rate Calculator
          </Text>

          <View
            style={[
              styles.calcCard,
              isDark ? styles.calcCardDark : styles.calcCardLight,
            ]}
          >
            {/* Top row: Quality Name -> Arrow -> Credit Cost */}
            <View style={styles.calcInteractiveHeader}>
              <Text style={[styles.calcQualityText, { color: isDark ? '#ffffff' : '#09090b' }]}>
                {QUALITY_LEVELS[scaleStep].title}
              </Text>
              <MoveRight size={22} color={isDark ? '#d4d4d8' : '#374151'} strokeWidth={2.5} style={{ marginHorizontal: 8 }} />
              <View style={[styles.costPill, { backgroundColor: PRIMARY_COLOR }]}>
                <Zap size={14} color="#ffffff" fill="#ffffff" />
                <Text style={styles.costPillText}>
                  {QUALITY_LEVELS[scaleStep].credits}
                </Text>
              </View>
            </View>

            {/* Draggable Scale Track with 1 Draggable Primary Circle Thumb */}
            <View
              style={styles.scaleContainer}
              onLayout={(e) => {
                const width = e.nativeEvent.layout.width;
                trackWidthRef.current = Math.max(1, width - 36);
              }}
              {...panResponder.panHandlers}
            >
              {/* Background thick track line */}
              <View
                style={[
                  styles.scaleTrackLine,
                  { backgroundColor: isDark ? '#27272a' : '#e4e4e7' },
                ]}
              />
              {/* Active filled thick line */}
              <View
                style={[
                  styles.scaleActiveLine,
                  {
                    width: trackWidthRef.current
                      ? (scaleStep / 2) * trackWidthRef.current
                      : `${(scaleStep / 2) * 100}%`,
                    backgroundColor: PRIMARY_COLOR,
                  },
                ]}
              />

              {/* Single draggable circular thumb (bounded within track ends) */}
              <View
                pointerEvents="none"
                style={[
                  styles.scaleThumbCircle,
                  {
                    transform: [
                      {
                        translateX: trackWidthRef.current
                          ? (scaleStep / 2) * trackWidthRef.current
                          : 0,
                      },
                    ],
                    backgroundColor: PRIMARY_COLOR,
                  },
                ]}
              >
                <Zap size={18} color="#ffffff" fill="#ffffff" />
              </View>
            </View>
          </View>
        </View>

        {/* ── FAQ Section ── */}
        <View style={styles.faqSection}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
            Frequently Asked Questions
          </Text>

          <View style={styles.faqList}>
            {faqs.map((faq, idx) => {
              const isExpanded = expandedFaqIndex === idx;
              return (
                <Pressable
                  key={idx}
                  onPress={() => toggleFaq(idx)}
                  style={[
                    styles.faqCard,
                    isDark ? styles.faqCardDark : styles.faqCardLight,
                  ]}
                >
                  <View style={styles.faqHeaderRow}>
                    <Text style={[styles.faqQuestionText, { color: isDark ? '#ffffff' : '#09090b' }]}>
                      {faq.q}
                    </Text>
                    <View
                      style={[
                        styles.faqChevronCircle,
                        isDark ? styles.chevronCircleDark : styles.chevronCircleLight,
                      ]}
                    >
                      {isExpanded ? (
                        <ChevronUp size={16} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.8} />
                      ) : (
                        <ChevronDown size={16} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.8} />
                      )}
                    </View>
                  </View>
                  {isExpanded && (
                    <View style={styles.faqAnswerContainer}>
                      <Text
                        style={[
                          styles.faqAnswerText,
                          { color: isDark ? '#a1a1aa' : '#4b5563' },
                        ]}
                      >
                        {faq.a}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Plan Upgrade / Change Plan Button at Bottom ── */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/paywall')}
          style={{
            marginTop: 20,
            paddingVertical: 16,
            borderRadius: 999,
            backgroundColor: PRIMARY_COLOR,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: PRIMARY_COLOR,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.3,
            shadowRadius: 10,
            elevation: 6,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: '#ffffff',
            }}
          >
            {!isPro
              ? 'Upgrade to Glamly Pro'
              : activePlan === 'weekly'
              ? 'Upgrade to Yearly Pro'
              : 'Change Plan'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ── Sticky Floating Buy Button at Bottom (Shows only when Pro and a pack is selected) ── */}
      {isPro && selectedPack && (
        <View
          style={[
            styles.floatingBarContainer,
            {
              backgroundColor: isDark ? '#121212' : '#f8fafc',
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom + 10, 18),
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleBuyCredits}
            disabled={isPurchasing}
            style={[
              styles.floatingBuyBtn,
              { backgroundColor: PRIMARY_COLOR, opacity: isPurchasing ? 0.75 : 1 },
            ]}
          >
            <Text style={styles.floatingBuyBtnText}>
              {isPurchasing
                ? 'Processing...'
                : selectedPack === 'pack_pro'
                ? 'Continue with Pro Pack'
                : 'Continue with Starter Pack'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Temporary Credit Pack Sheet Test Modal ── */}
      <CreditPackSheet
        visible={showCreditSheet}
        isDark={isDark}
        primaryColor={PRIMARY_COLOR}
        onClose={() => setShowCreditSheet(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  brandTitle: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rightNavActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleBtnLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  navCircleBtnDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },

  // Weekly pool card
  poolCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  poolHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  poolIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  poolBadgeTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  poolBadgeSubtitle: {
    fontSize: 12,
    marginTop: 2,
    flexShrink: 1,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  activePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#ffffff',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  creditsCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 14,
    marginBottom: 10,
  },
  creditsBigNum: {
    fontSize: 48,
    fontWeight: '700',
    letterSpacing: -1.5,
    lineHeight: 52,
  },
  creditsLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  progressSection: {
    marginBottom: 6,
  },
  progressLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  allowancePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  progressStatusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  progressPercentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  poolInfoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 0,
  },
  poolFooterText: {
    fontSize: 11,
    lineHeight: 15,
    flex: 1,
  },

  // Buy Credits Section
  buyCreditsSection: {
    marginTop: 0,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  packsGridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  packGridCard: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    position: 'relative',
    minHeight: 120,
    justifyContent: 'space-between',
  },
  packGridInner: {
    width: '100%',
    flex: 1,
    justifyContent: 'space-between',
  },
  packGridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  packGridBody: {
    justifyContent: 'flex-end',
  },
  packCardElevatedLight: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  packCardElevatedDark: {
    backgroundColor: '#18181b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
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
  packName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  periodText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  subRateText: {
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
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
  popularBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  popularBadgeText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  packNotice: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  priceBig: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  priceSub: {
    fontSize: 11,
    marginTop: 2,
  },
  floatingBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    zIndex: 99,
  },
  floatingBuyBtn: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingBuyBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  // ── Credit Rate Calculator Section ──
  calculatorSection: {
    marginBottom: 20,
  },
  calcCard: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
    borderWidth: 1,
  },
  calcCardLight: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  calcCardDark: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  calcInteractiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calcQualityText: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  scaleContainer: {
    position: 'relative',
    height: 38,
    justifyContent: 'center',
  },
  scaleTrackLine: {
    position: 'absolute',
    left: 18,
    right: 18,
    height: 8,
    borderRadius: 4,
  },
  scaleActiveLine: {
    position: 'absolute',
    left: 18,
    height: 8,
    borderRadius: 4,
  },
  scaleThumbCircle: {
    position: 'absolute',
    left: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 5,
  },
  costPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  costPillText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  // ── FAQs Section ──
  faqSection: {
    marginBottom: 10,
  },
  faqList: {
    gap: 12,
  },
  faqCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  faqCardLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  faqCardDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  faqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQuestionText: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    letterSpacing: -0.2,
  },
  faqChevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronCircleLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  chevronCircleDark: {
    backgroundColor: '#27272a',
    borderWidth: 1,
    borderColor: '#3f3f46',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  faqAnswerContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.12)',
    width: '100%',
  },
  faqAnswerText: {
    fontSize: 13,
    lineHeight: 20,
    flexWrap: 'wrap',
  },
});
