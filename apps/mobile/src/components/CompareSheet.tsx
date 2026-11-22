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
} from 'react-native';
import ActionSheet, { ActionSheetRef } from 'react-native-actions-sheet';
import { Text } from '@/components/AppText';
import { ArrowLeftRight, ChevronDown, Maximize2 } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { MOCK_SCANS } from '@/constants/mockScans';
import ZoomableImageModal from '@/components/ui/ZoomableImageModal';
import { useScanStore } from '@/store/scanStore';

export interface CompareSheetRef {
  present: () => void;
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
    const { width: SCREEN_WIDTH } = useWindowDimensions();

    const [compareIds, setCompareIds] = useState<string[]>(['1', '2']);
    const [sliderPercentage, setSliderPercentage] = useState(50);
    const [containerWidth, setContainerWidth] = useState(Math.min(SCREEN_WIDTH, 600) - 60);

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

    // Left (Before): Uploaded photo; Right (After): Generated photo
    const beforeImageSource = userSelectedPhoto
      ? { uri: userSelectedPhoto }
      : (MOCK_SCANS[0]?.image || null);
    const afterImageSource = generatedPhoto
      ? { uri: generatedPhoto }
      : (MOCK_SCANS[1]?.image || beforeImageSource || null);

    useImperativeHandle(ref, () => ({
      present: () => {
        setCompareCardHeight(MAX_CARD_H);
        compareCardHeightRef.current = MAX_CARD_H;
        cardHeightAnim.setValue(MAX_CARD_H);
        sheetRef.current?.show();
      },
      dismiss: () => sheetRef.current?.hide(),
    }));

    // Slider divider pan responder
    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_evt, gs) => {
          const moveX = gs.moveX - 30;
          const percentage = Math.max(0, Math.min(100, (moveX / containerWidth) * 100));
          setSliderPercentage(percentage);
        },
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
          gestureEnabled={!isDraggingHandle}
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
                Compare Photos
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
                  Select Photos
                </Text>
                <ChevronDown size={16} color={isDark ? '#ffffff' : '#000000'} />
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

              {/* Interactive slider image comparison */}
              <Animated.View
                style={[styles.sliderContainer, { height: cardHeightAnim }]}
                onLayout={(e) => {
                  setContainerWidth(e.nativeEvent.layout.width);
                }}
              >
                {/* After Image (Right / Background) */}
                {afterImageSource ? (
                  <Image source={afterImageSource} style={styles.sliderImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.sliderImage, { backgroundColor: isDark ? '#27272a' : '#e4e4e7' }]} />
                )}

                {/* Before Image (Left / Overlay clipped by width) */}
                <View style={[styles.beforeImageWrapper, { width: `${sliderPercentage}%` }]}>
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
                  style={[styles.sliderLine, { left: `${sliderPercentage}%` }]}
                  {...panResponder.panHandlers}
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
          </View>
        </ActionSheet>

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
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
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
    fontSize: 13,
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
});
