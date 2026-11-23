import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';
import ActionSheet, { ActionSheetRef } from 'react-native-actions-sheet';
import { Text } from '@/components/AppText';
import { Sparkles, ShieldCheck } from 'lucide-react-native';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';

export interface CreditPackSheetProps {
  visible: boolean;
  isDark: boolean;
  primaryColor: string;
  onClose: () => void;
  onContinue?: (selectedPackId: string) => void;
}

const H_PAD = 20;

export function CreditPackSheet({
  visible,
  isDark,
  primaryColor,
  onClose,
  onContinue,
}: CreditPackSheetProps) {
  const sheetRef = useRef<ActionSheetRef>(null);
  const [selectedPack, setSelectedPack] = useState<'pack_pro' | 'pack_starter'>('pack_pro');
  const [isPurchasing, setIsPurchasing] = useState(false);

  const { purchase } = useSuperwall();
  const addTokens = useScanStore((s) => s.addTokens);

  useEffect(() => {
    if (visible) {
      sheetRef.current?.show();
    } else {
      sheetRef.current?.hide();
    }
  }, [visible]);

  const isPurchasingRef = useRef(false);

  const handleContinue = async () => {
    // ── ANTI-EXPLOIT 6: Thread-level synchronous lock on Buy Credits button ──
    if (isPurchasingRef.current || isPurchasing) return;
    isPurchasingRef.current = true;
    setIsPurchasing(true);

    try {
      // Superwall store product ID as imported from Google Play Console:
      // glamly_credits_90:sw-auto:sw-auto or fallback to glamly_credits_90
      const productId =
        selectedPack === 'pack_pro'
          ? 'glamly_credits_90:sw-auto:sw-auto'
          : 'glamly_credits_30:sw-auto:sw-auto';

      let result: any = null;
      try {
        result = await purchase(productId);
      } catch (innerErr: any) {
        // Fallback without sw-auto suffix if needed
        const fallbackId =
          selectedPack === 'pack_pro' ? 'glamly_credits_90' : 'glamly_credits_30';
        result = await purchase(fallbackId);
      }

      // ── ANTI-EXPLOIT 5: Strict Consumable Purchase Verification ──
      // Consumables must strictly be 'purchased'. Never allow 'restored' for consumable packs!
      if (result && result.type === 'purchased') {
        const addedCredits = selectedPack === 'pack_pro' ? 90 : 30;
        addTokens(addedCredits);
        Alert.alert(
          'Credits Added!',
          `Successfully added ${addedCredits} credits to your account.`,
        );
        onContinue?.(selectedPack);
        sheetRef.current?.hide();
      } else if (result && result.type === 'failed') {
        Alert.alert('Purchase', result.error || 'Payment could not be completed.');
      }
    } catch (e: any) {
      Alert.alert('Purchase', e.message || 'Payment could not be completed.');
    } finally {
      isPurchasingRef.current = false;
      setIsPurchasing(false);
    }
  };

  return (
    <ActionSheet
      ref={sheetRef}
      isModal={true}
      gestureEnabled={true}
      defaultOverlayOpacity={0.5}
      overlayColor="#000000"
      onClose={onClose}
      animated={true}
      containerStyle={[
        styles.actionSheetContainer,
        isDark ? styles.actionSheetContainerDark : styles.actionSheetContainerLight,
      ]}
      indicatorStyle={[
        styles.actionSheetIndicator,
        isDark ? styles.indicatorDark : styles.indicatorLight,
      ]}
    >
      <View style={styles.contentContainer}>
        {/* Header Title */}
        <Text style={[styles.sheetTitle, isDark ? styles.sheetTitleDark : styles.sheetTitleLight]}>
          Buy Extra Credits
        </Text>

        {/* Subtitle */}
        <Text style={[styles.sheetSubtitle, isDark ? styles.sheetSubtitleDark : styles.sheetSubtitleLight]}>
          Top-up credits never expire. Use them whenever you need higher resolution looks.
        </Text>

        {/* Two Selection Boxes: Starter Pack (Top) & Pro Pack (Bottom) */}
        <View style={styles.plansContainer}>
          {/* Starter Pack: 50 Credits ($4.99) */}
          <Pressable
            onPress={() => setSelectedPack('pack_starter')}
            style={[
              styles.planCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPack === 'pack_starter' ? primaryColor : isDark ? '#27272a' : '#e5e7eb',
                borderWidth: selectedPack === 'pack_starter' ? 2.5 : 1.5,
              },
            ]}
          >
            <View style={styles.planCardTopRow}>
              <View style={styles.planRadioRow}>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPack === 'pack_starter' && { borderColor: primaryColor },
                  ]}
                >
                  {selectedPack === 'pack_starter' && (
                    <View style={[styles.radioDot, { backgroundColor: primaryColor }]} />
                  )}
                </View>
                <View>
                  <Text style={[styles.planName, { color: isDark ? '#ffffff' : '#111827' }]}>
                    Starter Pack
                  </Text>
                  <Text style={[styles.planBilledNotice, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
                    30 Credits • Never expires
                  </Text>
                </View>
              </View>

              <View style={styles.priceContainerRight}>
                <View style={styles.perWeekRow}>
                  <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                    $4.99
                  </Text>
                </View>
                <Text style={[styles.billedFullAmount, { color: isDark ? '#71717a' : '#9ca3af' }]}>
                  $0.16 / credit
                </Text>
              </View>
            </View>
          </Pressable>

          {/* Pro Pack: 90 Credits ($9.99 - 3X VALUE!) */}
          <Pressable
            onPress={() => setSelectedPack('pack_pro')}
            style={[
              styles.planCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPack === 'pack_pro' ? primaryColor : isDark ? '#27272a' : '#e5e7eb',
                borderWidth: selectedPack === 'pack_pro' ? 2.5 : 1.5,
              },
            ]}
          >
            {/* 3X VALUE! Ribbon */}
            <View style={[styles.ribbonBadge, { backgroundColor: primaryColor }]}>
              <Text style={styles.ribbonBadgeText}>3X VALUE!</Text>
            </View>

            <View style={styles.planCardTopRow}>
              <View style={styles.planRadioRow}>
                <View
                  style={[
                    styles.radioCircle,
                    selectedPack === 'pack_pro' && { borderColor: primaryColor },
                  ]}
                >
                  {selectedPack === 'pack_pro' && (
                    <View style={[styles.radioDot, { backgroundColor: primaryColor }]} />
                  )}
                </View>
                <View>
                  <Text style={[styles.planName, { color: isDark ? '#ffffff' : '#111827' }]}>
                    Pro Pack
                  </Text>
                  <View style={styles.strikePriceRow}>
                    <Text style={[styles.strikeThroughPrice, { color: isDark ? '#71717a' : '#9ca3af' }]}>
                      $14.99
                    </Text>
                    <Text style={[styles.originalPriceText, { color: isDark ? '#e4e4e7' : '#18181b' }]}>
                      90 Credits
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.priceContainerRight}>
                <View style={styles.perWeekRow}>
                  <Text style={[styles.priceBig, { color: isDark ? '#ffffff' : '#111827' }]}>
                    $9.99
                  </Text>
                </View>
                <Text style={[styles.billedFullAmount, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
                  $0.11 / credit
                </Text>
              </View>
            </View>
          </Pressable>
        </View>

        {/* CTA Button placed identical to Paywall */}
        <View style={styles.inlineCtaWrapper}>
          <Pressable
            onPress={handleContinue}
            disabled={isPurchasing}
            style={({ pressed }) => [
              styles.ctaButton,
              { backgroundColor: primaryColor },
              (pressed || isPurchasing) && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
          >
            {isPurchasing ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Sparkles size={17} color="#ffffff" strokeWidth={2.5} />
                <Text style={styles.ctaButtonText}>
                  Continue with {selectedPack === 'pack_pro' ? '$9.99' : '$4.99'}
                </Text>
              </>
            )}
          </Pressable>
        </View>

        {/* Trust Badge */}
        <View style={styles.trustBadgesRow}>
          <ShieldCheck size={14} color={primaryColor} />
          <Text style={[styles.trustText, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
            One-time purchase • Credits stay in your wallet forever
          </Text>
        </View>
      </View>
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  actionSheetContainer: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  actionSheetContainerLight: {
    backgroundColor: '#FAF8F6',
  },
  actionSheetContainerDark: {
    backgroundColor: '#121212',
  },
  actionSheetIndicator: {
    width: 52,
    height: 6,
    marginTop: 10,
    marginBottom: 6,
  },
  indicatorLight: {
    backgroundColor: '#d1d5db',
  },
  indicatorDark: {
    backgroundColor: '#3f3f46',
  },
  contentContainer: {
    paddingHorizontal: H_PAD,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 12,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  sheetTitleLight: { color: '#111827' },
  sheetTitleDark: { color: '#ffffff' },
  sheetSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  sheetSubtitleLight: { color: '#6b7280' },
  sheetSubtitleDark: { color: '#a1a1aa' },

  plansContainer: {
    width: '100%',
    gap: 12,
    marginVertical: 4,
  },
  planCard: {
    borderRadius: 20,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  ribbonBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomLeftRadius: 12,
  },
  ribbonBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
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
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#9ca3af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  planName: {
    fontSize: 15,
    fontWeight: '800',
  },
  planBilledNotice: {
    fontSize: 12,
    marginTop: 2,
  },
  strikePriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  strikeThroughPrice: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  originalPriceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  priceContainerRight: {
    alignItems: 'flex-end',
  },
  perWeekRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  priceBig: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  billedFullAmount: {
    fontSize: 11,
    marginTop: 2,
  },

  inlineCtaWrapper: {
    width: '100%',
    marginTop: 6,
  },
  ctaButton: {
    width: '100%',
    height: 52,
    borderRadius: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  ctaButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  trustBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  trustText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
