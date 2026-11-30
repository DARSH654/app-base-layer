import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Image as RNImage,
  useWindowDimensions,
  Animated,
  Easing,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { Text } from '@/components/AppText';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { FlashList } from '@shopify/flash-list';
import { FavoriteToast } from '@/components/FavoriteToast';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Check, ArrowRight, Zap, Star, Search } from 'lucide-react-native';
import Svg, { Circle, Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Colors } from '@/constants/theme';
import { useScanStore } from '@/store/scanStore';
import { maybeRequestReviewForFreeScroll } from '@/utils/storeReview';
import { useFavoritesStore } from '@/store/favoritesStore';
import { globalScanSheetRef, setTabBarVisibleRef, subscribeTabBarVisibility } from '@/utils/globalRefs';
import { useRouter, useFocusEffect, useNavigation } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchMakeupStylesPage,
  getDeterministicCardHeight,
  getFreeCuratedStyles,
  MakeupStyleItem,
  PAGE_SIZE,
  TOTAL_STYLES_COUNT,
} from '@/services/makeupStylesService';
import { createSessionSeed } from '@/services/feedAlgorithm';

function ThickSpinner({ color, size = 40, strokeWidth = 4.5 }: { color: string; size?: number; strokeWidth?: number }) {
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 750,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeOpacity={0.18}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference * 0.72} ${circumference * 0.28}`}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

interface SkeletonItem {
  id: string;
  height: number;
}

const SKELETON_DATA: SkeletonItem[] = Array.from({ length: TOTAL_STYLES_COUNT }, (_, i) => ({
  id: `skeleton-${i}`,
  height: getDeterministicCardHeight(i),
}));

const SkeletonCard = React.memo(function SkeletonCard({
  height,
  isDark,
}: {
  height: number;
  isDark: boolean;
}) {
  return (
    <View
      style={[
        styles.styleCard,
        {
          height,
          backgroundColor: isDark ? '#1e1e24' : '#e5e7eb',
          borderColor: isDark ? '#27272a' : '#e4e4e7',
          borderWidth: 1,
        },
      ]}
    >
      <View
        style={[
          styles.skeletonPill,
          { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
        ]}
      />
    </View>
  );
});

interface StyleCardProps {
  item: MakeupStyleItem;
  isSelected: boolean;
  isFavorited: boolean;
  isDark: boolean;
  primaryColor: string;
  onPress: (item: MakeupStyleItem) => void;
  onToggleFavorite: (item: MakeupStyleItem) => void;
}

const StyleCard = React.memo(function StyleCard({
  item,
  isSelected,
  isFavorited,
  isDark,
  primaryColor,
  onPress,
  onToggleFavorite,
}: StyleCardProps) {
  const [retryCount, setRetryCount] = useState(0);

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.styleCard,
        {
          height: item.height,
          backgroundColor: isDark ? '#1e1e24' : '#e5e7eb',
          borderColor: isSelected ? primaryColor : isDark ? '#27272a' : '#e4e4e7',
          borderWidth: isSelected ? 2.5 : 1,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <Image
        source={typeof item.image === 'string' ? { uri: item.image } : item.image}
        style={styles.cardImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={`${item.id}-${retryCount}`}
        onError={() => {
          if (retryCount < 2) {
            setTimeout(() => setRetryCount((c) => c + 1), 600);
          }
        }}
      />
      {isSelected && (
        <View style={[styles.tickCircle, { backgroundColor: primaryColor }]}>
          <Check size={16} color="#ffffff" strokeWidth={3} />
        </View>
      )}
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          onToggleFavorite(item);
        }}
        hitSlop={8}
        style={styles.starBtn}
      >
        <Star
          size={24}
          color="#ffffff"
          fill={isFavorited ? primaryColor : 'transparent'}
          strokeWidth={2.2}
        />
      </Pressable>
      <View style={styles.styleNamePill}>
        <Text style={styles.styleNameText} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
    </Pressable>
  );
});

export default function HomeScreen() {
  React.useEffect(() => {
    console.log('[DebugLog][NavTiming] HomeScreen mounted', { ts: Date.now() });
  }, []);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();

  // Load saved local profile photo for top-right button
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (isInPaywallZoneRef.current && !isPro) {
        isTabBarHiddenRef.current = true;
        setTabBarVisibleRef.current?.(false);
      } else {
        isTabBarHiddenRef.current = false;
        setTabBarVisibleRef.current?.(true);
      }
      AsyncStorage.getItem('user_profile').then((stored) => {
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            if (parsed.avatarUri) setAvatarUri(parsed.avatarUri);
            else setAvatarUri(null);
          } catch {
            setAvatarUri(null);
          }
        }
      });
    }, [])
  );

  // ── Paginated Feed State ───────────────────────────────────────────────
  const [stylesList, setStylesList] = useState<MakeupStyleItem[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(0);
  const [hasMore, setHasMore] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isFetchingRef = useRef(false);
  const sessionSeedRef = useRef<number>(createSessionSeed());
  const feedListRef = useRef<any>(null);
  const skeletonListRef = useRef<any>(null);
  const isPro = useScanStore((s) => s.isPro);
  const userTokens = useScanStore((s) => s.userTokens);

  const loadInitial = useCallback(async (refresh = false, silent = false) => {
    if (!isPro) {
      setStylesList(getFreeCuratedStyles());
      setNextCursor(null);
      setHasMore(false);
      setIsInitialLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    if (refresh) {
      sessionSeedRef.current = createSessionSeed();
      if (!silent) setIsRefreshing(true);
    } else {
      setIsInitialLoading(true);
    }

    try {
      const page = await fetchMakeupStylesPage(0, PAGE_SIZE, sessionSeedRef.current);
      setStylesList(page.items);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } finally {
      isFetchingRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, [isPro]);

  const loadMore = useCallback(async () => {
    if (isFetchingRef.current || !hasMore || nextCursor === null) return;
    isFetchingRef.current = true;
    setIsLoadingMore(true);

    try {
      const page = await fetchMakeupStylesPage(nextCursor, PAGE_SIZE, sessionSeedRef.current);
      setStylesList((prev) => {
        if (page.items.length === 0) return prev;
        const existingIds = new Set(prev.map((item) => item.id));
        const uniqueNew = page.items.filter((item) => !existingIds.has(item.id));
        return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } finally {
      isFetchingRef.current = false;
      setIsLoadingMore(false);
    }
  }, [hasMore, nextCursor]);

  useEffect(() => {
    loadInitial(false);
  }, [loadInitial]);

  // YouTube-style Home tab re-tap: smoothly scroll back to top
  useEffect(() => {
    const unsubscribe = navigation.addListener('tabPress' as any, () => {
      if (!navigation.isFocused()) return;
      isTabBarHiddenRef.current = false;
      setTabBarVisibleRef.current?.(true);
      if (feedListRef.current?.scrollToOffset) {
        feedListRef.current.scrollToOffset({ offset: 0, animated: true });
      } else if (feedListRef.current?.scrollTo) {
        feedListRef.current.scrollTo({ y: 0, animated: true });
      }
      skeletonListRef.current?.scrollToOffset?.({ offset: 0, animated: true });
    });
    return unsubscribe;
  }, [navigation]);

  // YouTube-style scroll-to-hide bottom tab bar + paywall-zone hiding
  const lastScrollYRef = useRef(0);
  const isTabBarHiddenRef = useRef(false);
  const freeWrapperTopRef = useRef(0);
  const paywallGradientTopRef = useRef(0);
  const isInPaywallZoneRef = useRef(false);
  const paywallHideAnim = useRef(new Animated.Value(0)).current;

  const setInPaywallZone = useCallback(
    (inZone: boolean) => {
      if (isInPaywallZoneRef.current === inZone) return;
      isInPaywallZoneRef.current = inZone;
      Animated.timing(paywallHideAnim, {
        toValue: inZone ? 1 : 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      if (inZone) {
        isTabBarHiddenRef.current = true;
        setTabBarVisibleRef.current?.(false);
      }
    },
    [paywallHideAnim]
  );

  const handleFeedScroll = useCallback((event: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const currentY = contentOffset.y;

    if (!isPro) {
      const gradientAbsY = freeWrapperTopRef.current + paywallGradientTopRef.current;
      const viewportBottom = currentY + layoutMeasurement.height;
      const enteredPaywallZone =
        gradientAbsY > 0
          ? viewportBottom >= gradientAbsY + 36
          : contentSize.height > layoutMeasurement.height &&
            viewportBottom >= contentSize.height - 220;

      if (enteredPaywallZone) {
        setInPaywallZone(true);
        lastScrollYRef.current = currentY;
        return;
      }
      if (isInPaywallZoneRef.current) {
        setInPaywallZone(false);
      }
    }

    if (currentY <= 12) {
      if (isTabBarHiddenRef.current) {
        isTabBarHiddenRef.current = false;
        setTabBarVisibleRef.current?.(true);
      }
      lastScrollYRef.current = currentY;
      return;
    }
    const delta = currentY - lastScrollYRef.current;
    if (Math.abs(delta) > 10) {
      if (delta > 0 && currentY > 60 && !isTabBarHiddenRef.current) {
        isTabBarHiddenRef.current = true;
        setTabBarVisibleRef.current?.(false);
      } else if (delta < 0 && isTabBarHiddenRef.current) {
        isTabBarHiddenRef.current = false;
        setTabBarVisibleRef.current?.(true);
      }
      lastScrollYRef.current = currentY;
    }
  }, [isPro, setInPaywallZone]);

  // null = nothing selected by default; clicking a selected card unselects it
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const contentMaxWidth = Math.min(SCREEN_WIDTH, 960);
  const horizontalInset = Math.max(20, Math.floor((SCREEN_WIDTH - contentMaxWidth) / 2) + 20);
  // Subtract 4px because each masonry card wrapper applies paddingHorizontal: 4 for an 8px gap
  const listHorizontalPadding = Math.max(16, horizontalInset - 4);

  // ── Continue button entrance / exit + tab-bar-sync animation ───────────
  const btnAnim = useRef(new Animated.Value(0)).current;
  const tabBarShiftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const unsubscribe = subscribeTabBarVisibility((visible) => {
      Animated.timing(tabBarShiftAnim, {
        toValue: visible ? 0 : 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return unsubscribe;
  }, [tabBarShiftAnim]);

  useEffect(() => {
    if (selectedStyleId) {
      paywallHideAnim.setValue(0);
    }
    Animated.timing(btnAnim, {
      toValue: selectedStyleId ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [selectedStyleId, btnAnim, paywallHideAnim]);

  const btnAnimStyle = {
    opacity: Animated.multiply(
      btnAnim,
      paywallHideAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 0],
      })
    ),
    transform: [
      {
        translateY: Animated.add(
          Animated.add(
            btnAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [24, 0],
            }),
            tabBarShiftAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 76],
            })
          ),
          paywallHideAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 160],
          })
        ),
      },
    ],
  };

  const handleCardPress = useCallback((item: MakeupStyleItem) => {
    setSelectedStyleId((prev) => {
      const next = prev === item.id ? null : item.id;
      if (prev !== next) {
        useScanStore.getState().setSelectedPhotoForHome(null);
        useScanStore.getState().setGeneratedPhotoUri(null);
      }
      const selectedObj = next ? item : null;
      useScanStore
        .getState()
        .setSelectedStyle(selectedObj ? selectedObj.name : null, selectedObj ? String(selectedObj.image) : null);
      return next;
    });
  }, []);

  const visibleStyles = useMemo(
    () => (isPro ? stylesList : stylesList.slice(0, 12)),
    [isPro, stylesList]
  );

  // ── Favorites & "Added to favorites" Toast (matching Compare toast UI) ─
  const favorites = useFavoritesStore((s) => s.favorites);
  const loadFavorites = useFavoritesStore((s) => s.loadFavorites);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const [favToastVisible, setFavToastVisible] = useState(false);
  const [favToastAdded, setFavToastAdded] = useState(true);
  const [favToastKey, setFavToastKey] = useState(0);

  const handleToggleFavorite = useCallback(
    (item: MakeupStyleItem) => {
      const added = toggleFavorite(item);
      if (added && !isPro) {
        void maybeRequestReviewForFreeScroll(isPro);
      }
      setFavToastAdded(added);
      setFavToastVisible(true);
      setFavToastKey((k) => k + 1);
    },
    [toggleFavorite, isPro]
  );

  const feedExtraData = useMemo(
    () => ({ selectedStyleId, favoriteIds }),
    [selectedStyleId, favoriteIds]
  );

  const freeLeftColumn = useMemo(
    () => visibleStyles.filter((_, idx) => idx % 2 === 0),
    [visibleStyles]
  );
  const freeRightColumn = useMemo(
    () => visibleStyles.filter((_, idx) => idx % 2 === 1),
    [visibleStyles]
  );

  const renderItem = useCallback(
    ({ item }: { item: MakeupStyleItem }) => (
      <View style={styles.masonryItemWrapper}>
        <StyleCard
          item={item}
          isSelected={selectedStyleId === item.id}
          isFavorited={favoriteIds.has(item.id)}
          isDark={isDark}
          primaryColor={PRIMARY_COLOR}
          onPress={handleCardPress}
          onToggleFavorite={handleToggleFavorite}
        />
      </View>
    ),
    [selectedStyleId, favoriteIds, isDark, PRIMARY_COLOR, handleCardPress, handleToggleFavorite]
  );

  const renderSkeletonItem = useCallback(
    ({ item }: { item: SkeletonItem }) => (
      <View style={styles.masonryItemWrapper}>
        <SkeletonCard
          height={item.height}
          isDark={isDark}
        />
      </View>
    ),
    [isDark]
  );

  const keyExtractor = useCallback((item: MakeupStyleItem) => item.id, []);
  const skeletonKeyExtractor = useCallback((item: SkeletonItem) => item.id, []);

  const ListHeader = useCallback(
    () => (
      <View style={styles.sectionHeaderRow}>
        <Text
          style={[
            styles.sectionHeading,
            { color: isDark ? '#ffffff' : '#09090b' },
          ]}
        >
          Explore Your Style
        </Text>
        <View style={styles.sectionHeaderActions}>
          <Pressable
            onPress={() => router.push('/favorites')}
            hitSlop={8}
            style={({ pressed }) => [
              styles.headerFavoritesPill,
              isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Star
              size={15}
              color={isDark ? '#ffffff' : '#09090b'}
              fill="transparent"
              strokeWidth={2.3}
            />
            <Text style={[styles.headerFavoritesText, { color: isDark ? '#ffffff' : '#09090b' }]}>
              Favs
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!isPro) {
                router.push('/paywall');
                return;
              }
              router.push('/search');
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.headerIconCircle,
              isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Search size={18} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    ),
    [isDark, router, isPro]
  );

  const ListFooter = useCallback(() => {
    if (isLoadingMore) {
      return (
        <View style={styles.footerLoader}>
          <ThickSpinner color={PRIMARY_COLOR} size={40} strokeWidth={4.5} />
        </View>
      );
    }
    return <View style={styles.footerSpacer} />;
  }, [isLoadingMore, PRIMARY_COLOR]);

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#121212' : '#f8fafc', paddingTop: insets.top }]}>
      {/* ── Top Nav Bar ── */}
      <View style={styles.navBar}>
        <View style={styles.brandRow}>
          <RNImage
            source={require('@/assets/images/app_logo.webp')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={[styles.brandTitle, { color: isDark ? '#ffffff' : '#09090b' }]}>
            Glamly AI
          </Text>
        </View>

        <View style={styles.rightNavActions}>
          {/* Upgrade / Credits Pill — right-aligned next to Profile icon */}
          {isPro || userTokens > 0 ? (
            <Pressable
              onPress={() => router.push('/credits')}
              style={({ pressed }) => [
                styles.upgradeBtn,
                { backgroundColor: PRIMARY_COLOR, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Zap size={14} color="#ffffff" fill="#ffffff" />
              <Text style={styles.upgradeBtnText}>{userTokens} Credits</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push('/paywall')}
              style={({ pressed }) => [
                styles.upgradeBtn,
                { backgroundColor: PRIMARY_COLOR, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Zap size={14} color="#ffffff" fill="#ffffff" />
              <Text style={styles.upgradeBtnText}>Upgrade</Text>
            </Pressable>
          )}

          {/* Profile Circle Button -> Redirects to Profile Screen */}
          <Pressable
            onPress={() => router.push('/profile')}
            style={({ pressed }) => [
              styles.profileAvatarBtn,
              {
                borderWidth: 0,
                backgroundColor: isDark ? '#1e1b29' : '#f3eefc',
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            {avatarUri ? (
              <RNImage
                source={{ uri: avatarUri }}
                style={styles.navAvatarImg}
                resizeMode="cover"
              />
            ) : (
              <Svg width="100%" height="100%" viewBox="0 0 100 100">
                <Defs>
                  <SvgLinearGradient id="homeAvatarBg" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={isDark ? '#2e2545' : '#ede7f6'} />
                    <Stop offset="100%" stopColor={isDark ? '#1c1826' : '#f7f5fc'} />
                  </SvgLinearGradient>
                </Defs>
                <Circle cx="50" cy="50" r="52" fill="url(#homeAvatarBg)" />
                <Circle cx="50" cy="39" r="17" fill={isDark ? '#b79fe0' : '#937abd'} />
                <Path
                  d="M 14 102 C 14 70, 30 63, 50 63 C 70 63, 86 70, 86 102 Z"
                  fill={isDark ? '#b79fe0' : '#937abd'}
                />
              </Svg>
            )}
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: 19,
                  borderWidth: 2,
                  borderColor: PRIMARY_COLOR,
                },
              ]}
            />
          </Pressable>
        </View>
      </View>

      {/* ── Virtualized Masonry Infinite-Scroll Grid (Pro) / Clipped 2-Column Gate (Free) ── */}
      {isInitialLoading ? (
        <FlashList
          ref={skeletonListRef}
          data={SKELETON_DATA}
          masonry
          optimizeItemArrangement
          numColumns={2}
          drawDistance={600}
          keyExtractor={skeletonKeyExtractor}
          renderItem={renderSkeletonItem}
          ListHeaderComponent={ListHeader}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: listHorizontalPadding,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom + 12, 20) + 64 + 16,
          }}
        />
      ) : !isPro ? (
        <ScrollView
          ref={feedListRef}
          onScroll={handleFeedScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: listHorizontalPadding,
            paddingTop: 6,
            paddingBottom: insets.bottom + 8,
          }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                router.push('/paywall');
              }}
              tintColor={PRIMARY_COLOR}
              colors={[PRIMARY_COLOR]}
            />
          }
        >
          <ListHeader />
          <View
            style={styles.freeGridClippedWrapper}
            onLayout={(e) => {
              freeWrapperTopRef.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.freeGridColumnsRow}>
              <View style={styles.freeGridColumn}>
                {freeLeftColumn.map((item) => (
                  <View key={item.id} style={styles.masonryItemWrapper}>
                    <StyleCard
                      item={item}
                      isSelected={selectedStyleId === item.id}
                      isFavorited={favoriteIds.has(item.id)}
                      isDark={isDark}
                      primaryColor={PRIMARY_COLOR}
                      onPress={handleCardPress}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  </View>
                ))}
              </View>
              <View style={styles.freeGridColumn}>
                {freeRightColumn.map((item) => (
                  <View key={item.id} style={styles.masonryItemWrapper}>
                    <StyleCard
                      item={item}
                      isSelected={selectedStyleId === item.id}
                      isFavorited={favoriteIds.has(item.id)}
                      isDark={isDark}
                      primaryColor={PRIMARY_COLOR}
                      onPress={handleCardPress}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  </View>
                ))}
              </View>
            </View>

            <LinearGradient
              colors={
                isDark
                  ? [
                      'rgba(18,18,18,0)',
                      'rgba(18,18,18,0.18)',
                      'rgba(18,18,18,0.52)',
                      'rgba(18,18,18,0.84)',
                      'rgba(18,18,18,0.97)',
                      '#121212',
                    ]
                  : [
                      'rgba(248,250,252,0)',
                      'rgba(248,250,252,0.18)',
                      'rgba(248,250,252,0.52)',
                      'rgba(248,250,252,0.84)',
                      'rgba(248,250,252,0.97)',
                      '#f8fafc',
                    ]
              }
              locations={[0, 0.14, 0.28, 0.42, 0.52, 0.6]}
              style={styles.paywallOverlayGradient}
              onLayout={(e) => {
                paywallGradientTopRef.current = e.nativeEvent.layout.y;
              }}
            >
              <Text
                style={[
                  styles.paywallFooterTitle,
                  { color: isDark ? '#ffffff' : '#111827' },
                ]}
              >
                Unlock Full Access
              </Text>

              <View style={styles.paywallBulletsList}>
                {[
                  'Unlock all viral makeup styles',
                  'Instant access to every global look',
                  'Ultra HD export, zero watermark',
                ].map((label) => (
                  <View key={label} style={styles.paywallBulletRow}>
                    <View style={[styles.paywallBulletCheck, { backgroundColor: PRIMARY_COLOR }]}>
                      <Check size={13} color="#ffffff" strokeWidth={3.5} />
                    </View>
                    <Text
                      numberOfLines={0}
                      style={[
                        styles.paywallBulletText,
                        { color: isDark ? '#e4e4e7' : '#374151' },
                      ]}
                    >
                      {label}
                    </Text>
                  </View>
                ))}
              </View>

              <Pressable
                onPress={() => router.push('/paywall')}
                style={({ pressed }) => [
                  styles.paywallFooterBtn,
                  { backgroundColor: PRIMARY_COLOR, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Zap size={17} color="#ffffff" fill="#ffffff" />
                <Text style={styles.paywallFooterBtnText}>Upgrade to Glamly Pro</Text>
              </Pressable>

              <Text
                style={[
                  styles.paywallCancelNotice,
                  { color: isDark ? '#a1a1aa' : '#6b7280' },
                ]}
              >
                No commitment, cancel anytime.
              </Text>
            </LinearGradient>
          </View>
        </ScrollView>
      ) : (
        <FlashList
          ref={feedListRef}
          data={visibleStyles}
          masonry
          optimizeItemArrangement={isPro}
          numColumns={2}
          drawDistance={600}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={feedExtraData}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          onScroll={handleFeedScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: listHorizontalPadding,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom + 12, 20) + 64 + 16,
          }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadInitial(true)}
              tintColor={PRIMARY_COLOR}
              colors={[PRIMARY_COLOR]}
            />
          }
        />
      )}

      {/* ── Floating "Continue" button — above tab bar pill, only when style selected ── */}
      <Animated.View
        pointerEvents={selectedStyleId ? 'auto' : 'none'}
        style={[
          styles.continueWrapper,
          { bottom: Math.max(insets.bottom + 12, 20) + 64 + 12 },
          btnAnimStyle,
        ]}
      >
        <Pressable
          onPress={() => {
            // Open the scan sheet over current page
            globalScanSheetRef.current?.present();
          }}
          android_ripple={{ color: 'rgba(255,255,255,0.18)', borderless: false, radius: 999 }}
          style={[styles.continueBtn, { backgroundColor: PRIMARY_COLOR }]}
        >
          <Text style={styles.continueBtnText}>Continue</Text>
          <ArrowRight size={18} color="#ffffff" strokeWidth={2.5} />
        </Pressable>
      </Animated.View>

      <FavoriteToast
        visible={favToastVisible}
        added={favToastAdded}
        triggerKey={favToastKey}
        onHide={() => setFavToastVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // ── Nav Bar ──────────────────────────────────────────────────────────────
  navBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  brandTitle: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  rightNavActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  creditPagePreviewBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeBtn: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  upgradeBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  profileAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#937abd',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 3,
  },
  navAvatarImg: {
    width: '100%',
    height: '100%',
  },
  actionBtnLight: { backgroundColor: '#f3f4f6' },
  actionBtnDark: { backgroundColor: '#27272a' },

  // ── Section & Feed ───────────────────────────────────────────────────────
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'left',
    flex: 1,
  },
  sectionHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerFavoritesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
  },
  headerFavoritesText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  navCircleBtnLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  navCircleBtnDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  initialLoader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSpacer: {
    height: 20,
  },
  freeGridClippedWrapper: {
    position: 'relative',
    height: 1635,
    overflow: 'hidden',
  },
  freeGridColumnsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  freeGridColumn: {
    flex: 1,
  },
  paywallOverlayGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 120,
    paddingBottom: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  paywallFooterTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 14,
  },
  paywallBulletsList: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 11,
    marginBottom: 18,
  },
  paywallBulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    maxWidth: '100%',
  },
  paywallBulletCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  paywallBulletText: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
    letterSpacing: -0.1,
    flexShrink: 1,
    textAlign: 'center',
  },
  paywallFooterBtn: {
    width: '100%',
    maxWidth: 340,
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  paywallFooterBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  paywallCancelNotice: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.1,
  },

  // ── Masonry Card ─────────────────────────────────────────────────────────
  masonryItemWrapper: {
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  styleCard: {
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImage: { width: '100%', height: '100%' },
  tickCircle: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleNamePill: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    maxWidth: '85%',
  },
  skeletonPill: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 72,
    height: 20,
    borderRadius: 12,
  },
  styleNameText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },

  // ── Floating Continue Button ──────────────────────────────────────────────
  continueWrapper: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 60,
    alignItems: 'center',
  },
  continueBtn: {
    width: '100%',
    maxWidth: 520,
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  continueBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
