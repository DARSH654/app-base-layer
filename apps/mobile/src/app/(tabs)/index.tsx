import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  useWindowDimensions,
  Animated,
  Easing,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Check, Sparkles, Sun, Moon, ArrowRight, Zap } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { useThemeStore } from '@/store/themeStore';
import { useScanStore } from '@/store/scanStore';
import { globalScanSheetRef } from '@/utils/globalRefs';
import { useRouter } from 'expo-router';

// ── 24 European & US makeup / fashion styles ────────────────────────────────
const MAKEUP_STYLES = [
  {
    id: 'clean-girl',
    name: 'Clean Girl',
    image: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'soft-glam',
    name: 'Soft Glam',
    image: 'https://images.unsplash.com/photo-1512361436605-a484bdb34b5f?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'old-money',
    name: 'Old Money',
    image: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'mob-wife',
    name: 'Mob Wife',
    image: 'https://images.unsplash.com/photo-1524502397800-2eeaad7c3fe5?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'coquette',
    name: 'Coquette',
    image: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'dark-academia',
    name: 'Dark Academia',
    image: 'https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'french-girl',
    name: 'French Girl',
    image: 'https://images.unsplash.com/photo-1491349174775-aaaefdd81942?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'glazed-donut',
    name: 'Glazed Donut',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'smoky-eye',
    name: 'Smoky Eye',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'bold-lip',
    name: 'Bold Lip',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'glass-skin',
    name: 'Glass Skin',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'editorial',
    name: 'Editorial',
    image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'vintage-hollywood',
    name: 'Vintage Hollywood',
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'y2k',
    name: 'Y2K',
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'italian-riviera',
    name: 'Italian Riviera',
    image: 'https://images.unsplash.com/photo-1468971050039-be99497410af?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'nyc-street',
    name: 'NYC Street',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'la-soft-wave',
    name: 'LA Soft Wave',
    image: 'https://images.unsplash.com/photo-1504257432389-52343af06ae3?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'swedish-minimal',
    name: 'Swedish Minimal',
    image: 'https://images.unsplash.com/photo-1573461160327-9f4a5ba57a24?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'boho-festival',
    name: 'Boho Festival',
    image: 'https://images.unsplash.com/photo-1464863979621-258859e62245?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'classic-red-lip',
    name: 'Classic Red Lip',
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '90s-supermodel',
    name: '90s Supermodel',
    image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'monochromatic',
    name: 'Monochromatic',
    image: 'https://images.unsplash.com/photo-1479936343636-73cdc5aae0c3?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'power-corporate',
    name: 'Power Corporate',
    image: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'cottagecore',
    name: 'Cottagecore',
    image: 'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=600&q=80',
  },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const { width: SCREEN_WIDTH } = useWindowDimensions();

  const toggleTheme = () => {
    useThemeStore.getState().setColorScheme(isDark ? 'light' : 'dark');
  };

  // null = nothing selected by default; clicking a selected card unselects it
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  // Responsive columns: 2 on phones, 3 on small tablets/foldables, 4 on wide tablets/desktops
  const numColumns = SCREEN_WIDTH >= 900 ? 4 : SCREEN_WIDTH >= 600 ? 3 : 2;
  const contentMaxWidth = Math.min(SCREEN_WIDTH, 960);
  const totalHorizontalGap = (numColumns - 1) * 8 + 40; // 8px between cards + 20px padding on each side
  const cardWidth = Math.floor((contentMaxWidth - totalHorizontalGap) / numColumns);

  // ── Continue button entrance / exit animation ──────────────────────────
  const btnAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(btnAnim, {
      toValue: selectedStyleId ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [selectedStyleId]);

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

  const handleCardPress = (id: string) => {
    setSelectedStyleId(prev => {
      const next = prev === id ? null : id;
      // If the style changed or was unselected, clear any previously chosen photo
      if (prev !== next) {
        useScanStore.getState().setSelectedPhotoForHome(null);
        useScanStore.getState().setGeneratedPhotoUri(null);
      }
      const styleObj = MAKEUP_STYLES.find(s => s.id === next);
      useScanStore.getState().setSelectedStyle(styleObj ? styleObj.name : null, styleObj ? styleObj.image : null);
      return next;
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#121212' : '#f8fafc', paddingTop: insets.top }]}>
      {/* ── Top Nav Bar ── */}
      <View style={styles.navBar}>
        <View style={styles.brandRow}>
          <Image
            source={require('@/assets/images/app_logo.webp')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={[styles.brandTitle, { color: isDark ? '#ffffff' : '#09090b' }]}>
            Glamly AI
          </Text>
        </View>

        <View style={styles.rightNavActions}>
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

          <Pressable
            onPress={toggleTheme}
            style={[styles.themeBtn, isDark ? styles.actionBtnDark : styles.actionBtnLight]}
          >
            {isDark ? (
              <Sun size={18} color="#a1a1aa" />
            ) : (
              <Moon size={18} color="#4b5563" />
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 12, 20) + 64 + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section Title — centered ── */}
        <Text
          style={[
            styles.sectionHeading,
            { color: isDark ? '#ffffff' : '#09090b' },
          ]}
        >
          Pick Your Makeup Style
        </Text>

        {/* ── 2-column grid ── */}
        <View style={styles.gridContainer}>
          {MAKEUP_STYLES.map((style) => {
            const isSelected = selectedStyleId === style.id;
            return (
              <Pressable
                key={style.id}
                onPress={() => handleCardPress(style.id)}
                style={[
                  styles.styleCard,
                  {
                    width: cardWidth,
                    height: cardWidth,
                    borderColor: isSelected ? PRIMARY_COLOR : (isDark ? '#27272a' : '#e4e4e7'),
                    borderWidth: isSelected ? 2.5 : 1,
                  },
                ]}
              >
                <Image source={{ uri: style.image }} style={styles.cardImage} resizeMode="cover" />

                {/* Tick badge — only when selected */}
                {isSelected && (
                  <View style={[styles.tickCircle, { backgroundColor: PRIMARY_COLOR }]}>
                    <Check size={13} color="#ffffff" strokeWidth={3} />
                  </View>
                )}

                {/* Style name pill */}
                <View style={styles.styleNamePill}>
                  <Text style={styles.styleNameText}>{style.name}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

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
  themeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnLight: { backgroundColor: '#f3f4f6' },
  actionBtnDark: { backgroundColor: '#27272a' },

  // ── Scroll & Section ─────────────────────────────────────────────────────
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  sectionHeading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 16,
  },

  // ── Style Grid ───────────────────────────────────────────────────────────
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  styleCard: {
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
