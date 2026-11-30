import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  Animated,
  Easing,
} from 'react-native';
import { Text } from '@/components/AppText';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { FavoriteToast } from '@/components/FavoriteToast';
import { EmptyStateView } from '@/components/EmptyStateView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ArrowRight, Check, ChevronLeft, Star } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { MakeupStyleItem } from '@/services/makeupStylesService';
import { useFavoritesStore } from '@/store/favoritesStore';
import { useScanStore } from '@/store/scanStore';
import { globalScanSheetRef } from '@/utils/globalRefs';

interface FavoriteCardProps {
  item: MakeupStyleItem;
  isSelected: boolean;
  isDark: boolean;
  primaryColor: string;
  onPress: (item: MakeupStyleItem) => void;
  onToggleFavorite: (item: MakeupStyleItem) => void;
}

const FavoriteCard = React.memo(function FavoriteCard({
  item,
  isSelected,
  isDark,
  primaryColor,
  onPress,
  onToggleFavorite,
}: FavoriteCardProps) {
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
        recyclingKey={item.id}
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
        <Star size={24} color="#ffffff" fill={primaryColor} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.styleNamePill}>
        <Text style={styles.styleNameText} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
    </Pressable>
  );
});

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();

  const favorites = useFavoritesStore((s) => s.favorites);
  const loadFavorites = useFavoritesStore((s) => s.loadFavorites);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const contentMaxWidth = Math.min(SCREEN_WIDTH, 960);
  const horizontalInset = Math.max(20, Math.floor((SCREEN_WIDTH - contentMaxWidth) / 2) + 20);
  const listHorizontalPadding = Math.max(16, horizontalInset - 4);

  const btnAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(btnAnim, {
      toValue: selectedStyleId ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [selectedStyleId, btnAnim]);

  const btnAnimStyle = useMemo(
    () => ({
      opacity: btnAnim,
      transform: [
        {
          translateY: btnAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [24, 0],
          }),
        },
      ],
    }),
    [btnAnim]
  );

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

  const [favToastVisible, setFavToastVisible] = useState(false);
  const [favToastAdded, setFavToastAdded] = useState(false);
  const [favToastKey, setFavToastKey] = useState(0);

  const handleToggleFavorite = useCallback(
    (item: MakeupStyleItem) => {
      const added = toggleFavorite(item);
      setSelectedStyleId((prev) => (prev === item.id ? null : prev));
      setFavToastAdded(added);
      setFavToastVisible(true);
      setFavToastKey((k) => k + 1);
    },
    [toggleFavorite]
  );

  const renderItem = useCallback(
    ({ item }: { item: MakeupStyleItem }) => (
      <View style={styles.masonryItemWrapper}>
        <FavoriteCard
          item={item}
          isSelected={selectedStyleId === item.id}
          isDark={isDark}
          primaryColor={PRIMARY_COLOR}
          onPress={handleCardPress}
          onToggleFavorite={handleToggleFavorite}
        />
      </View>
    ),
    [selectedStyleId, isDark, PRIMARY_COLOR, handleCardPress, handleToggleFavorite]
  );

  const keyExtractor = useCallback((item: MakeupStyleItem) => item.id, []);

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#121212' : '#f8fafc', paddingTop: insets.top }]}>
      {/* â”€â”€ Header â”€â”€ */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.backBtn,
            isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight,
            { opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <ChevronLeft size={22} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: isDark ? '#ffffff' : '#09090b' }]}>
          Your Favorite Style
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      {/* â”€â”€ Content â”€â”€ */}
      {favorites.length === 0 ? (
        <EmptyStateView Icon={Star} title="No favorites yet" />
      ) : (
        <FlashList
          data={favorites}
          masonry
          optimizeItemArrangement
          numColumns={2}
          drawDistance={600}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={selectedStyleId}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: listHorizontalPadding,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom + 12, 20) + 80,
          }}
        />
      )}

      {/* â”€â”€ Floating Continue Button â”€â”€ */}
      <Animated.View
        pointerEvents={selectedStyleId ? 'auto' : 'none'}
        style={[
          styles.continueWrapper,
          { bottom: Math.max(insets.bottom + 16, 24) },
          btnAnimStyle,
        ]}
      >
        <Pressable
          onPress={() => {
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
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
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 38,
    height: 38,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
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
  styleNameText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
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
