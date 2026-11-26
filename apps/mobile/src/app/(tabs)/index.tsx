import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Image as RNImage,
  useWindowDimensions,
  Animated,
  Easing,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Check, ArrowRight, Zap } from 'lucide-react-native';
import Svg, { Circle, Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Colors } from '@/constants/theme';
import { useScanStore } from '@/store/scanStore';
import { globalScanSheetRef } from '@/utils/globalRefs';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchMakeupStylesPage,
  MakeupStyleItem,
  PAGE_SIZE,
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

interface StyleCardProps {
  item: MakeupStyleItem;
  isSelected: boolean;
  isDark: boolean;
  primaryColor: string;
  onPress: (item: MakeupStyleItem) => void;
}

const StyleCard = React.memo(function StyleCard({
  item,
  isSelected,
  isDark,
  primaryColor,
  onPress,
}: StyleCardProps) {
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[
        styles.styleCard,
        {
          height: item.height,
          backgroundColor: isDark ? '#1e1e24' : '#e5e7eb',
          borderColor: isSelected ? primaryColor : isDark ? '#27272a' : '#e4e4e7',
          borderWidth: isSelected ? 2.5 : 1,
        },
      ]}
    >
      <Image
        source={typeof item.image === 'string' ? { uri: item.image } : item.image}
        style={styles.cardImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={item.id}
        transition={180}
      />
      {isSelected && (
        <View style={[styles.tickCircle, { backgroundColor: primaryColor }]}>
          <Check size={13} color="#ffffff" strokeWidth={3} />
        </View>
      )}
      <View style={styles.styleNamePill}>
        <Text style={styles.styleNameText} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
    </Pressable>
  );
});

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();

  // Load saved local profile photo for top-right button
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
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

  const loadInitial = useCallback(async (refresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    if (refresh) {
      sessionSeedRef.current = createSessionSeed();
      setIsRefreshing(true);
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
  }, []);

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

  // null = nothing selected by default; clicking a selected card unselects it
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const contentMaxWidth = Math.min(SCREEN_WIDTH, 960);
  const horizontalInset = Math.max(20, Math.floor((SCREEN_WIDTH - contentMaxWidth) / 2) + 20);
  // Subtract 4px because each masonry card wrapper applies paddingHorizontal: 4 for an 8px gap
  const listHorizontalPadding = Math.max(16, horizontalInset - 4);

  // ── Continue button entrance / exit animation ──────────────────────────
  const btnAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(btnAnim, {
      toValue: selectedStyleId ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [selectedStyleId, btnAnim]);

  const btnAnimStyle = {
    opacity: btnAnim,
    transform: [
      {
        translateY: btnAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [24, 0],
        }),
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

  const isPro = useScanStore((s) => s.isPro);
  const userTokens = useScanStore((s) => s.userTokens);

  const renderItem = useCallback(
    ({ item }: { item: MakeupStyleItem }) => (
      <View style={styles.masonryItemWrapper}>
        <StyleCard
          item={item}
          isSelected={selectedStyleId === item.id}
          isDark={isDark}
          primaryColor={PRIMARY_COLOR}
          onPress={handleCardPress}
        />
      </View>
    ),
    [selectedStyleId, isDark, PRIMARY_COLOR, handleCardPress]
  );

  const keyExtractor = useCallback((item: MakeupStyleItem) => item.id, []);

  const ListHeader = useCallback(
    () => (
      <Text
        style={[
          styles.sectionHeading,
          { color: isDark ? '#ffffff' : '#09090b' },
        ]}
      >
        Pick Your Makeup Style
      </Text>
    ),
    [isDark]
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
          {/* Quick preview button to visit the credit page anytime */}
          <Pressable
            onPress={() => router.push('/credits')}
            style={({ pressed }) => [
              styles.creditPagePreviewBtn,
              isDark ? styles.actionBtnDark : styles.actionBtnLight,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Zap size={16} color={PRIMARY_COLOR} fill={PRIMARY_COLOR} />
          </Pressable>

          {/* Upgrade / Credits Pill */}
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

      {/* ── Virtualized Masonry Infinite-Scroll Grid ── */}
      {isInitialLoading ? (
        <View style={styles.initialLoader}>
          <ActivityIndicator size="large" color={PRIMARY_COLOR} />
        </View>
      ) : (
        <FlashList
          data={stylesList}
          masonry
          optimizeItemArrangement
          numColumns={2}
          drawDistance={600}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={selectedStyleId}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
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
    fontSize: 13,
    fontWeight: '700',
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
  sectionHeading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 16,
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
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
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
  styleNameText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },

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
