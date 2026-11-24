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
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const insets = useSafeAreaInsets();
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
      safeAreaInsets={{ bottom: 0, top: 0, left: 0, right: 0 }}
      containerStyle={[
        styles.actionSheetContainer,
        isDark ? styles.actionSheetContainerDark : styles.actionSheetContainerLight,
      ]}
      indicatorStyle={[
        styles.actionSheetIndicator,
        isDark ? styles.indicatorDark : styles.indicatorLight,
      ]}
    >
      <View style={[styles.contentContainer, { paddingBottom: 8 }]}>
        {/* Header Title */}
        <Text style={[styles.sheetTitle, isDark ? styles.sheetTitleDark : styles.sheetTitleLight]}>
          Buy Extra Credits
        </Text>

        {/* Subtitle */}
        <Text style={[styles.sheetSubtitle, isDark ? styles.sheetSubtitleDark : styles.sheetSubtitleLight]}>
          Top-up credits never expire. Use them whenever you need higher resolution looks.
        </Text>

        {/* Two Selection Boxes: Side-by-Side Cards like in Credits Screen */}
        <View style={styles.packsGridRow}>
          {/* Starter Pack: 30 Credits ($4.99) */}
          <Pressable
            onPress={() => setSelectedPack('pack_starter')}
            style={[
              styles.packGridCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPack === 'pack_starter' ? primaryColor : isDark ? '#27272a' : '#e5e7eb',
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
                    selectedPack === 'pack_starter' && { borderColor: primaryColor },
                  ]}
                >
                  {selectedPack === 'pack_starter' && (
                    <View style={[styles.radioDot, { backgroundColor: primaryColor }]} />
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

          {/* Pro Pack: 90 Credits ($9.99 - 3X VALUE!) */}
          <Pressable
            onPress={() => setSelectedPack('pack_pro')}
            style={[
              styles.packGridCard,
              {
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                borderColor: selectedPack === 'pack_pro' ? primaryColor : isDark ? '#27272a' : '#e5e7eb',
                borderWidth: selectedPack === 'pack_pro' ? 2.5 : 1,
              },
            ]}
          >
            {/* Floating Top Badge: 3X VALUE (like SAVE 92%) */}
            <View style={[styles.saveBadge, { backgroundColor: primaryColor }]}>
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
                    selectedPack === 'pack_pro' && { borderColor: primaryColor },
                  ]}
                >
                  {selectedPack === 'pack_pro' && (
                    <View style={[styles.radioDot, { backgroundColor: primaryColor }]} />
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

        {/* CTA Button placed identical to Paywall */}
        <View style={styles.bottomArea}>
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
              <Text style={styles.ctaButtonText}>
                {selectedPack === 'pack_pro' ? 'Continue with Pro Pack' : 'Continue with Starter Pack'}
              </Text>
            )}
          </Pressable>

          {/* Trust Notice Text (Clean, no dot in between, same font size & spacing as paywall footer) */}
          <Text style={[styles.trustText, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
            One-time purchase. Credit stays in your wallet forever.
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
    gap: 10,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: -6,
  },
  sheetTitleLight: { color: '#111827' },
  sheetTitleDark: { color: '#ffffff' },
  sheetSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  sheetSubtitleLight: { color: '#6b7280' },
  sheetSubtitleDark: { color: '#a1a1aa' },

  packsGridRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 0,
    marginTop: 7,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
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
  packName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  periodText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  subRateText: {
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
  },
  packNotice: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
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
  priceBig: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },

  bottomArea: {
    width: '100%',
    marginTop: 4,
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
    marginBottom: 8,
  },
  ctaButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  trustText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: -0.1,
  },
});
