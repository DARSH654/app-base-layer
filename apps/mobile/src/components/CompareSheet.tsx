import React, { useRef, useImperativeHandle, forwardRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  Image,
  PanResponder,
  GestureResponderEvent,
  PanResponderGestureState,
  TouchableOpacity,
  Animated,
  Share,
  Modal,
  Linking,
} from 'react-native';
import ActionSheet, { ActionSheetRef } from 'react-native-actions-sheet';
import { Text } from '@/components/AppText';
import { ArrowLeftRight, ChevronDown, Maximize2, Download, Share2, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { MOCK_SCANS } from '@/constants/mockScans';
import ZoomableImageModal from '@/components/ui/ZoomableImageModal';
import { useScanStore } from '@/store/scanStore';

export interface CompareSheetRef {
  present: (ids?: string[]) => void;
  dismiss: () => void;
}

export interface CompareSheetProps {
  isDark: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

const MIN_CARD_H = 240;
const MAX_CARD_H = 560;
const DEFAULT_CARD_H = 560;

export const CompareSheet = forwardRef<CompareSheetRef, CompareSheetProps>(
  ({ isDark, onOpen, onClose }, ref) => {
    const sheetRef = useRef<ActionSheetRef>(null);
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width: SCREEN_WIDTH } = useWindowDimensions();
    const primaryColor = isDark ? Colors.dark.primary : Colors.light.primary;

    // ── Top Toast State (slides in from right, swipeable, auto-dismisses in 3s) ──
    const [toastState, setToastState] = useState<{
      visible: boolean;
      message: string;
      type: 'downloading' | 'downloaded';
    }>({ visible: false, message: '', type: 'downloading' });
    const toastTranslateX = useRef(new Animated.Value(SCREEN_WIDTH)).current;
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const dismissToast = (toValue = SCREEN_WIDTH) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      Animated.timing(toastTranslateX, {
        toValue,
        duration: 240,
        useNativeDriver: true,
      }).start(() => {
        setToastState((prev) => ({ ...prev, visible: false }));
      });
    };

    const showToast = (message: string, type: 'downloading' | 'downloaded') => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToastState({ visible: true, message, type });
      toastTranslateX.setValue(SCREEN_WIDTH);
      Animated.spring(toastTranslateX, {
        toValue: 0,
        damping: 22,
        stiffness: 240,
        useNativeDriver: true,
      }).start();
      toastTimerRef.current = setTimeout(() => {
        dismissToast(SCREEN_WIDTH);
      }, 3000);
    };

    const toastPanResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, gs) => Math.abs(gs.dx) > 6,
        onPanResponderMove: (_e, gs) => {
          toastTranslateX.setValue(gs.dx);
        },
        onPanResponderRelease: (_e, gs) => {
          if (Math.abs(gs.dx) > 60 || Math.abs(gs.vx) > 0.4) {
            dismissToast(gs.dx >= 0 ? SCREEN_WIDTH : -SCREEN_WIDTH);
          } else {
            Animated.spring(toastTranslateX, {
              toValue: 0,
              useNativeDriver: true,
            }).start();
          }
        },
      })
    ).current;

    const [compareIds, setCompareIds] = useState<string[]>(['1', '2']);
    const [useCustomCompareIds, setUseCustomCompareIds] = useState(false);
    const [sliderPercentage, setSliderPercentage] = useState(50);
    const [containerWidth, setContainerWidth] = useState(Math.min(SCREEN_WIDTH, 600) - 60);
    const containerWidthRef = useRef(Math.min(SCREEN_WIDTH, 600) - 60);
    const containerPageXRef = useRef(30);
    const sliderBoxRef = useRef<View>(null);
    const [isSlidingCompare, setIsSlidingCompare] = useState(false);

    const [compareCardHeight, setCompareCardHeight] = useState(DEFAULT_CARD_H);
    const compareCardHeightRef = useRef(DEFAULT_CARD_H);
    compareCardHeightRef.current = compareCardHeight;
    const cardHeightAnim = useRef(new Animated.Value(DEFAULT_CARD_H)).current;
    const dragStartHeight = useRef(DEFAULT_CARD_H);
    const [isDraggingHandle, setIsDraggingHandle] = useState(false);

    const [modalVisible, setModalVisible] = useState(false);
    const [modalIndex, setModalIndex] = useState(0);

    const userSelectedPhoto = useScanStore((s) => s.selectedPhotoForHome);
    const generatedPhoto = useScanStore((s) => s.generatedPhotoUri);
    const savedPhotos = useScanStore((s) => s.savedPhotos);

    const allScans = [
      ...savedPhotos.map((p) => ({
        id: p.id,
        image: { uri: p.uri },
        uri: p.uri,
      })),
      ...MOCK_SCANS.map((m) => ({
        id: m.id,
        image: m.image,
        uri: null as string | null,
      })),
    ];

    const customBeforeScan = useCustomCompareIds
      ? allScans.find((s) => s.id === compareIds[0])
      : null;
    const customAfterScan = useCustomCompareIds
      ? allScans.find((s) => s.id === compareIds[1])
      : null;

    // Left (Before) & Right (After) image sources
    const beforeImageSource = useCustomCompareIds
      ? (customBeforeScan?.image || MOCK_SCANS[0]?.image || null)
      : (userSelectedPhoto ? { uri: userSelectedPhoto } : (MOCK_SCANS[0]?.image || null));
    const afterImageSource = useCustomCompareIds
      ? (customAfterScan?.image || MOCK_SCANS[1]?.image || beforeImageSource || null)
      : (generatedPhoto ? { uri: generatedPhoto } : (MOCK_SCANS[1]?.image || beforeImageSource || null));

    useImperativeHandle(ref, () => ({
      present: (ids?: string[]) => {
        if (Array.isArray(ids) && ids.length === 2) {
          setCompareIds(ids);
          setUseCustomCompareIds(true);
        } else {
          setUseCustomCompareIds(false);
        }
        setCompareCardHeight(MAX_CARD_H);
        compareCardHeightRef.current = MAX_CARD_H;
        cardHeightAnim.setValue(MAX_CARD_H);
        sheetRef.current?.show();
      },
      dismiss: () => sheetRef.current?.hide(),
    }));

    // Slider divider pan responder — works by tapping or dragging ANYWHERE inside the compare box
    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_evt, gs) => Math.abs(gs.dx) >= 2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          setIsSlidingCompare(true);
          const w = containerWidthRef.current || 1;
          const x = evt.nativeEvent.locationX;
          if (typeof x === 'number' && Number.isFinite(x)) {
            setSliderPercentage(Math.max(0, Math.min(100, (x / w) * 100)));
          }
          sliderBoxRef.current?.measureInWindow((winX) => {
            if (typeof winX === 'number' && Number.isFinite(winX)) {
              containerPageXRef.current = winX;
            }
          });
        },
        onPanResponderMove: (_evt, gs) => {
          const w = containerWidthRef.current || 1;
          const moveX = gs.moveX - containerPageXRef.current;
          const percentage = Math.max(0, Math.min(100, (moveX / w) * 100));
          setSliderPercentage(percentage);
        },
        onPanResponderRelease: () => setIsSlidingCompare(false),
        onPanResponderTerminate: () => setIsSlidingCompare(false),
      })
    ).current;

    // Height resize handle pan responder: dragging upwards (negative dy) increases size, dragging downwards (positive dy) decreases size
    const resizePanResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_evt, gs) => Math.abs(gs.dy) > 3,
        onPanResponderGrant: () => {
          setIsDraggingHandle(true);
          dragStartHeight.current = compareCardHeightRef.current;
        },
        onPanResponderMove: (_evt: GestureResponderEvent, gs: PanResponderGestureState) => {
          // Dragging upwards (-dy) increases height; dragging downwards (+dy) decreases height
          let newH = dragStartHeight.current - gs.dy;
          if (newH < MIN_CARD_H) newH = MIN_CARD_H;
          if (newH > MAX_CARD_H) newH = MAX_CARD_H;
          cardHeightAnim.setValue(newH);
        },
        onPanResponderRelease: (_evt, gs) => {
          setIsDraggingHandle(false);
          let finalH = dragStartHeight.current - gs.dy;
          if (finalH < MIN_CARD_H) finalH = MIN_CARD_H;
          if (finalH > MAX_CARD_H) finalH = MAX_CARD_H;
          compareCardHeightRef.current = finalH;
          setCompareCardHeight(finalH);
        },
        onPanResponderTerminate: () => {
          setIsDraggingHandle(false);
        },
      })
    ).current;

    return (
      <>
        <ActionSheet
          ref={sheetRef}
          isModal={true}
          gestureEnabled={!isDraggingHandle && !isSlidingCompare}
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
          <View style={[styles.sheetInner, { paddingBottom: 10 }]}>
            {/* Title Row — Exact copy of progress.tsx */}
            <View style={styles.compareTitleRow}>
              <Text style={[styles.sectionTitleOutside, { color: isDark ? '#ffffff' : '#000000' }]}>
                Compare Photo
              </Text>
              <Pressable
                onPress={() => {
                  sheetRef.current?.hide();
                  router.push({
                    pathname: '/select-scans',
                    params: { selectedIds: JSON.stringify(compareIds) },
                  });
                }}
                style={({ pressed }) => [
                  styles.selectScanBtn,
                  {
                    backgroundColor: pressed
                      ? (isDark ? '#27272a' : '#f0f0f2')
                      : (isDark ? '#18181b' : '#ffffff'),
                    borderColor: isDark ? '#27272a' : '#e5e7eb',
                  },
                ]}
              >
                <Text style={[styles.selectScanText, { color: isDark ? '#ffffff' : '#000000' }]}>
                  Select Photo
                </Text>
                <ChevronDown size={16} color={isDark ? '#ffffff' : '#000000'} strokeWidth={3.5} />
              </Pressable>
            </View>

            {/* Exact card structure & styling from progress.tsx */}
            <View
              style={[
                styles.card,
                styles.compareCard,
                {
                  backgroundColor: isDark ? '#18181b' : '#ffffff',
                  borderColor: isDark ? '#27272a' : '#e5e7eb',
                },
              ]}
            >
              {/* Drag handle pill to resize height (Stretcher at TOP of card) */}
              <View
                style={styles.dragHandleRow}
                hitSlop={{ top: 20, bottom: 20, left: 40, right: 40 }}
                {...resizePanResponder.panHandlers}
              >
                <View
                  style={[
                    styles.dragHandlePill,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)' },
                    isDraggingHandle && {
                      width: 48,
                      backgroundColor: isDark ? '#ffffff' : '#71717a',
                    },
                  ]}
                />
              </View>

              {/* Interactive slider image comparison — touch/drag anywhere in box */}
              <Animated.View
                ref={sliderBoxRef}
                style={[styles.sliderContainer, { height: cardHeightAnim }]}
                onLayout={(e) => {
                  const w = e.nativeEvent.layout.width;
                  containerWidthRef.current = w;
                  setContainerWidth(w);
                  sliderBoxRef.current?.measureInWindow((winX) => {
                    if (typeof winX === 'number' && Number.isFinite(winX)) {
                      containerPageXRef.current = winX;
                    }
                  });
                }}
                {...panResponder.panHandlers}
              >
                {/* After Image (Right / Background) */}
                {afterImageSource ? (
                  <Image source={afterImageSource} style={styles.sliderImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.sliderImage, { backgroundColor: isDark ? '#27272a' : '#e4e4e7' }]} />
                )}

                {/* Before Image (Left / Overlay clipped by width) */}
                <View pointerEvents="none" style={[styles.beforeImageWrapper, { width: `${sliderPercentage}%` }]}>
                  {beforeImageSource ? (
                    <Image
                      source={beforeImageSource}
                      style={[styles.sliderImage, { width: containerWidth }]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.sliderImage,
                        { width: containerWidth, backgroundColor: isDark ? '#1f1f23' : '#d4d4d8' },
                      ]}
                    />
                  )}
                </View>

                {/* Draggable slider line + purple center handle */}
                <View
                  pointerEvents="none"
                  style={[styles.sliderLine, { left: `${sliderPercentage}%` }]}
                >
                  <View style={styles.sliderHandle}>
                    <ArrowLeftRight size={14} color="#ffffff" strokeWidth={2.5} />
                  </View>
                </View>

                {/* Maximize button */}
                <TouchableOpacity
                  style={styles.maximizeBtn}
                  onPress={() => {
                    setModalIndex(0);
                    setModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Maximize2 size={14} color="#ffffff" strokeWidth={2.5} />
                </TouchableOpacity>
              </Animated.View>
            </View>

            {/* Bottom Action Buttons: Download & Share (Outside Image Card) */}
            <View style={[styles.actionsRow, { marginTop: 14 }]}>
              <TouchableOpacity
                activeOpacity={0.82}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: isDark ? '#27272a' : '#ffffff',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: isDark ? 0.3 : 0.08,
                    shadowRadius: 8,
                    elevation: 4,
                  },
                ]}
                onPress={async () => {
                  const photoUri = (useCustomCompareIds ? customAfterScan?.uri : null) || generatedPhoto;
                  if (!photoUri) {
                    showToast('Select an image to download', 'downloading');
                    return;
                  }
                  const perm = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
                  const isAllowed = perm.status === 'granted' || (perm as any).accessPrivileges === 'limited';
                  if (!isAllowed) {
                    if (!perm.canAskAgain) {
                      Linking.openSettings();
                    } else {
                      showToast('Gallery permission is required', 'downloading');
                    }
                    return;
                  }
                  showToast('Downloading started...', 'downloading');
                  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
                  if (!baseDir) {
                    showToast('Failed to save photo', 'downloading');
                    return;
                  }
                  const dest = `${baseDir}Glamly_${Date.now()}.jpg`;
                  let saveUri = dest;
                  try {
                    const normalizedUri = photoUri.startsWith('/') ? `file://${photoUri}` : photoUri;
                    if (normalizedUri.startsWith('http://') || normalizedUri.startsWith('https://')) {
                      const dl = await FileSystem.downloadAsync(normalizedUri, dest);
                      if (dl.status < 200 || dl.status >= 300) {
                        throw new Error(`HTTP ${dl.status}`);
                      }
                    } else if (normalizedUri.startsWith('data:image/')) {
                      const base64Data = normalizedUri.split(',')[1] || '';
                      if (!base64Data) throw new Error('Empty base64 image');
                      await FileSystem.writeAsStringAsync(dest, base64Data, {
                        encoding: FileSystem.EncodingType.Base64,
                      });
                    } else {
                      try {
                        await FileSystem.copyAsync({ from: normalizedUri, to: dest });
                      } catch {
                        saveUri = normalizedUri;
                      }
                    }
                    try {
                      await MediaLibrary.saveToLibraryAsync(saveUri);
                    } catch {
                      await MediaLibrary.createAssetAsync(saveUri);
                    }
                    showToast('Photo saved to your gallery', 'downloaded');
                  } catch (err) {
                    console.warn('[CompareSheet] Save photo failed:', err);
                    showToast('Failed to save photo', 'downloading');
                  } finally {
                    if (saveUri === dest) {
                      FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
                    }
                  }
                }}
              >
                <Download size={18} color={isDark ? '#ffffff' : '#111827'} strokeWidth={2.2} />
                <Text style={[styles.actionBtnText, { color: isDark ? '#ffffff' : '#111827' }]}>
                  Download
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.82}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: primaryColor,
                    shadowColor: primaryColor,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.28,
                    shadowRadius: 8,
                    elevation: 4,
                  },
                ]}
                onPress={async () => {
                  if (!generatedPhoto) {
                    showToast('Select an image to share', 'downloading');
                    return;
                  }
                  try {
                    const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
                    let shareUri = generatedPhoto;
                    if (baseDir) {
                      const dest = `${baseDir}Glamly_Share_${Date.now()}.jpg`;
                      if (generatedPhoto.startsWith('http://') || generatedPhoto.startsWith('https://')) {
                        await FileSystem.downloadAsync(generatedPhoto, dest);
                        shareUri = dest;
                      } else if (generatedPhoto.startsWith('file://')) {
                        await FileSystem.copyAsync({ from: generatedPhoto, to: dest });
                        shareUri = dest;
                      }
                    }

                    const canShareFile = await Sharing.isAvailableAsync();
                    if (canShareFile && shareUri) {
                      await Sharing.shareAsync(shareUri, {
                        mimeType: 'image/jpeg',
                        dialogTitle: 'Check out my Glamly AI look!',
                        UTI: 'public.jpeg',
                      });
                    } else {
                      await Share.share({
                        url: shareUri || undefined,
                        message: 'Check out my Glamly AI look!',
                      });
                    }
                  } catch {
                    // User cancelled or share unavailable
                  }
                }}
              >
                <Share2 size={18} color="#ffffff" strokeWidth={2.2} />
                <Text style={[styles.actionBtnText, { color: '#ffffff' }]}>
                  Share
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ActionSheet>

        {/* Top Swipeable & Auto-Dismissing Toast Notification (Rendered above ActionSheet) */}
        <Modal
          visible={toastState.visible}
          transparent
          statusBarTranslucent
          animationType="none"
          onRequestClose={() => dismissToast(SCREEN_WIDTH)}
        >
          <View pointerEvents="box-none" style={{ flex: 1 }}>
            <Animated.View
              {...toastPanResponder.panHandlers}
              style={[
                styles.toastContainer,
                {
                  top: insets.top + 12,
                  backgroundColor: isDark ? '#18181b' : '#ffffff',
                  borderColor: isDark ? '#27272a' : '#e5e7eb',
                  transform: [{ translateX: toastTranslateX }],
                },
              ]}
            >
              <View style={[styles.toastIconCircle, { backgroundColor: primaryColor }]}>
                {toastState.type === 'downloaded' ? (
                  <Check size={16} color="#ffffff" strokeWidth={3.5} />
                ) : (
                  <Download size={16} color="#ffffff" strokeWidth={2.8} />
                )}
              </View>
              <Text style={[styles.toastText, { color: isDark ? '#ffffff' : '#111827' }]}>
                {toastState.message}
              </Text>
            </Animated.View>
          </View>
        </Modal>

        {/* Fullscreen Zoomable Modal */}
        <ZoomableImageModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          imageSource={modalIndex === 0 ? beforeImageSource : afterImageSource}
          isDark={isDark}
          hasPrevious={modalIndex === 1}
          hasNext={modalIndex === 0}
          onPrevious={() => setModalIndex(0)}
          onNext={() => setModalIndex(1)}
        />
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
  sheetInner: {
    width: '100%',
  },
  compareTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 12,
  },
  sectionTitleOutside: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  selectScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  selectScanText: {
    fontSize: 15,
    fontWeight: '700',
  },
  card: {
    marginHorizontal: 20,
    borderRadius: 22,
    padding: 10,
    borderWidth: 1,
    marginTop: 12,
    marginBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  compareCard: {
    padding: 10,
    paddingTop: 4,
    paddingBottom: 10,
  },
  sliderContainer: {
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#3f3f46',
  },
  dragHandleRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
    paddingBottom: 8,
    paddingHorizontal: 60,
    alignSelf: 'center',
    width: '100%',
  },
  dragHandlePill: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  maximizeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderImage: {
    height: '100%',
  },
  beforeImageWrapper: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  sliderLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -1,
  },
  sliderHandle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#937abd', // Exact tab purple
    borderWidth: 2,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  labelBadge: {
    position: 'absolute',
    bottom: 12,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  labelBefore: {
    left: 12,
  },
  labelAfter: {
    right: 12,
  },
  labelText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    marginHorizontal: 20,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  toastContainer: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  toastIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  toastText: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
});
