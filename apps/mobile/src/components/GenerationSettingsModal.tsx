import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
} from 'react-native';
import { Text } from '@/components/AppText';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { ChevronDown, ArrowUpRight, AlertTriangle } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useScanStore } from '@/store/scanStore';
import { InsufficientCreditsModal } from './InsufficientCreditsModal';

export const RESOLUTION_COSTS: Record<string, number> = {
  'High Quality': 2,
  'Full HD Quality': 4,
  'Cinema 4K Ultra': 8,
};

const RESOLUTION_OPTIONS = Object.keys(RESOLUTION_COSTS);

export interface GenerationSettingsModalProps {
  visible: boolean;
  isDark: boolean;
  primaryColor: string;
  onClose: () => void;
  onSuccess?: () => void;
  onRequirePaywall?: () => void;
  selectedResolution?: string;
  onSelectResolution?: (res: string) => void;
  selectedIntensity?: 'Low' | 'Normal' | 'High';
  onSelectIntensity?: (level: 'Low' | 'Normal' | 'High') => void;
  skinTonePreserved?: boolean;
  onToggleSkinTone?: () => void;
  onConfirm?: () => void;
  onTestInsufficientCredits?: () => void;
}

export function GenerationSettingsModal({
  visible,
  isDark,
  primaryColor,
  onClose,
  onSuccess,
  onRequirePaywall,
  selectedResolution,
  onSelectResolution,
  selectedIntensity,
  onSelectIntensity,
  skinTonePreserved,
  onToggleSkinTone,
  onConfirm,
  onTestInsufficientCredits,
}: GenerationSettingsModalProps) {
  const router = useRouter();
  const [internalResolution, setInternalResolution] = useState('High Quality');
  const [internalIntensity, setInternalIntensity] = useState<'Low' | 'Normal' | 'High'>('Normal');
  const [internalSkinTone, setInternalSkinTone] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [insufficientCreditsModalVisible, setInsufficientCreditsModalVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  const LOADING_MESSAGES = [
    'Analyzing your image...',
    'Applying makeup style...',
    'Creating your photo...',
    'Just a second...',
  ];

  const spin = useSharedValue(0);

  useEffect(() => {
    if (!isGenerating) {
      setLoadingStep(0);
      cancelAnimation(spin);
      spin.value = 0;
      return;
    }
    spin.value = withRepeat(
      withTiming(360, { duration: 900, easing: Easing.linear }),
      -1,
      false,
    );
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 900);
    return () => {
      clearInterval(interval);
      cancelAnimation(spin);
    };
  }, [isGenerating, spin]);

  const spinnerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const resolution = (selectedResolution && RESOLUTION_COSTS[selectedResolution] ? selectedResolution : null) ?? internalResolution;
  const setResolution = onSelectResolution ?? setInternalResolution;
  const intensity = selectedIntensity ?? internalIntensity;
  const setIntensity = onSelectIntensity ?? setInternalIntensity;
  const isSkinTonePreserved = skinTonePreserved ?? internalSkinTone;
  const toggleSkinTone = onToggleSkinTone ?? (() => setInternalSkinTone((prev) => !prev));

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      isSubmittingRef.current = false;
      setIsGenerating(false);
      setErrorModal({ visible: false, message: '' });
    }
  }, [visible]);

  const handleContinue = async () => {
    const t0 = Date.now();
    console.log('[GEN_DEBUG][Modal] handleContinue pressed', { t0, isGenerating, isSubmitting: isSubmittingRef.current });
    // â”€â”€ PERMANENT ANTI-EXPLOIT 3: Synchronous double-tap thread lock â”€â”€
    // Immediately blocks any subsequent tap before async microtask queue can process
    if (isSubmittingRef.current || isGenerating) {
      console.log('[GEN_DEBUG][Modal] Blocked by double-tap lock');
      Alert.alert('Please Wait', 'Too many requests, try after a minute.');
      return;
    }
    isSubmittingRef.current = true;

    try {
      if (onConfirm) {
        onConfirm();
        return;
      }

      const {
        isPro,
        userTokens,
        selectedPhotoForHome,
        selectedStyle,
        generateMakeupImage,
        reserveTokens,
        refundTokens,
      } = useScanStore.getState();

      if (!selectedPhotoForHome || !selectedStyle) {
        Alert.alert('Missing Selection', 'Please select a photo and a makeup style first.');
        return;
      }
      // â”€â”€ ANTI-EXPLOIT 9: Strict Resolution Whitelist Gate â”€â”€
      // Strictly enforces known resolution tiers and prevents tampering or cheap fallback undercharging
      if (!(resolution in RESOLUTION_COSTS)) {
        Alert.alert('Invalid Selection', 'Please select a valid generation resolution.');
        return;
      }
      const requiredCredits = RESOLUTION_COSTS[resolution];

      const handleInsufficientCredits = () => {
        if (!isPro) {
          onClose();
          if (onRequirePaywall) {
            onRequirePaywall();
          } else {
            router.push('/paywall');
          }
        } else {
          setInsufficientCreditsModalVisible(true);
        }
      };

      // 1. If user does NOT have enough credits for this resolution:
      // - If they do not have an active Pro subscription (!isPro) -> redirect straight to Paywall
      // - If they have an active Pro subscription (isPro) -> show Insufficient Credits modal to top up
      if (userTokens < requiredCredits) {
        handleInsufficientCredits();
        return;
      }

      // â”€â”€ PERMANENT ANTI-EXPLOIT 4: Atomic Upfront Reservation & Auto-Refund Engine â”€â”€
      // Tokens are reserved and deducted upfront. If the user kills the app or drops offline mid-flight,
      // they cannot steal free generations without paying!
      const reserved = reserveTokens(requiredCredits);
      if (!reserved) {
        handleInsufficientCredits();
        return;
      }

      setIsGenerating(true);
      console.log('[GEN_DEBUG][Modal] Calling generateMakeupImage', { elapsedMs: Date.now() - t0, resolution, requiredCredits });
      try {
        const genResult = await generateMakeupImage({
          resolution,
          intensity,
          preserveSkinTone: isSkinTonePreserved,
        });
        console.log('[GEN_DEBUG][Modal] generateMakeupImage returned', { elapsedMs: Date.now() - t0, genResult });
        if (!genResult.success) {
          // If generation failed to produce output, automatically refund tokens to wallet!
          refundTokens(requiredCredits);
          console.log('[GEN_DEBUG][Modal] Setting errorModal visible=true', { elapsedMs: Date.now() - t0, message: genResult.message });
          setErrorModal({
            visible: true,
            message:
              genResult.message ||
              'Could not complete generation. Your credits have been returned to your wallet.',
          });
          return;
        }

        // Succeeded: deduction is committed!
        onClose();
        onSuccess?.();
      } catch {
        // Interrupted by network crash or app error: auto refund immediately
        refundTokens(requiredCredits);
        setErrorModal({
          visible: true,
          message: 'Connection error. Your credits have been returned to your wallet.',
        });
      } finally {
        setIsGenerating(false);
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <Modal
      visible={visible && !isGenerating}
      transparent={true}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isGenerating) onClose();
      }}
    >
      <Pressable
        style={styles.modalBackdrop}
        onPress={() => {
          setIsDropdownOpen(false);
          onClose();
        }}
      >
        <Pressable
          style={[
            styles.modalCard,
            isDark ? styles.modalCardDark : styles.modalCardLight,
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Resolution Label & Dropdown Pill */}
          <View style={[styles.settingFieldWrapper, { zIndex: 20 }]}>
            <Text style={[styles.fieldLabel, isDark ? styles.fieldLabelDark : styles.fieldLabelLight]}>
              Select your resolution
            </Text>

            <Pressable
              onPress={() => setIsDropdownOpen(!isDropdownOpen)}
              style={[
                styles.dropdownPill,
                isDark ? styles.dropdownPillDark : styles.dropdownPillLight,
              ]}
            >
              <Text style={[styles.dropdownPillText, isDark ? styles.textDark : styles.textLight]}>
                {resolution}
              </Text>
              <ChevronDown
                size={20}
                strokeWidth={2.8}
                color={'#111827'}
                style={{ transform: [{ rotate: isDropdownOpen ? '180deg' : '0deg' }] }}
              />
            </Pressable>

            {/* Dropdown Options List - opens above, absolute */}
            {isDropdownOpen && (
              <View style={[styles.dropdownMenu, isDark ? styles.dropdownMenuDark : styles.dropdownMenuLight]}>
                {RESOLUTION_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setResolution(opt);
                      setIsDropdownOpen(false);
                    }}
                    style={styles.dropdownOption}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        isDark ? styles.textDark : styles.textLight,
                        resolution === opt && styles.dropdownOptionTextSelected,
                      ]}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Intensity Selector */}
          <View style={styles.settingFieldWrapper}>
            <Text style={[styles.fieldLabel, isDark ? styles.fieldLabelDark : styles.fieldLabelLight]}>
              Select Style Intensity
            </Text>
            <View style={styles.intensityRow}>
              {(['Low', 'Normal', 'High'] as const).map((level) => {
                const active = intensity === level;
                return (
                  <TouchableOpacity
                    key={level}
                    onPress={() => setIntensity(level)}
                    activeOpacity={0.7}
                    style={[
                      styles.intensityPill,
                      {
                        backgroundColor: active ? primaryColor : (isDark ? '#18181b' : '#ffffff'),
                        borderColor: active ? primaryColor : (isDark ? '#27272a' : '#e4e4e7'),
                      },
                    ]}
                  >
                    <Text style={[styles.intensityPillText, { color: active ? '#ffffff' : (isDark ? '#ffffff' : '#111827') }]}>
                      {level}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Preserve Skin Tone */}
          <View style={styles.settingFieldWrapper}>
            <Text style={[styles.fieldLabel, isDark ? styles.fieldLabelDark : styles.fieldLabelLight]}>
              Preserve skin tone
            </Text>
            <Pressable
              onPress={toggleSkinTone}
              style={[
                styles.skinToneRow,
                isDark ? styles.skinToneRowDark : styles.skinToneRowLight,
              ]}
            >
              <Text style={[styles.skinToneText, isDark ? styles.textDark : styles.textLight]}>
                Keep my skin tone
              </Text>
              {/* Toggle switch */}
              <View
                style={[
                  styles.toggleTrack,
                  { backgroundColor: isSkinTonePreserved ? primaryColor : isDark ? '#3f3f46' : '#d1d5db' },
                ]}
              >
                <View
                  style={[
                    styles.toggleThumb,
                    { transform: [{ translateX: isSkinTonePreserved ? 20 : 2 }] },
                  ]}
                />
              </View>
            </Pressable>
          </View>

          {/* Actions Row */}
          <View style={styles.modalBtnRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isGenerating}
              style={[styles.modalActionBtn, { backgroundColor: primaryColor, opacity: isGenerating ? 0.75 : 1 }]}
              onPress={handleContinue}
            >
              {isGenerating ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.confirmBtnText}>Continue to Generate</Text>
              )}
            </TouchableOpacity>
            {onTestInsufficientCredits && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onTestInsufficientCredits}
                style={styles.debugBtn}
              >
                <Text style={styles.debugBtnText}>âš¡ Insufficient Credits</Text>
              </TouchableOpacity>
            )}
          </View>
        </Pressable>
      </Pressable>

      {/* Insufficient Credits Modal (self-contained) */}
      <InsufficientCreditsModal
        visible={insufficientCreditsModalVisible}
        isDark={isDark}
        primaryColor={primaryColor}
        selectedResolution={resolution}
        onClose={() => setInsufficientCreditsModalVisible(false)}
      />

      {/* Generation Failed Modal (matching Restore Purchases Modal UI) */}
      <Modal
        visible={errorModal.visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setErrorModal({ visible: false, message: '' })}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setErrorModal({ visible: false, message: '' })}
        >
          <Pressable
            style={[styles.modalCard, isDark ? styles.modalCardDark : styles.modalCardLight]}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: isDark ? '#450a0a' : '#fee2e2',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <AlertTriangle size={32} color="#dc2626" strokeWidth={2} />
            </View>

            <Text
              style={{
                fontSize: 21,
                fontWeight: '800',
                letterSpacing: -0.3,
                textAlign: 'center',
                marginBottom: 8,
                color: isDark ? '#ffffff' : '#111827',
              }}
            >
              Generation Failed
            </Text>
            <Text
              style={{
                fontSize: 13.5,
                fontWeight: '600',
                textAlign: 'center',
                lineHeight: 20,
                marginBottom: 20,
                color: isDark ? '#a1a1aa' : '#6b7280',
              }}
            >
              {errorModal.message}
            </Text>

            <View style={{ flexDirection: 'row', width: '100%', gap: 12 }}>
              <Pressable
                onPress={() => setErrorModal({ visible: false, message: '' })}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 15,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isDark ? '#27272a' : '#ffffff',
                  borderWidth: 1,
                  borderColor: isDark ? '#3f3f46' : '#e5e7eb',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.08,
                  shadowRadius: 4,
                  elevation: 3,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: isDark ? '#ffffff' : '#111827',
                  }}
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setErrorModal({ visible: false, message: '' });
                  handleContinue();
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 15,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: primaryColor,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.16,
                  shadowRadius: 5,
                  elevation: 3,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: '#ffffff',
                  }}
                >
                  Try Again
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  modalCardLight: {
    backgroundColor: '#FAF8F6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalCardDark: {
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#2b2b30',
  },
  modalIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  modalIconWrapLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalIconWrapDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  modalDescription: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  modalDescLight: { color: '#6b7280' },
  modalDescDark: { color: '#a1a1aa' },
  textLight: { color: '#111827' },
  textDark: { color: '#ffffff' },

  settingFieldWrapper: {
    width: '100%',
    marginBottom: 14,
    zIndex: 10,
    position: 'relative',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  fieldLabelLight: { color: '#6b7280' },
  fieldLabelDark: { color: '#a1a1aa' },

  // Dropdown Pill
  dropdownPill: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  dropdownPillLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  dropdownPillDark: {
    backgroundColor: '#1c1c20',
    borderWidth: 1,
    borderColor: '#2b2b30',
  },
  dropdownPillText: {
    fontSize: 15.5,
    fontWeight: '800',
  },

  dropdownMenu: {
    position: 'absolute',
    bottom: 52,
    left: 0,
    right: 0,
    zIndex: 100,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownMenuLight: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
  },
  dropdownMenuDark: {
    backgroundColor: '#1c1c20',
    borderColor: '#2b2b30',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  dropdownOptionText: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  dropdownOptionTextSelected: {
    fontWeight: '800',
  },
  dropdownOptionActiveLight: {},
  dropdownOptionActiveDark: {},

  intensityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  intensityPill: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 100,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  intensityPillLight: {},
  intensityPillDark: {},
  intensityPillText: {
    fontSize: 14.5,
    fontWeight: '800',
  },

  skinToneRow: {
    width: '100%',
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  skinToneRowLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  skinToneRowDark: {
    backgroundColor: '#1c1c20',
    borderWidth: 1,
    borderColor: '#2b2b30',
  },
  skinToneText: {
    fontSize: 15.5,
    fontWeight: '800',
    flex: 1,
  },
  blurOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  blurCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  blurTopBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  blurLogo: {
    width: 46,
    height: 46,
    borderRadius: 12,
  },
  blurBrandText: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  thickLoader: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 5.5,
  },
  blurStatusText: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  toggleTrack: {
    width: 42,
    height: 24,
    borderRadius: 999,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },

  modalBtnRow: {
    width: '100%',
    marginTop: 6,
  },
  modalActionBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cancelBtnLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cancelBtnDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  debugBtn: {
    marginTop: 10,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  debugBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
});
