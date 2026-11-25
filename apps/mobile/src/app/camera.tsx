import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
  Animated,
  Image,
  BackHandler,
  Linking,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  X,
  Sun,
  SunDim,
  Image as ImageIcon,
  HelpCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Brightness from 'expo-brightness';
import Svg, { Defs, Mask, Rect, Path } from 'react-native-svg';
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useScanStore } from '@/store/scanStore';
import { Colors } from '@/constants/theme';

export default function CameraScreen() {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; qKey?: string }>();
  // Opened from home screen: return captured photo directly to home Screen 1
  const isHomeFlow = params.from === 'home';
  // Opened from the daily-journal "Image" question: capture only and hand the
  // photo back to the journal sheet instead of running the skin analysis.
  const isJournalFlow = params.from === 'journal';
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const howToSheetRef = useRef<BottomSheetModal>(null);

  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isBrightnessBoosted, setIsBrightnessBoosted] = useState(false);
  const previousBrightnessRef = useRef<number | null>(null);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [isCaptured, setIsCaptured] = useState(false);
  const [isHowToSheetOpen, setIsHowToSheetOpen] = useState(false);

  // Capture outward zoom / expand animation & continue button entrance
  const captureAnim = useRef(new Animated.Value(0)).current;
  const continueBtnAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (permission && !permission.granted) {
      requestPermission();
    }
  }, [permission]);

  useEffect(() => {
    if (!isHowToSheetOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      howToSheetRef.current?.dismiss();
      return true;
    });
    return () => subscription.remove();
  }, [isHowToSheetOpen]);

  const toggleBrightnessBoost = async () => {
    try {
      Haptics.selectionAsync();
      if (!isBrightnessBoosted) {
        const current = await Brightness.getBrightnessAsync();
        previousBrightnessRef.current = current;
        await Brightness.setBrightnessAsync(1);
        setIsBrightnessBoosted(true);
      } else {
        if (previousBrightnessRef.current !== null) {
          await Brightness.setBrightnessAsync(previousBrightnessRef.current);
          previousBrightnessRef.current = null;
        }
        setIsBrightnessBoosted(false);
      }
    } catch {
      setIsBrightnessBoosted((prev) => !prev);
    }
  };

  useEffect(() => {
    return () => {
      if (previousBrightnessRef.current !== null) {
        Brightness.setBrightnessAsync(previousBrightnessRef.current).catch(() => {});
      }
    };
  }, []);

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setCapturedPhotoUri(asset.uri);
        setIsCaptured(true);

        Animated.parallel([
          Animated.timing(captureAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.spring(continueBtnAnim, {
            toValue: 1,
            friction: 7,
            tension: 65,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } catch {
      // ignore
    }
  };

  const handleTakePhoto = async () => {
    if (!cameraRef.current || !isCameraReady || isCapturing) return;

    setIsCapturing(true);

    // Click feedback
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}

    try {
      // 1. Take picture first
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: false,
      });

      if (photo?.uri) {
        setCapturedPhotoUri(photo.uri);
        setIsCaptured(true);

        // 2. AFTER clicking image, expand the frame outwards and reveal Continue button
        Animated.parallel([
          Animated.timing(captureAnim, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.spring(continueBtnAnim, {
            toValue: 1,
            friction: 7,
            tension: 65,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } catch {
      setIsCapturing(false);
      captureAnim.setValue(0);
      continueBtnAnim.setValue(0);
    }
  };

  const handleContinue = async () => {
    if (!capturedPhotoUri) return;

    // Home flow: save photo to scanStore for Screen 1 and go back
    if (isHomeFlow) {
      useScanStore.getState().setSelectedPhotoForHome(capturedPhotoUri);
      router.back();
      return;
    }

    useScanStore.getState().setImage(capturedPhotoUri);
    useScanStore.getState().runAnalysis();
    router.replace('/insight');
  };

  const openHowToSheet = () => {
    howToSheetRef.current?.present();
  };

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    []
  );

  // Layout calculations for face scanning frame
  const FRAME_WIDTH = SCREEN_WIDTH * 0.88;
  const FRAME_X = (SCREEN_WIDTH - FRAME_WIDTH) / 2;
  const FRAME_Y = Math.max(insets.top, 16) + 62;
  const BOTTOM_RESERVE = Math.max(insets.bottom + 16, 28) + 90;
  const FRAME_HEIGHT = SCREEN_HEIGHT - FRAME_Y - BOTTOM_RESERVE;
  const CORNER_RADIUS = 32;
  const CORNER_LENGTH = 52;

  // SVG paths for corner brackets
  const tlPath = `M ${FRAME_X} ${FRAME_Y + CORNER_LENGTH} L ${FRAME_X} ${
    FRAME_Y + CORNER_RADIUS
  } A ${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 1 ${
    FRAME_X + CORNER_RADIUS
  } ${FRAME_Y} L ${FRAME_X + CORNER_LENGTH} ${FRAME_Y}`;

  const trPath = `M ${FRAME_X + FRAME_WIDTH - CORNER_LENGTH} ${FRAME_Y} L ${
    FRAME_X + FRAME_WIDTH - CORNER_RADIUS
  } ${FRAME_Y} A ${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 1 ${
    FRAME_X + FRAME_WIDTH
  } ${FRAME_Y + CORNER_RADIUS} L ${FRAME_X + FRAME_WIDTH} ${
    FRAME_Y + CORNER_LENGTH
  }`;

  const blPath = `M ${FRAME_X} ${
    FRAME_Y + FRAME_HEIGHT - CORNER_LENGTH
  } L ${FRAME_X} ${
    FRAME_Y + FRAME_HEIGHT - CORNER_RADIUS
  } A ${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 0 ${
    FRAME_X + CORNER_RADIUS
  } ${FRAME_Y + FRAME_HEIGHT} L ${FRAME_X + CORNER_LENGTH} ${
    FRAME_Y + FRAME_HEIGHT
  }`;

  const brPath = `M ${FRAME_X + FRAME_WIDTH - CORNER_LENGTH} ${
    FRAME_Y + FRAME_HEIGHT
  } L ${FRAME_X + FRAME_WIDTH - CORNER_RADIUS} ${
    FRAME_Y + FRAME_HEIGHT
  } A ${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 0 ${FRAME_X + FRAME_WIDTH} ${
    FRAME_Y + FRAME_HEIGHT - CORNER_RADIUS
  } L ${FRAME_X + FRAME_WIDTH} ${FRAME_Y + FRAME_HEIGHT - CORNER_LENGTH}`;

  // Animation style interpolations
  const topBarAnimatedStyle = {
    opacity: captureAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0],
    }),
    transform: [
      {
        translateY: captureAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -80],
        }),
      },
    ],
  };

  const bottomControlsAnimatedStyle = {
    opacity: captureAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0],
    }),
    transform: [
      {
        translateY: captureAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 90],
        }),
      },
    ],
  };

  const frameOverlayAnimatedStyle = {
    opacity: captureAnim.interpolate({
      inputRange: [0, 0.7, 1],
      outputRange: [1, 0.5, 0],
    }),
    transform: [
      {
        scale: captureAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.38],
        }),
      },
    ],
  };

  // Permission denied state — canAskAgain is false, must open Settings
  if (permission && !permission.granted && !permission.canAskAgain) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: isDark ? '#121212' : '#f5f5f7' }]}>
        <Text style={[styles.errorTitle, { color: isDark ? '#ffffff' : '#111827' }]}>
          Camera Permission Required
        </Text>
        <Text style={[styles.errorSubtitle, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
          We need camera access to analyze your skin. Please enable it in your phone Settings.
        </Text>
        <Pressable
          style={styles.errorButton}
          onPress={() => Linking.openSettings()}
        >
          <Text style={styles.errorButtonText}>Allow Camera Access</Text>
        </Pressable>
      </View>
    );
  }

  // Permission loading state
  if (!permission) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: isDark ? '#121212' : '#f5f5f7' }]}>
        <ActivityIndicator color={Colors.light.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {capturedPhotoUri ? (
        <Image
          source={{ uri: capturedPhotoUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="front"
          mode="picture"
          onCameraReady={() => setIsCameraReady(true)}
        />
      )}

      {/* Dimmed Background Overlay with Transparent Cutout & Corner Brackets (Animated Expand on Capture) */}
      <Animated.View
        style={[StyleSheet.absoluteFill, frameOverlayAnimatedStyle]}
        pointerEvents="none"
      >
        <Svg
          width={SCREEN_WIDTH}
          height={SCREEN_HEIGHT}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <Mask id="scanCutoutMask">
              <Rect width={SCREEN_WIDTH} height={SCREEN_HEIGHT} fill="#ffffff" />
              <Rect
                x={FRAME_X}
                y={FRAME_Y}
                width={FRAME_WIDTH}
                height={FRAME_HEIGHT}
                rx={CORNER_RADIUS}
                ry={CORNER_RADIUS}
                fill="#000000"
              />
            </Mask>
          </Defs>

          {/* Dimmed Mask outside the frame */}
          <Rect
            width={SCREEN_WIDTH}
            height={SCREEN_HEIGHT}
            fill="rgba(0, 0, 0, 0.42)"
            mask="url(#scanCutoutMask)"
          />

          {/* 4 Corner Bracket Outlines in White */}
          <Path
            d={tlPath}
            stroke="#ffffff"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={trPath}
            stroke="#ffffff"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={blPath}
            stroke="#ffffff"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={brPath}
            stroke="#ffffff"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </Animated.View>

      {/* Top Header Bar (Animated Outward on Capture) */}
      <Animated.View
        style={[
          styles.topBar,
          { top: Math.max(insets.top, 16) + 4 },
          topBarAnimatedStyle,
        ]}
        pointerEvents={isCaptured ? 'none' : 'auto'}
      >
        {/* Screen Brightness Booster Toggle */}
        <Pressable
          style={styles.topIconButton}
          onPress={toggleBrightnessBoost}
          hitSlop={10}
          accessibilityLabel="Toggle Screen Brightness"
        >
          {isBrightnessBoosted ? (
            <Sun size={22} color="#fde047" strokeWidth={2.4} />
          ) : (
            <SunDim size={22} color="#ffffff" strokeWidth={2.2} />
          )}
        </Pressable>

        {/* Top-Right Close Button */}
        <Pressable
          style={styles.topIconButton}
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityLabel="Close Camera"
        >
          <X size={22} color="#ffffff" strokeWidth={2.4} />
        </Pressable>
      </Animated.View>

      {/* Bottom Controls Bar (Animated Outward on Capture) */}
      {!isCaptured && (
        <Animated.View
          style={[
            styles.bottomControls,
            { paddingBottom: Math.max(insets.bottom + 16, 28) },
            bottomControlsAnimatedStyle,
          ]}
        >
          {/* Gallery Picker (Transparent background) */}
          <Pressable
            style={styles.galleryButton}
            onPress={handlePickImage}
            accessibilityLabel="Open Gallery"
            hitSlop={14}
          >
            <ImageIcon size={34} color="#ffffff" strokeWidth={1.8} />
          </Pressable>

          {/* Circular Shutter Button */}
          <Pressable
            style={[
              styles.shutterButtonOuter,
              (!isCameraReady || isCapturing) && { opacity: 0.65 },
            ]}
            onPress={handleTakePhoto}
            disabled={!isCameraReady || isCapturing}
            accessibilityLabel="Capture Photo"
          >
            <View style={styles.shutterButtonInner}>
              {isCapturing ? (
                <ActivityIndicator color={Colors.light.primary} size="small" />
              ) : null}
            </View>
          </Pressable>

          {/* How To Button */}
          <Pressable
            style={styles.howToButton}
            onPress={openHowToSheet}
            accessibilityLabel="How To Guide"
            hitSlop={14}
          >
            <HelpCircle size={28} color="#ffffff" strokeWidth={2.2} />
            <Text style={styles.howToText}>How To</Text>
          </Pressable>
        </Animated.View>
      )}

      {/* Continue Button (Revealed after Capture & Expansion) */}
      {isCaptured && (
        <Animated.View
          style={[
            styles.continueContainer,
            {
              paddingBottom: Math.max(insets.bottom + 16, 28),
              opacity: continueBtnAnim,
              transform: [
                {
                  translateY: continueBtnAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [60, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Pressable
            style={styles.continueButton}
            onPress={handleContinue}
            accessibilityLabel="Continue to Skin Analysis"
          >
            <Text style={styles.continueButtonText}>Continue</Text>
            <ArrowRight size={20} color="#ffffff" strokeWidth={2.4} />
          </Pressable>
        </Animated.View>
      )}

      {/* How-To Bottom Sheet Modal (Routine-Style Slide) */}
      <BottomSheetModal
        ref={howToSheetRef}
        onChange={(index) => setIsHowToSheetOpen(index >= 0)}
        enableDynamicSizing
        enablePanDownToClose
        bottomInset={insets.bottom}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={[styles.sheetDragHandle, isDark ? { backgroundColor: '#3f3f46' } : { backgroundColor: '#d1d5db' }]}
        backgroundStyle={[
          styles.sheetBackground,
          { backgroundColor: isDark ? '#121212' : '#ffffff' }
        ]}
      >
        <BottomSheetView style={styles.sheetContent}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: isDark ? '#ffffff' : '#111827', textAlign: 'center' }]}>
              How to take a scan
            </Text>
            <Text style={[styles.sheetSubtitle, { color: isDark ? '#a1a1aa' : '#6b7280' }]}>
              Follow these quick tips for the clearest skin analysis.
            </Text>
          </View>

          <View style={styles.instructionList}>
            <View style={styles.instructionRow}>
              <View style={styles.instructionDot}>
                <Text style={styles.instructionNumber}>1</Text>
              </View>
              <Text style={[styles.instructionText, isDark ? styles.instructionTextDark : styles.instructionTextLight]}>
                Center your face inside the white brackets.
              </Text>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.instructionDot}>
                <Text style={styles.instructionNumber}>2</Text>
              </View>
              <Text style={[styles.instructionText, isDark ? styles.instructionTextDark : styles.instructionTextLight]}>
                Use bright, even lighting with no shadows.
              </Text>
            </View>

            <View style={styles.instructionRow}>
              <View style={styles.instructionDot}>
                <Text style={styles.instructionNumber}>3</Text>
              </View>
              <Text style={[styles.instructionText, isDark ? styles.instructionTextDark : styles.instructionTextLight]}>
                Keep a neutral face, no glasses or hats.
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.sheetGotItButton}
            onPress={() => howToSheetRef.current?.dismiss()}
          >
            <Text style={styles.sheetGotItText}>Got It!</Text>
          </Pressable>
        </BottomSheetView>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 50,
  },
  topIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scansLeftBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  scansLeftText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 28,
    zIndex: 50,
  },
  galleryButton: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  howToButton: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  howToText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  shutterButtonOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  shutterButtonInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  errorButton: {
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 100,
  },
  errorButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  sheetBackground: {
    backgroundColor: '#1c1924',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  sheetDragHandle: {
    backgroundColor: '#52525b',
    width: 44,
    height: 5,
    borderRadius: 3,
  },
  sheetContent: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  sheetHeader: {
    marginBottom: 18,
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: '#ffffff',
  },
  sheetSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
  },
  instructionList: {
    gap: 16,
    marginBottom: 24,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  instructionDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#937abd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructionNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  instructionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  instructionTextLight: {
    color: '#1f2937',
  },
  instructionTextDark: {
    color: '#e4e4e7',
  },
  sheetGotItButton: {
    backgroundColor: '#937abd',
    paddingVertical: 14,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGotItText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  continueContainer: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    zIndex: 60,
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.primary,
    paddingVertical: 18,
    borderRadius: 100,
    gap: 10,
    // Uplifted look (matches the daily-journal history day cards)
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 10,
  },
  continueButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
