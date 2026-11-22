import React, { useRef, useImperativeHandle, forwardRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Image,
  Modal,
  TouchableWithoutFeedback,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import ActionSheet, { ActionSheetRef } from 'react-native-actions-sheet';
import { Text } from '@/components/AppText';
import { Upload, Camera, Sparkles, X, RotateCcw, ChevronDown, Check, Sliders, Zap } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Platform, ActivityIndicator, Animated, Alert } from 'react-native';
import { useSuperwall } from 'expo-superwall';
import { useScanStore } from '@/store/scanStore';
import { globalCompareSheetRef } from '@/utils/globalRefs';

export interface ScanOptionSheetRef {
  present: () => void;
  dismiss: () => void;
}

export interface ScanOptionSheetProps {
  isDark: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

// Square size is the content width minus horizontal padding (20*2)
const H_PAD = 20;

export const ScanOptionSheet = forwardRef<ScanOptionSheetRef, ScanOptionSheetProps>(
  ({ isDark, onOpen, onClose }, ref) => {
    const sheetRef = useRef<ActionSheetRef>(null);
    const router = useRouter();
    const { width: SCREEN_WIDTH } = useWindowDimensions();
    const primaryColor = isDark ? Colors.dark.primary : Colors.light.primary;

    // ── selected photo state ──────────────────────────────────────────────────
    const [selectedUri, setSelectedUri] = useState<string | null>(null);
    // aspect ratio: null = unknown/square, >1 = landscape, <1 = portrait
    const [aspectRatio, setAspectRatio] = useState<number | null>(null);
    const [lightboxVisible, setLightboxVisible] = useState(false);

    const { purchase } = useSuperwall();
    const [isPurchasing, setIsPurchasing] = useState(false);
    const [settingsModalVisible, setSettingsModalVisible] = useState(false);
    const [insufficientCreditsModalVisible, setInsufficientCreditsModalVisible] = useState(false);
    const [selectedResolution, setSelectedResolution] = useState('1 MB');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [selectedIntensity, setSelectedIntensity] = useState<'Light' | 'Medium' | 'Full'>('Medium');
    const [skinTonePreserved, setSkinTonePreserved] = useState(true);

    const RESOLUTION_OPTIONS = ['500 KB', '1 MB', '2 MB', '4 MB (4K)'];

    // Available width inside sheet content (responsive max on tablets)
    const availableWidth = Math.min(SCREEN_WIDTH, 600);
    const contentWidth = availableWidth - H_PAD * 2;

    // Slide animation for smooth transition when generation finishes
    const slideAnim = useRef(new Animated.Value(0)).current;

    // Compute preview dimensions from aspect ratio
    const previewWidth = contentWidth;
    let previewHeight = previewWidth; // default: square
    if (aspectRatio !== null) {
      if (aspectRatio < 1) {
        // Portrait: increase height
        previewHeight = Math.min(previewWidth / aspectRatio, previewWidth * 1.6);
      } else {
        // Landscape: keep square (don't shrink, just contain inside square box)
        previewHeight = previewWidth;
      }
    }

    useImperativeHandle(ref, () => ({
      present: () => {
        // Restore cached photo if one exists — don't wipe on every open.
        // Only Retake explicitly clears it.
        const cached = useScanStore.getState().selectedPhotoForHome;
        if (cached && !selectedUri) {
          Image.getSize(
            cached,
            (w, h) => { if (h > 0) setAspectRatio(w / h); },
            () => setAspectRatio(null),
          );
          setSelectedUri(cached);
        } else if (!cached) {
          // No cached photo — fresh "Add Photo" state
          setSelectedUri(null);
          setAspectRatio(null);
        }
        // If selectedUri is already set locally, just re-open as-is
        sheetRef.current?.show();
      },
      dismiss: () => sheetRef.current?.hide(),
    }));

    // ── Watch for a photo coming back from the camera screen ─────────────────
    // Camera sets selectedPhotoForHome in the store after capturing.
    // We read it here, populate our state, and re-show the sheet.
    // We do NOT clear from the store — it stays as the persistent cache
    // until the user explicitly taps Retake or changes the style.
    const selectedPhotoForHome = useScanStore(s => s.selectedPhotoForHome);
    useEffect(() => {
      if (selectedPhotoForHome) {
        Image.getSize(
          selectedPhotoForHome,
          (w, h) => { if (h > 0) setAspectRatio(w / h); },
          () => setAspectRatio(null),
        );
        setSelectedUri(selectedPhotoForHome);
        // Re-open sheet in selected-photo state
        sheetRef.current?.show();
      } else {
        setSelectedUri(null);
        setAspectRatio(null);
      }
    }, [selectedPhotoForHome]);

    const resolveAspectRatio = useCallback((uri: string) => {
      Image.getSize(
        uri,
        (w, h) => {
          if (h > 0) setAspectRatio(w / h);
        },
        () => setAspectRatio(null),
      );
    }, []);

    const handleUploadImage = async () => {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.92,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        const uri = result.assets[0].uri;
        const { width: w, height: h } = result.assets[0];
        if (w && h) {
          setAspectRatio(w / h);
        } else {
          resolveAspectRatio(uri);
        }
        setSelectedUri(uri);
        // ── Persist so reopening the sheet restores the photo ──
        useScanStore.getState().setSelectedPhotoForHome(uri);
      }
    };

    const handleClickPhoto = () => {
      // Hide the sheet — the camera screen pushes on top.
      // When the user captures a photo, camera.tsx sets selectedPhotoForHome
      // in the store and calls router.back(). Our useEffect above will detect
      // the new value and re-open the sheet in "Selected Photo" state.
      sheetRef.current?.hide();
      router.push({ pathname: '/camera', params: { from: 'home' } });
    };

    const isGenerating = useScanStore(s => s.isGenerating);

    const handleRetake = () => {
      setSelectedUri(null);
      setAspectRatio(null);
      // ── Wipe the persistent cache — this is the only explicit clear ──
      useScanStore.getState().setSelectedPhotoForHome(null);
      useScanStore.getState().setGeneratedPhotoUri(null);
    };

    const handleGenerate = () => {
      if (!selectedUri || isGenerating) return;
      // Open the uplifted generation settings modal (no hardcoded paywall redirect)
      setSettingsModalVisible(true);
    };

    // Resolution credit cost helper:
    // 500 KB: 1 credit, 1 MB: 2 credits, 2 MB: 3 credits, 4 MB: 4 credits
    const getRequiredCredits = (res: string) => {
      switch (res) {
        case '500 KB':
          return 1;
        case '2 MB':
          return 3;
        case '4 MB (4K)':
          return 4;
        case '1 MB':
        default:
          return 2;
      }
    };

    const handleConfirmGeneration = async () => {
      const { isPro, userTokens } = useScanStore.getState();
      const requiredCredits = getRequiredCredits(selectedResolution);

      // Check credit / subscription state
      if (!isPro && userTokens <= 0) {
        // Scenario: New / free user with 0 tokens -> take directly to Paywall
        setSettingsModalVisible(false);
        sheetRef.current?.hide();
        setTimeout(() => {
          router.push('/paywall');
        }, 150);
        return;
      }

      if (!isPro && userTokens < requiredCredits) {
        // Scenario: User has tokens but not enough for chosen resolution -> Insufficient Credits modal
        setSettingsModalVisible(false);
        setTimeout(() => {
          setInsufficientCreditsModalVisible(true);
        }, 150);
        return;
      }

      // Sufficient credits or Pro user -> Proceed to generate
      setSettingsModalVisible(false);

      try {
        await useScanStore.getState().generateMakeupImage();
        // Deduct tokens if not Pro
        if (!isPro && userTokens >= requiredCredits) {
          useScanStore.getState().setUserTokens(userTokens - requiredCredits);
        }
      } finally {
        // Smooth slide leftwards as next sheet opens
        Animated.timing(slideAnim, {
          toValue: -SCREEN_WIDTH,
          duration: 220,
          useNativeDriver: true,
        }).start(() => {
          sheetRef.current?.hide();
          slideAnim.setValue(0);
          globalCompareSheetRef.current?.present();
        });
      }
    };

    const handleBuyNowFromModal = async () => {
      setIsPurchasing(true);
      try {
        // Triggers the Google Play / Superwall subscription bottom sheet directly
        const result = await purchase('glamly_yearly:yearly-plan:sw-auto');
        if (result && result.type === 'purchased') {
          useScanStore.getState().setIsPro(true);
          setInsufficientCreditsModalVisible(false);
          // Auto-continue the generation
          setTimeout(() => {
            handleConfirmGeneration();
          }, 200);
        } else if (result && result.type === 'failed') {
          Alert.alert('Payment', result.error || 'Payment was not completed.');
        }
      } catch (e: any) {
        Alert.alert('Payment', e.message || 'Payment could not be completed.');
      } finally {
        setIsPurchasing(false);
      }
    };

    // ── Render ────────────────────────────────────────────────────────────────
    const isPhotoSelected = !!selectedUri;

    return (
      <>
        <ActionSheet
          ref={sheetRef}
          isModal={true}
          gestureEnabled={true}
          defaultOverlayOpacity={0.5}
          overlayColor="#000000"
          onOpen={onOpen}
          onClose={onClose}
          containerStyle={[
            styles.actionSheetContainer,
            isDark ? styles.actionSheetContainerDark : styles.actionSheetContainerLight,
          ]}
          indicatorStyle={[
            styles.actionSheetIndicator,
            isDark ? styles.indicatorDark : styles.indicatorLight,
          ]}
          animated={true}
        >
          <Animated.View
            style={[
              styles.contentContainer,
              { paddingBottom: 20, transform: [{ translateX: slideAnim }] },
            ]}
          >
            {!isPhotoSelected ? (
              /* ── ADD PHOTO STATE ─────────────────────────────────────── */
              <>
                {/* Header Title */}
                <Text style={[styles.sheetTitle, isDark ? styles.sheetTitleDark : styles.sheetTitleLight]}>
                  Add Photo
                </Text>

                {/* Subtitle */}
                <Text style={[styles.sheetSubtitle, isDark ? styles.sheetSubtitleDark : styles.sheetSubtitleLight]}>
                  Choose how you would like to add your photo
                </Text>

                {/* Upload Image */}
                <Pressable
                  onPress={handleUploadImage}
                  style={[styles.pillBtn, { backgroundColor: primaryColor }]}
                >
                  <Upload size={18} color="#ffffff" strokeWidth={2.2} />
                  <Text style={styles.primaryBtnText}>Upload Image</Text>
                </Pressable>

                {/* OR Divider */}
                <View style={styles.orDividerRow}>
                  <View style={[styles.orLine, { backgroundColor: isDark ? '#27272a' : '#e5e7eb' }]} />
                  <Text style={[styles.orText, { color: isDark ? '#71717a' : '#9ca3af' }]}>OR</Text>
                  <View style={[styles.orLine, { backgroundColor: isDark ? '#27272a' : '#e5e7eb' }]} />
                </View>

                {/* Click Photo */}
                <Pressable
                  onPress={handleClickPhoto}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: isDark ? '#27272a' : '#ffffff',
                      borderWidth: 0,
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.08,
                      shadowRadius: 10,
                      elevation: 4,
                    },
                  ]}
                >
                  <Camera size={18} color={isDark ? '#ffffff' : '#000000'} strokeWidth={2.2} />
                  <Text style={[styles.clickPhotoBtnText, { color: isDark ? '#ffffff' : '#000000' }]}>
                    Click Photo
                  </Text>
                </Pressable>
              </>
            ) : (
              /* ── SELECTED PHOTO STATE ───────────────────────────────── */
              <>
                {/* Header row: "Selected Photo" title + retake button */}
                <View style={styles.selectedHeaderRow}>
                  <Text style={[styles.sheetTitle, isDark ? styles.sheetTitleDark : styles.sheetTitleLight, { textAlign: 'left', flex: 1 }]}>
                    Selected Photo
                  </Text>
                  <Pressable
                    onPress={handleRetake}
                    hitSlop={12}
                    style={styles.retakeBtn}
                  >
                    <RotateCcw size={14} color="#374151" strokeWidth={2.2} />
                    <Text style={styles.retakeBtnText}>Retake</Text>
                  </Pressable>
                </View>

                {/* Image Preview — tappable to open lightbox */}
                <Pressable
                  onPress={() => setLightboxVisible(true)}
                  style={[
                    styles.previewBox,
                    {
                      width: previewWidth,
                      height: previewHeight,
                      borderColor: isDark ? '#3f3f46' : '#e4e4e7',
                    },
                  ]}
                >
                  <Image
                    source={{ uri: selectedUri }}
                    style={styles.previewImage}
                    resizeMode={aspectRatio !== null && aspectRatio < 1 ? 'cover' : 'cover'}
                  />
                </Pressable>

                {/* Generate button */}
                <Pressable
                  onPress={handleGenerate}
                  disabled={isGenerating}
                  style={({ pressed }) => [
                    styles.generateBtn,
                    { backgroundColor: primaryColor, opacity: pressed || isGenerating ? 0.88 : 1 },
                  ]}
                >
                  {isGenerating ? (
                    <>
                      <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 6 }} />
                      <Text style={styles.generateBtnText}>Generating...</Text>
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} color="#ffffff" strokeWidth={2.2} />
                      <Text style={styles.generateBtnText}>Generate</Text>
                    </>
                  )}
                </Pressable>
              </>
            )}
          </Animated.View>
        </ActionSheet>

        {/* ── Generation Settings Uplifted Modal ────────────────────── */}
        <Modal
          visible={settingsModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setSettingsModalVisible(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => {
              setIsDropdownOpen(false);
              setSettingsModalVisible(false);
            }}
          >
            <Pressable
              style={[
                styles.modalCard,
                isDark ? styles.modalCardDark : styles.modalCardLight,
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <Text style={[styles.modalTitleBig, { color: isDark ? '#111827' : '#ffffff' }]}>
                Select your resolution
              </Text>

              {/* Resolution Dropdown Pill */}
              <View style={styles.settingFieldWrapper}>
                <Pressable
                  onPress={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={[
                    styles.dropdownPill,
                    isDark ? styles.dropdownPillDark : styles.dropdownPillLight,
                  ]}
                >
                  <Text style={[styles.dropdownPillText, { color: isDark ? '#111827' : '#ffffff' }]}>
                    {selectedResolution}
                  </Text>
                  <ChevronDown
                    size={16}
                    color={isDark ? '#374151' : '#a1a1aa'}
                    style={{ transform: [{ rotate: isDropdownOpen ? '180deg' : '0deg' }] }}
                  />
                </Pressable>

                {/* Dropdown Options List */}
                {isDropdownOpen && (
                  <View style={[styles.dropdownMenu, isDark ? styles.dropdownMenuDark : styles.dropdownMenuLight]}>
                    {RESOLUTION_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setSelectedResolution(opt);
                          setIsDropdownOpen(false);
                        }}
                        style={[
                          styles.dropdownOption,
                          selectedResolution === opt && (isDark ? styles.dropdownOptionActiveDark : styles.dropdownOptionActiveLight),
                        ]}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            selectedResolution === opt ? { color: primaryColor, fontWeight: '700' } : { color: isDark ? '#111827' : '#ffffff' },
                          ]}
                        >
                          {opt}
                        </Text>
                        {selectedResolution === opt && <Check size={14} color={primaryColor} strokeWidth={2.5} />}
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              {/* Intensity Selector */}
              <View style={styles.settingFieldWrapper}>
                <Text style={[styles.settingRowLabel, { color: isDark ? '#6b7280' : '#a1a1aa' }]}>
                  Intensity
                </Text>
                <View style={styles.intensityRow}>
                  {(['Light', 'Medium', 'Full'] as const).map((level) => {
                    const active = selectedIntensity === level;
                    return (
                      <Pressable
                        key={level}
                        onPress={() => setSelectedIntensity(level)}
                        style={[
                          styles.intensityPill,
                          active
                            ? { backgroundColor: primaryColor }
                            : {
                                backgroundColor: isDark ? '#18181b' : '#ffffff',
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 3 },
                                shadowOpacity: 0.14,
                                shadowRadius: 6,
                                elevation: 4,
                              },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '700',
                            color: active ? '#ffffff' : isDark ? '#ffffff' : '#111827',
                          }}
                        >
                          {level}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Skin Tone Toggle */}
              <Pressable
                onPress={() => setSkinTonePreserved((v) => !v)}
                style={[
                  styles.skinToneRow,
                  {
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: 0.14,
                    shadowRadius: 6,
                    elevation: 4,
                  },
                ]}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: isDark ? '#ffffff' : '#111827', flex: 1 }}>
                  Keep my skin tone
                </Text>
                {/* Toggle pill */}
                <View
                  style={[
                    styles.toggleTrack,
                    { backgroundColor: skinTonePreserved ? primaryColor : isDark ? '#3f3f46' : '#d1d5db' },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleThumb,
                      { transform: [{ translateX: skinTonePreserved ? 18 : 2 }] },
                    ]}
                  />
                </View>
              </Pressable>

              {/* Actions Row */}
              <View style={styles.modalBtnRow}>
                <Pressable
                  style={[
                    styles.modalActionBtn,
                    isDark ? styles.cancelBtnDark : styles.cancelBtnLight,
                  ]}
                  onPress={() => {
                    setIsDropdownOpen(false);
                    setSettingsModalVisible(false);
                  }}
                >
                  <Text style={[styles.cancelBtnText, { color: isDark ? '#111827' : '#ffffff' }]}>
                    Cancel
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.modalActionBtn, { backgroundColor: primaryColor }]}
                  onPress={handleConfirmGeneration}
                >
                  <Text style={styles.confirmBtnText}>Continue</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Insufficient Credits Uplifted Modal ────────────────────── */}
        <Modal
          visible={insufficientCreditsModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setInsufficientCreditsModalVisible(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setInsufficientCreditsModalVisible(false)}
          >
            <Pressable
              style={[
                styles.modalCard,
                isDark ? styles.modalCardDark : styles.modalCardLight,
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              {/* Uplifted circle with upgrade/thunder icon */}
              <View
                style={[
                  styles.modalIconWrap,
                  { backgroundColor: isDark ? '#2e1065' : '#f3e8ff' },
                ]}
              >
                <Zap size={26} color={primaryColor} fill={primaryColor} strokeWidth={2} />
              </View>

              <Text style={[styles.modalTitle, isDark ? styles.textDark : styles.textLight]}>
                Insufficient Credits
              </Text>

              <Text style={[styles.modalDescription, isDark ? styles.modalDescDark : styles.modalDescLight]}>
                You need more generation credits to render this look at {selectedResolution}. Upgrade now to unlock unlimited access.
              </Text>

              {/* Actions Row: Cancel & Buy Now */}
              <View style={styles.modalBtnRow}>
                <Pressable
                  style={[
                    styles.modalActionBtn,
                    isDark ? styles.cancelBtnDark : styles.cancelBtnLight,
                  ]}
                  onPress={() => setInsufficientCreditsModalVisible(false)}
                >
                  <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                    Cancel
                  </Text>
                </Pressable>

                <Pressable
                  disabled={isPurchasing}
                  style={({ pressed }) => [
                    styles.modalActionBtn,
                    { backgroundColor: primaryColor, opacity: pressed || isPurchasing ? 0.85 : 1 },
                  ]}
                  onPress={handleBuyNowFromModal}
                >
                  {isPurchasing ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.confirmBtnText}>Buy Now</Text>
                  )}
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* ── Full-screen Lightbox Modal ───────────────────────────────────── */}
        <Modal
          visible={lightboxVisible}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setLightboxVisible(false)}
        >
          <View style={styles.lightboxRoot}>
            {/* Blurred backdrop */}
            <BlurView
              intensity={Platform.OS === 'ios' ? 70 : 90}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, styles.lightboxOverlay]} />

            {/* Tap outside to close */}
            <TouchableWithoutFeedback onPress={() => setLightboxVisible(false)}>
              <View style={StyleSheet.absoluteFill} />
            </TouchableWithoutFeedback>

            {/* Close button */}
            <TouchableOpacity
              style={styles.lightboxCloseBtn}
              onPress={() => setLightboxVisible(false)}
              activeOpacity={0.8}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            >
              <X size={20} color="#ffffff" strokeWidth={2.5} />
            </TouchableOpacity>

            {/* Full image */}
            {selectedUri && (
              <View style={styles.lightboxImageArea} pointerEvents="none">
                <Image
                  source={{ uri: selectedUri }}
                  style={styles.lightboxImage}
                  resizeMode="contain"
                />
              </View>
            )}
          </View>
        </Modal>
      </>
    );
  }
);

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
    gap: 12,
  },

  // ── Add Photo state styles ──────────────────────────────────────────────
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  sheetTitleLight: { color: '#111827' },
  sheetTitleDark: { color: '#ffffff' },
  sheetSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 4,
  },
  sheetSubtitleLight: { color: '#6b7280' },
  sheetSubtitleDark: { color: '#a1a1aa' },
  pillBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 1,
  },
  orLine: { flex: 1, height: 1 },
  orText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  clickPhotoBtnText: { fontSize: 14, fontWeight: '700' },

  // ── Selected Photo state styles ─────────────────────────────────────────
  selectedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 2,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    // Always white, uplifted pill
    backgroundColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  retakeBtnText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  previewBox: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    // width + height set dynamically
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  generateBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
    marginTop: 4,
  },
  generateBtnText: { fontSize: 16, fontWeight: '800', color: '#ffffff', letterSpacing: -0.2 },

  // ── Lightbox ────────────────────────────────────────────────────────────
  lightboxRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxOverlay: {
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  lightboxCloseBtn: {
    position: 'absolute',
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(30,30,30,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  lightboxImageArea: {
    width: '92%',
    height: '78%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
  },

  // ── Generation Settings Uplifted Modal Styles ──────────────────────────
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
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  modalCardDark: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalTitleBig: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: -0.4,
  },
  textLight: { color: '#111827' },
  textDark: { color: '#ffffff' },

  settingFieldWrapper: {
    width: '100%',
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldLabelLight: { color: '#6b7280' },
  fieldLabelDark: { color: '#a1a1aa' },

  // Dropdown Pill
  dropdownPill: {
    width: '100%',
    height: 46,
    borderRadius: 999,
    paddingHorizontal: 16,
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
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  dropdownPillDark: {
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  dropdownPillText: {
    fontSize: 14,
    fontWeight: '700',
  },

  dropdownMenu: {
    marginTop: 6,
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  dropdownMenuLight: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
  },
  dropdownMenuDark: {
    backgroundColor: '#ffffff',
    borderColor: '#e4e4e7',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  dropdownOptionActiveLight: {
    backgroundColor: '#2e1065',
  },
  dropdownOptionActiveDark: {
    backgroundColor: '#f3e8ff',
  },
  dropdownOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },

  settingRowLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  intensityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  intensityPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skinToneRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 999,
    marginBottom: 2,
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
    flexDirection: 'row',
    width: '100%',
    gap: 12,
    marginTop: 6,
  },
  modalActionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cancelBtnLight: {
    backgroundColor: '#27272a',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  cancelBtnDark: {
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtnTextLight: { color: '#ffffff' },
  cancelBtnTextDark: { color: '#111827' },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
