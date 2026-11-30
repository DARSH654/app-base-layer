import React, { useRef, useState, useCallback } from 'react';
import { StyleSheet, View, Pressable, Image, useWindowDimensions, BackHandler } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingStore } from '@/store/onboardingStore';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import ConnectingDots from '@/components/ConnectingDots';
import { scale, verticalScale, moderateScale } from 'react-native-size-matters';
import { LinearGradient } from 'expo-linear-gradient';
import MasonryMarquee from '@/components/MasonryMarquee';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Branding colors:
const primaryColor = '#937abd';

const SPRING_CONFIG = {
  damping: 26,
  stiffness: 240,
  mass: 0.9,
  overshootClamping: true,
};

export default function OnboardingFlow() {
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';
  const bgColor = isDark ? '#09090b' : '#f8fafc';
  const titleColor = isDark ? '#ffffff' : '#1a1a1a';
  const subtitleColor = isDark ? '#a1a1aa' : '#6b6b6b';
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);
  const isCompletingRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const scrollX = useSharedValue(0);
  const currentIndexSV = useSharedValue(0);
  const dragStartX = useSharedValue(0);

  const goToIndex = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(2, index));
      currentIndexSV.value = clamped;
      setActiveIndex(clamped);
      scrollX.value = withSpring(clamped * SCREEN_WIDTH, SPRING_CONFIG);
    },
    [SCREEN_WIDTH, currentIndexSV, scrollX]
  );

  // Prevent hardware back button from exiting app or jumping into invalid states during onboarding
  React.useEffect(() => {
    const onBackPress = () => {
      if (activeIndex > 0) {
        goToIndex(activeIndex - 1);
        return true;
      }
      return false; // Let OS handle it on first screen
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [activeIndex, goToIndex]);

  const slides = useRef([
    {
      id: '1',
      title: 'What Does Your Best Look Like?',
      subtitle: 'Bare face to studio-grade glam in one tap.',
      cta: 'Find My Best Look',
      image: require('../../../assets/images/onboarding1.png'),
    },
    {
      id: '2',
      title: 'Your Next Obsession Is In Here.',
      subtitle: '40k+ women already found theirs.',
      cta: 'I Want This Now',
      hasMarquee: true,
    },
    {
      id: '3',
      title: 'Try Any Look On Your Face.',
      subtitle: 'Upload one selfie and see your glow in seconds.',
      cta: "Let's Do This Now",
      image: require('../../../assets/images/onboarding3.png'),
    },
  ]).current;

  const panGesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-20, 20])
    .onStart(() => {
      'worklet';
      dragStartX.value = scrollX.value;
    })
    .onUpdate((e) => {
      'worklet';
      const maxScroll = SCREEN_WIDTH * (slides.length - 1);
      const next = dragStartX.value - e.translationX;
      scrollX.value = Math.max(0, Math.min(maxScroll, next));
    })
    .onEnd((e) => {
      'worklet';
      const curr = currentIndexSV.value;
      const distThreshold = SCREEN_WIDTH * 0.1; // 10% drag (~36px) is enough to switch
      const velThreshold = 200; // Gentle flick also switches

      let target = curr;
      if (e.translationX < -distThreshold || e.velocityX < -velThreshold) {
        target = Math.min(slides.length - 1, curr + 1);
      } else if (e.translationX > distThreshold || e.velocityX > velThreshold) {
        target = Math.max(0, curr - 1);
      }

      currentIndexSV.value = target;
      scrollX.value = withSpring(target * SCREEN_WIDTH, SPRING_CONFIG);
      runOnJS(setActiveIndex)(target);
    });

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -scrollX.value }],
  }));

  const handleNext = () => {
    if (activeIndex < 2) {
      goToIndex(activeIndex + 1);
    } else {
      if (isCompletingRef.current) return;
      isCompletingRef.current = true;
      // Synchronous state flip + background disk write -> Stack.Protected transitions to (tabs) in 0ms
      completeOnboarding();
    }
  };

  return (
    <View style={styles.container}>
      {/* 1. Progress Indicator â€” animated ConnectingDots */}
      <View style={[styles.topHeader, { paddingTop: insets.top + verticalScale(14) }]}>
        <ConnectingDots
          count={3}
          scrollX={scrollX}
          itemWidth={SCREEN_WIDTH}
          isDark={false}
        />
      </View>

      {/* 2. Ultra-responsive Gesture Pager */}
      <GestureDetector gesture={panGesture}>
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
          <Animated.View
            style={[
              {
                flexDirection: 'row',
                width: SCREEN_WIDTH * slides.length,
                height: '100%',
              },
              trackAnimatedStyle,
            ]}
          >
            {slides.map((item) => (
              <View
                key={item.id}
                style={{ width: SCREEN_WIDTH, height: '100%', backgroundColor: bgColor, overflow: 'hidden' }}
              >
                {item.hasMarquee ? (
                  // Slide 2 — masonry marquee background + theme fade overlay
                  <View style={StyleSheet.absoluteFill}>
                    <MasonryMarquee />
                    <LinearGradient
                      colors={
                        isDark
                          ? ['transparent', 'rgba(9,9,11,0.7)', 'rgba(9,9,11,0.95)', '#09090b']
                          : ['transparent', 'rgba(245,245,247,0.7)', 'rgba(245,245,247,0.95)', '#f8fafc']
                      }
                      locations={[0, 0.45, 0.72, 1]}
                      style={styles.imageOverlay}
                    >
                      <Text style={[styles.imageSlideTitleText, { color: titleColor }]}>{item.title}</Text>
                      <Text textBreakStrategy="highQuality" style={[styles.imageSlideSubtitleText, { color: subtitleColor }]}>{item.subtitle}</Text>
                    </LinearGradient>
                  </View>
                ) : item.image ? (
                  // Slide with bottom-anchored portrait + theme background blend
                  <View style={StyleSheet.absoluteFill}>
                    <View style={styles.imageWrap}>
                      {(() => {
                        const imgKey = isDark
                          ? item.id === 1
                            ? 'onboarding-1-dark'
                            : item.id === 3
                              ? 'onboarding-3-dark'
                              : 'light-default'
                          : 'light-default';
                        console.log('[DebugLog][OnboardingImage]', { slideId: item.id, isDark, imgKey });
                        return (
                          <Image
                            source={
                              isDark
                                ? item.id === 1
                                  ? require('../../../assets/images/onboarding-1-dark.png')
                                  : item.id === 3
                                    ? require('../../../assets/images/onboarding-3-dark.png')
                                    : item.image
                                : item.image
                            }
                            style={styles.portraitImage}
                            resizeMode="contain"
                          />
                        );
                      })()}
                    </View>
                    <LinearGradient
                      colors={
                        isDark
                          ? ['transparent', 'rgba(9,9,11,0.6)', 'rgba(9,9,11,0.96)', '#09090b']
                          : ['transparent', 'rgba(245,245,247,0.6)', 'rgba(245,245,247,0.96)', '#f8fafc']
                      }
                      locations={[0, 0.35, 0.68, 1]}
                      style={styles.imageOverlay}
                    >
                      <Text style={[styles.imageSlideTitleText, { color: titleColor }]}>{item.title}</Text>
                      <Text textBreakStrategy="highQuality" style={[styles.imageSlideSubtitleText, { color: subtitleColor }]}>{item.subtitle}</Text>
                    </LinearGradient>
                  </View>
                ) : (
                  // Plain text slide
                  <View style={styles.content}>
                    <Text style={[styles.slideTitle, { color: titleColor }]}>{item.title}</Text>
                    <Text style={[styles.slideSubtitle, { color: subtitleColor }]}>{item.subtitle}</Text>
                  </View>
                )}
              </View>
            ))}
          </Animated.View>
        </View>
      </GestureDetector>

      {/* 3. Bottom gradient + CTA button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) + verticalScale(14) }]}>
        <Pressable
          style={({ pressed }) => [styles.ctaButton, pressed && styles.ctaButtonPressed]}
          onPress={handleNext}
        >
          <Text style={styles.ctaText}>{slides[activeIndex].cta}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
    paddingBottom: verticalScale(10),
  },
  content: {
    flex: 1,
    paddingHorizontal: scale(28),
    paddingTop: verticalScale(32),
    justifyContent: 'flex-start',
  },
  slideTitle: {
    color: '#1a1a1a',
    fontFamily: 'Montserrat_700Bold',
    fontSize: moderateScale(28, 0.4),
    fontWeight: '600',
    lineHeight: moderateScale(36, 0.4),
    textAlign: 'center',
    marginBottom: verticalScale(12),
  },
  slideSubtitle: {
    color: '#6b6b6b',
    fontSize: moderateScale(16, 0.4),
    fontWeight: '600',
    lineHeight: moderateScale(24, 0.4),
    textAlign: 'center',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: verticalScale(70),
    left: 0,
    right: 0,
    height: verticalScale(80),
    zIndex: 1,
  },
  imageWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  portraitImage: {
    width: '100%',
    height: '100%',
    maxHeight: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '42%',
    paddingHorizontal: scale(28),
    paddingBottom: verticalScale(110),
    justifyContent: 'flex-end',
  },
  imageSlideTitleText: {
    color: '#1a1a1a',
    fontFamily: 'Montserrat_700Bold',
    fontSize: moderateScale(28, 0.4),
    fontWeight: '600',
    lineHeight: moderateScale(36, 0.4),
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  imageSlideSubtitleText: {
    color: '#6b6b6b',
    fontSize: moderateScale(14.5, 0.4),
    fontWeight: '600',
    textAlign: 'center',
    paddingBottom: 2,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: scale(28),
    zIndex: 2,
  },
  ctaButton: {
    backgroundColor: primaryColor,
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  ctaButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  ctaText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});

