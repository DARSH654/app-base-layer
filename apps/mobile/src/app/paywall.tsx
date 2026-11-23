import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  Alert,
  Image,
  Dimensions,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { X, Check } from 'lucide-react-native';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { Colors } from '@/constants/theme';
import { globalCompareSheetRef } from '@/utils/globalRefs';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

  const benefits = [
    'Unlock all Glamly makeup styles',
    'Ultra HD export with zero watermark',
    'Priority fast-track AI generation',
  ];

  return (
    <View style={styles.container}>
      {/* ── Top Backdrop Area (Dismissable) ── */}
      <Pressable style={styles.topBackdrop} onPress={handleClose}>
        {/* Subtle Close 'X' Button on Top Right */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleClose}
          style={[styles.closeBtn, { top: insets.top + 12 }]}
        >
          <X size={20} color="#ffffff" strokeWidth={2.5} />
        </TouchableOpacity>
      </Pressable>

      {/* ── Minimal Bottom Sheet Card ── */}
      <View
        style={[
          styles.sheetContainer,
          {
            backgroundColor: isDark ? '#18181b' : '#ffffff',
            paddingBottom: Math.max(insets.bottom + 16, 28),
          },
        ]}
      >
        {/* ── Header: 3 Overlapping Avatars + Social Proof Title ── */}
        <View style={styles.socialHeaderRow}>
          <View style={styles.avatarStack}>
            <Image
              source={require('@/assets/images/girl_happy.png')}
              style={[
                styles.avatarCircle,
                { borderColor: isDark ? '#18181b' : '#ffffff', zIndex: 3 },
              ]}
            />
            <Image
              source={require('@/assets/images/girl_mirror.png')}
              style={[
                styles.avatarCircle,
                {
                  borderColor: isDark ? '#18181b' : '#ffffff',
                  marginLeft: -10,
                  zIndex: 2,
                },
              ]}
            />
            <Image
              source={require('@/assets/images/girl_scrolling.png')}
              style={[
                styles.avatarCircle,
                {
                  borderColor: isDark ? '#18181b' : '#ffffff',
                  marginLeft: -10,
                  zIndex: 1,
                },
              ]}
            />
          </View>
          <Text
            style={[
              styles.socialHeaderText,
              { color: isDark ? '#ffffff' : '#111827' },
            ]}
          >
            Join 40,000+ already got their makeup style
          </Text>
        </View>

        {/* ── 3 Key Benefits (Clean Single-Line, No Subtitles) ── */}
        <View style={styles.benefitsList}>
          {benefits.map((benefit, idx) => (
            <View key={idx} style={styles.benefitRow}>
              <View style={[styles.checkCircle, { backgroundColor: PRIMARY_COLOR }]}>
                <Check size={13} color="#ffffff" strokeWidth={3} />
              </View>
              <Text
                style={[
                  styles.benefitText,
                  { color: isDark ? '#f4f4f5' : '#1f2937' },
                ]}
              >
                {benefit}
              </Text>
            </View>
          ))}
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
                      ? 'rgba(147, 122, 189, 0.12)'
                      : 'rgba(147, 122, 189, 0.08)'
                    : isDark
                    ? '#27272a'
                    : '#f9fafb',
                borderColor:
                  selectedPlan === 'weekly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#3f3f46'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'weekly' ? 2 : 1,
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
                    selectedPlan === 'weekly' && {
                      backgroundColor: PRIMARY_COLOR,
                      borderColor: PRIMARY_COLOR,
                    },
                  ]}
                >
                  {selectedPlan === 'weekly' && (
                    <Check size={11} color="#ffffff" strokeWidth={3.5} />
                  )}
                </View>
              </View>

              <Text
                style={[
                  styles.planPriceText,
                  { color: isDark ? '#d4d4d8' : '#374151' },
                ]}
              >
                $6.99/week
              </Text>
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
                      ? 'rgba(147, 122, 189, 0.12)'
                      : 'rgba(147, 122, 189, 0.08)'
                    : isDark
                    ? '#27272a'
                    : '#f9fafb',
                borderColor:
                  selectedPlan === 'yearly'
                    ? PRIMARY_COLOR
                    : isDark
                    ? '#3f3f46'
                    : '#e5e7eb',
                borderWidth: selectedPlan === 'yearly' ? 2 : 1,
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
                    selectedPlan === 'yearly' && {
                      backgroundColor: PRIMARY_COLOR,
                      borderColor: PRIMARY_COLOR,
                    },
                  ]}
                >
                  {selectedPlan === 'yearly' && (
                    <Check size={11} color="#ffffff" strokeWidth={3.5} />
                  )}
                </View>
              </View>

              <Text
                style={[
                  styles.planPriceText,
                  { color: isDark ? '#d4d4d8' : '#374151' },
                ]}
              >
                $29.99/year
              </Text>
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
            {isProcessing ? 'Processing...' : 'Start My Transformation'}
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  topBackdrop: {
    flex: 1,
    width: '100%',
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  sheetContainer: {
    width: '100%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  socialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    backgroundColor: '#d1d5db',
  },
  socialHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    flex: 1,
    lineHeight: 19,
  },
  benefitsList: {
    gap: 14,
    marginBottom: 22,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
    flex: 1,
  },
  plansRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  planCard: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 14,
    position: 'relative',
    minHeight: 78,
    justifyContent: 'center',
  },
  saveBadge: {
    position: 'absolute',
    top: -10,
    alignSelf: 'center',
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 10,
    zIndex: 5,
  },
  saveBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  planCardInner: {
    width: '100%',
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  planTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#9ca3af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planPriceText: {
    fontSize: 13,
    fontWeight: '600',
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
    marginBottom: 12,
  },
  ctaButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cancelNoticeText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
});
