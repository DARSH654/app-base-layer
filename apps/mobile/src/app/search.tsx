import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TextInput,
  useWindowDimensions,
  Animated,
  Easing,
  Keyboard,
  ScrollView,
} from 'react-native';
import { Text } from '@/components/AppText';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { FavoriteToast } from '@/components/FavoriteToast';
import { EmptyStateView } from '@/components/EmptyStateView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ArrowRight, ArrowUpLeft, Check, ChevronLeft, History, Search, Star, X } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { getAllMakeupStyles, MakeupStyleItem } from '@/services/makeupStylesService';
import { searchMakeupStyles } from '@/services/searchAlgorithm';
import { useSearchStore } from '@/store/searchStore';
import { useFavoritesStore } from '@/store/favoritesStore';
import { useScanStore } from '@/store/scanStore';
import { globalScanSheetRef } from '@/utils/globalRefs';

interface SearchResultCardProps {
  item: MakeupStyleItem;
  isSelected: boolean;
  isFavorited: boolean;
  isDark: boolean;
  primaryColor: string;
  onPress: (item: MakeupStyleItem) => void;
  onToggleFavorite: (item: MakeupStyleItem) => void;
}

const SearchResultCard = React.memo(function SearchResultCard({
  item,
  isSelected,
  isFavorited,
  isDark,
  primaryColor,
  onPress,
  onToggleFavorite,
}: SearchResultCardProps) {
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

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();

  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const contentMaxWidth = Math.min(SCREEN_WIDTH, 960);
  const horizontalInset = Math.max(20, Math.floor((SCREEN_WIDTH - contentMaxWidth) / 2) + 20);
  const listHorizontalPadding = Math.max(16, horizontalInset - 4);

  const history = useSearchStore((s) => s.history);
  const loadHistory = useSearchStore((s) => s.loadHistory);
  const addHistory = useSearchStore((s) => s.addHistory);
  const removeHistoryItem = useSearchStore((s) => s.removeHistoryItem);

  const favorites = useFavoritesStore((s) => s.favorites);
  const loadFavorites = useFavoritesStore((s) => s.loadFavorites);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  useEffect(() => {
    loadHistory();
    loadFavorites();
  }, [loadHistory, loadFavorites]);

  const isPro = useScanStore((s) => s.isPro);
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);
  const allStyles = useMemo(() => getAllMakeupStyles(), []);

  // Android-safe uncontrolled TextInput pattern (no value={state} loop)
  const queryRef = useRef('');
  const [inputKey, setInputKey] = useState(0);
  const [initialInputText, setInitialInputText] = useState('');
  const [hasQuery, setHasQuery] = useState(false);
  const [activeQuery, setActiveQuery] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChangeText = useCallback(
    (text: string) => {
      if (!isPro && text.trim().length > 0) {
        Keyboard.dismiss();
        router.push('/paywall');
        return;
      }
      queryRef.current = text;
      const nonEmpty = text.trim().length > 0;
      setHasQuery((prev) => (prev !== nonEmpty ? nonEmpty : prev));

      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setActiveQuery(text);
      }, 120);
    },
    [isPro, router]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleClearSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    queryRef.current = '';
    setInitialInputText('');
    setHasQuery(false);
    setActiveQuery('');
    setInputKey((k) => k + 1);
  }, []);

  const handleSubmitSearch = useCallback(() => {
    if (!isPro) {
      Keyboard.dismiss();
      router.push('/paywall');
      return;
    }
    const trimmed = queryRef.current.trim();
    if (!trimmed) return;
    addHistory(trimmed);
    setActiveQuery(trimmed);
    Keyboard.dismiss();
  }, [isPro, router, addHistory]);

  const inputRef = useRef<TextInput>(null);

  const handleSelectHistory = useCallback(
    (term: string) => {
      console.log('[SearchBarDebug] handleSelectHistory', { term, inputKey, font: styles.searchInput });
      if (!isPro) {
        Keyboard.dismiss();
        router.push('/paywall');
        return;
      }
      if (debounceRef.current) clearTimeout(debounceRef.current);
      queryRef.current = term;
      setInitialInputText(term);
      setHasQuery(true);
      setActiveQuery(term);
      inputRef.current?.setNativeProps({ text: term });
      addHistory(term);
      Keyboard.dismiss();
    },
    [addHistory, inputKey, isPro, router]
  );

  const handlePopulateSearch = useCallback((term: string) => {
    console.log('[SearchBarDebug] handlePopulateSearch (diagonal arrow)', { term, inputKey, font: styles.searchInput });
    if (debounceRef.current) clearTimeout(debounceRef.current);
    queryRef.current = term;
    setInitialInputText(term);
    setHasQuery(true);
    inputRef.current?.setNativeProps({ text: term });
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  }, [inputKey]);

  const results = useMemo(() => searchMakeupStyles(allStyles, activeQuery), [allStyles, activeQuery]);

  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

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

  const handleCardPress = useCallback(
    (item: MakeupStyleItem) => {
      if (queryRef.current.trim()) {
        addHistory(queryRef.current.trim());
      }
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
    },
    [addHistory]
  );

  const [favToastVisible, setFavToastVisible] = useState(false);
  const [favToastAdded, setFavToastAdded] = useState(true);
  const [favToastKey, setFavToastKey] = useState(0);

  const handleToggleFavorite = useCallback(
    (item: MakeupStyleItem) => {
      const added = toggleFavorite(item);
      setFavToastAdded(added);
      setFavToastVisible(true);
      setFavToastKey((k) => k + 1);
    },
    [toggleFavorite]
  );

  const extraData = useMemo(
    () => ({ selectedStyleId, favoriteIds }),
    [selectedStyleId, favoriteIds]
  );

  const renderItem = useCallback(
    ({ item }: { item: MakeupStyleItem }) => (
      <View style={styles.masonryItemWrapper}>
        <SearchResultCard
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

  const keyExtractor = useCallback((item: MakeupStyleItem) => item.id, []);

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#121212' : '#f8fafc', paddingTop: insets.top }]}>
      {/* â”€â”€ Top Search Bar Header â”€â”€ */}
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

        <View
          style={[
            styles.searchBar,
            isDark ? styles.searchBarDark : styles.searchBarLight,
          ]}
        >
          <Search size={18} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2.5} />
          <View style={{ flex: 1, justifyContent: 'center' }}>
            {!hasQuery && (
              <Text
                pointerEvents="none"
                numberOfLines={1}
                style={[
                  styles.searchInput,
                  {
                    position: 'absolute',
                    left: 4,
                    right: 0,
                    fontFamily: 'Montserrat_600SemiBold',
                    color: isDark ? '#71717a' : '#9ca3af',
                  },
                ]}
              >
                Search makeup styles...
              </Text>
            )}
            <TextInput
              ref={inputRef}
              key={inputKey}
              defaultValue={initialInputText}
              onChangeText={handleChangeText}
              onSubmitEditing={handleSubmitSearch}
              returnKeyType="search"
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              maxFontSizeMultiplier={1.0}
              style={[styles.searchInput, { color: isDark ? '#ffffff' : '#09090b' }]}
            />
          </View>
          {hasQuery && (
            <Pressable
              onPress={handleClearSearch}
              hitSlop={10}
              style={styles.clearQueryBtn}
            >
              <X size={19} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2.5} />
            </Pressable>
          )}
        </View>
      </View>

      {/* â”€â”€ Search History (when input empty) or Results â”€â”€ */}
      {!activeQuery.trim() ? (
        history.length === 0 ? (
          <EmptyStateView Icon={Search} title="No recent searches yet" />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.historyScrollContent,
              { paddingBottom: Math.max(insets.bottom + 20, 32) },
            ]}
          >
            {history.map((term) => (
              <View key={term} style={styles.historyRow}>
                <Pressable
                  onPress={() => handleSelectHistory(term)}
                  onLongPress={() => removeHistoryItem(term)}
                  style={({ pressed }) => [
                    styles.historyRowPress,
                    { opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <History size={22} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
                  <Text
                    style={[styles.historyRowText, { color: isDark ? '#ffffff' : '#111827' }]}
                    numberOfLines={2}
                  >
                    {term}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handlePopulateSearch(term)}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.historyPopulateBtn,
                    { opacity: pressed ? 0.55 : 1 },
                  ]}
                >
                  <ArrowUpLeft size={24} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )
      ) : results.length === 0 ? (
        <EmptyStateView Icon={Search} title="No matching styles" />
      ) : (
        <FlashList
          data={results}
          masonry
          optimizeItemArrangement
          numColumns={2}
          drawDistance={600}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={extraData}
          keyboardShouldPersistTaps="handled"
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
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 4,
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
  searchBar: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
    borderWidth: 1,
  },
  searchBarLight: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  searchBarDark: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Montserrat_500Medium',
    includeFontPadding: false,
    paddingVertical: 0,
  },
  clearQueryBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 0,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 12,
  },
  historyRowPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  historyRowText: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    flex: 1,
  },
  historyPopulateBtn: {
    paddingVertical: 4,
    paddingLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHistoryBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: '28%',
  },
  emptyHistoryTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 14,
  },
  emptyResults: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: '28%',
  },
  emptyResultsTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 6,
  },
  emptyResultsSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
    width: '100%',
    flexShrink: 1,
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
