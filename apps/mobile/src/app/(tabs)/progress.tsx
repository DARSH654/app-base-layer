import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  ScrollView, 
  Pressable, 
  useWindowDimensions,
  Image, 
  Modal,
  Animated,
  PanResponder,
  GestureResponderEvent,
  PanResponderGestureState,
  TouchableOpacity,
  TextInput,
  Alert,
  Dimensions,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import Header from '@/components/layout/Header';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { 
  ArrowLeftRight,
  ChevronDown,
  Maximize2,
  X,
} from 'lucide-react-native';
import ZoomableImageModal from '@/components/ui/ZoomableImageModal';
import { MOCK_SCANS } from '@/constants/mockScans';
import { useScanStore } from '@/store/scanStore';

export default function ProgressScreen() {
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();

  // Receive selected scan IDs from select-scans picker
  const params = useLocalSearchParams<{ compareScanIds?: string }>();
  const [compareIds, setCompareIds] = useState<string[]>(['1', '2']);

  // Refs for auto-scroll to compare section
  const mainScrollRef = useRef<ScrollView>(null);
  const compareSectionY = useRef<number>(0);

  useEffect(() => {
    if (params.compareScanIds) {
      try {
        const parsed = JSON.parse(params.compareScanIds);
        if (Array.isArray(parsed) && parsed.length === 2) {
          setCompareIds(parsed);
          // Slight delay so layout has completed before scrolling
          setTimeout(() => {
            mainScrollRef.current?.scrollTo({ y: compareSectionY.current, animated: true });
          }, 200);
        }
      } catch {}
    }
  }, [params.compareScanIds]);

  const savedPhotos = useScanStore((s) => s.savedPhotos);
  const allScans = [
    ...savedPhotos.map((p) => ({
      id: p.id,
      date: p.date,
      timestamp: p.timestamp,
      score: 85,
      skinType: 'Normal',
      image: { uri: p.uri },
      status: 'Healthy',
    })),
    ...MOCK_SCANS,
  ];

  // Resolve scan objects from IDs safely
  const beforeScan = allScans.find((s) => s.id === compareIds[0]) ?? allScans[0] ?? {
    id: 'placeholder_1',
    date: 'Today',
    image: null,
    score: 80,
    status: 'Healthy',
  };
  const afterScan  = allScans.find((s) => s.id === compareIds[1]) ?? allScans[1] ?? beforeScan;

  // Fullscreen modal state & which image (0=before, 1=after)
  const [modalVisible, setModalVisible] = useState(false);
  const [modalIndex, setModalIndex] = useState(0);

  // Hide chrome (X + chevrons) when user holds the image
  const [chromeVisible, setChromeVisible] = useState(true);

  // Ref to track active index reliably inside panResponder callbacks
  const modalIndexRef = useRef(0);

  const switchImage = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx > 1) return;
    modalIndexRef.current = targetIdx;
    setModalIndex(targetIdx);
  };

  // Reset chrome when modal opens/closes
  useEffect(() => {
    if (modalVisible) {
      modalIndexRef.current = modalIndex;
      setChromeVisible(true);
    }
  }, [modalVisible]);

  // PanResponder handling hold-to-hide UI and direct swipe between images
  const modalImagePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        setChromeVisible(false);
      },

      onPanResponderMove: () => {},

      onPanResponderRelease: (_evt, gs) => {
        setChromeVisible(true);
        const currentIdx = modalIndexRef.current;

        if (gs.dx < -40 && currentIdx < 1) {
          switchImage(1); // Swipe left -> After
        } else if (gs.dx > 40 && currentIdx > 0) {
          switchImage(0); // Swipe right -> Before
        }
      },
    })
  ).current;


  // Before/After comparison slider position (percentage 0 to 100)
  const [sliderPercentage, setSliderPercentage] = useState<number>(50);
  const [containerWidth, setContainerWidth] = useState<number>(SCREEN_WIDTH - 40);
  // Track navigation lock to prevent double-clicks from opening screen twice
  const isNavigating = useRef(false);

  // Modal scans array for chevron navigation
  const modalScans = [beforeScan, afterScan];

  // Setup PanResponder for Before/After horizontal Slider
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (evt: GestureResponderEvent, gestureState: PanResponderGestureState) => {
        const touchX = gestureState.moveX - 20; // Subtract padding/margin of card
        let percentage = (touchX / containerWidth) * 100;
        if (percentage < 0) percentage = 0;
        if (percentage > 100) percentage = 100;
        setSliderPercentage(percentage);
      },
    })
  ).current;

  // ── Drag-to-resize compare card ──
  const MIN_CARD_H = 220;
  const MAX_CARD_H = 450;
  const [compareCardHeight, setCompareCardHeight] = useState(220);
  const [isScrollEnabled, setIsScrollEnabled] = useState(true);
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);
  const compareCardHeightRef = useRef(220);
  const dragStartHeight = useRef(220);

  // Keep ref synchronized with state to prevent stale values
  useEffect(() => {
    compareCardHeightRef.current = compareCardHeight;
  }, [compareCardHeight]);

  const resizePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,

      onPanResponderGrant: () => {
        setIsScrollEnabled(false);
        setIsDraggingHandle(true);
        dragStartHeight.current = compareCardHeightRef.current;
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gs: PanResponderGestureState) => {
        let newH = dragStartHeight.current + gs.dy;
        if (newH < MIN_CARD_H) newH = MIN_CARD_H;
        if (newH > MAX_CARD_H) newH = MAX_CARD_H;
        setCompareCardHeight(newH);
      },
      onPanResponderRelease: () => {
        setIsScrollEnabled(true);
        setIsDraggingHandle(false);
      },
      onPanResponderTerminate: () => {
        setIsScrollEnabled(true);
        setIsDraggingHandle(false);
      },
    })
  ).current;


  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header title="Progress Reports" />

      {/* ── Fullscreen Scan Modal — Billion-Dollar Viewport-Contained & Zoomable ── */}
      <ZoomableImageModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        imageSource={modalScans[modalIndex].image}
        isDark={isDark}
        badgeLabel={modalIndex === 0 ? `Before (${beforeScan.date})` : `After (${afterScan.date})`}
        hasPrevious={modalIndex === 1}
        hasNext={modalIndex === 0}
        onPrevious={() => switchImage(0)}
        onNext={() => switchImage(1)}
      />

      <ScrollView 
        ref={mainScrollRef}
        scrollEnabled={isScrollEnabled}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* Scan Comparison Section */}
        {/* Title is outside on top of card */}
        <View
          style={styles.compareTitleRow}
          onLayout={(e) => { compareSectionY.current = e.nativeEvent.layout.y; }}
        >
          <Text style={[styles.sectionTitleOutside, { color: colors.text }]}>Compare Photos</Text>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/select-scans',
                params: { selectedIds: JSON.stringify(compareIds) },
              })
            }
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
            <Text style={[styles.selectScanText, { color: colors.text }]}>Select Photos</Text>
            <ChevronDown size={16} color={colors.text} />
          </Pressable>
        </View>

        <View style={[
          styles.card,
          styles.compareCard,
          { 
            backgroundColor: isDark ? '#18181b' : '#ffffff',
            borderColor: isDark ? '#27272a' : '#e5e7eb',
          }
        ]}>
          {/* Interactive slider image comparison */}
          <View 
            style={[styles.sliderContainer, { height: compareCardHeight }]}
            onLayout={(e) => {
              setContainerWidth(e.nativeEvent.layout.width);
            }}
          >
            {/* After Image (Background) — the second selected scan */}
            <Image 
              source={afterScan.image} 
              style={styles.sliderImage}
              resizeMode="cover"
            />
            
            {/* Before Image (Overlay clipped by width) — the first selected scan */}
            <View style={[styles.beforeImageWrapper, { width: `${sliderPercentage}%` }]}>
              <Image 
                source={beforeScan.image} 
                style={[styles.sliderImage, { width: containerWidth }]}
                resizeMode="cover"
              />
            </View>

            {/* Labels overlay — real dates from selected scans */}
            <View style={[styles.labelBadge, styles.labelBefore, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
              <Text style={styles.labelText}>Before ({beforeScan.date})</Text>
            </View>
            <View style={[styles.labelBadge, styles.labelAfter, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
              <Text style={styles.labelText}>After ({afterScan.date})</Text>
            </View>

            {/* Draggable horizontal slider line + handle */}
            <View 
              style={[styles.sliderLine, { left: `${sliderPercentage}%` }]}
              {...panResponder.panHandlers}
            >
              <View style={styles.sliderHandle}>
                <ArrowLeftRight size={14} color="#ffffff" strokeWidth={2.5} />
              </View>
            </View>

            {/* Maximize button — top-right corner */}
            <TouchableOpacity
              style={styles.maximizeBtn}
              onPress={() => { setModalIndex(0); setModalVisible(true); }}
              activeOpacity={0.8}
            >
              <Maximize2 size={14} color="#ffffff" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          {/* Drag handle — hold and drag down/up to resize height */}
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
                }
              ]} 
            />
          </View>
        </View>
      </ScrollView>




    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  card: {
    marginHorizontal: 20,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    marginTop: 12,
    marginBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  insightTitleRow: {
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 4,
  },
  chatTitleWithChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chevronToggleBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  chatCardsList: {
    gap: 10,
    marginTop: 12,
  },
  chatHistoryCard: {
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 22,
    marginTop: 0,
    justifyContent: 'center',
  },
  chatCardSingleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chatCardBigTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    flex: 1,
  },
  pinnedIndicator: {
    padding: 2,
  },
  chatSubCard: {
    padding: 10,
    marginTop: 8,
  },
  chatInnerCard: {
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  insightIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightTextContent: {
    flex: 1,
    paddingRight: 6,
  },
  insightArrowContainer: {
    alignSelf: 'flex-start',
    marginTop: -2,
  },
  insightCardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  insightCardSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  insightDescription: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  compareTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 18,
  },
  sectionTitleOutside: {
    fontSize: 20,             // Increased font size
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
  compareCard: {
    padding: 10,
    paddingBottom: 2,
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
    paddingTop: 6,
    paddingBottom: 2,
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
    backgroundColor: '#937abd',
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
  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 8,
  },
  reportsList: {
    paddingHorizontal: 20,
    gap: 10,
  },
  reportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  reportIconBg: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportContent: {
    flex: 1,
    marginLeft: 12,
    marginRight: 6,
  },
  reportTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  reportDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  reportMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  reportDate: {
    fontSize: 9,
    fontWeight: '600',
  },
  // ── Fullscreen Modal Styles (blurred overlay) ──
  modalFullscreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Wrapper that holds image + X button + chevrons together
  // No overflow:hidden so chevrons can peek outside
  modalCardWrapper: {
    position: 'relative',
    width: '78%',
    // height auto from aspectRatio on image container
  },
  modalCloseBtn: {
    position: 'absolute',
    top: -18,
    right: -18,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(30,30,30,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  modalImageContainer: {
    // Portrait ratio: 9:16 — always portrait regardless of image orientation
    width: '100%',
    aspectRatio: 9 / 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  // Chevron buttons — positioned on the CARD WRAPPER, half inside half outside
  modalChevronBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -26,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(20,20,20,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    zIndex: 10,
  },
  // Left chevron: 50% hangs outside the left edge
  modalChevronLeft: {
    left: -26,
  },
  // Right chevron: 50% hangs outside the right edge
  modalChevronRight: {
    right: -26,
  },
  // Bottom-left rounded pill inside modal image container
  modalDatePillBottomLeft: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  modalDatePillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },

  /* ── Chat Actions Long-Press Menu Modal Styles (Matching Daily Journal) ── */
  chatMenuOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  chatMenuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  chatMenuCard: {
    position: 'absolute',
    minWidth: 155,
    maxWidth: 195,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 0,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 8,
  },
  chatMenuCardLight: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
  },
  chatMenuCardDark: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
  },
  chatMenuItemsWrapper: {
    paddingVertical: 2,
  },
  chatMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  chatMenuItemText: {
    fontSize: 14,
    fontWeight: '700',
  },

  /* ── Delete Chat Modal Styles (Identical to Profile Delete Account) ── */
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
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalDescription: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 22,
  },
  modalDescLight: {
    color: '#4b5563',
  },
  modalDescDark: {
    color: '#a1a1aa',
  },
  deleteInstruction: {
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  deleteInstructionLight: {
    color: '#374151',
  },
  deleteInstructionDark: {
    color: '#e4e4e7',
  },
  deleteInput: {
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    fontSize: 14,
    height: 48,
    textAlign: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  deleteInputLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    color: '#111827',
  },
  deleteInputDark: {
    backgroundColor: '#1c1c20',
    borderWidth: 1,
    borderColor: '#2b2b30',
    color: '#ffffff',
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
    fontWeight: '700',
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  textLight: {
    color: '#111827',
  },
  textDark: {
    color: '#ffffff',
  },
});
