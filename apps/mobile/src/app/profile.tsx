import React from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Modal,
  Linking,
  PermissionsAndroid,
  ActivityIndicator,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemeStore } from '@/store/themeStore';
import { Colors } from '@/constants/theme';
import {
  Moon,
  Sun,
  Monitor,
  Pencil,
  Bell,
  FileText,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Headphones,
  Trash2,
  AlertTriangle,
  MessageSquareHeart,
  RotateCcw,
  RefreshCw,
  Zap,
  Check,
  CreditCard,
  Search,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useSuperwall } from 'expo-superwall';
import { detectActivePlanFromCustomerInfo } from '@/utils/purchaseCredits';
import { useScanStore } from '@/store/scanStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useSearchStore } from '@/store/searchStore';
import { FavoriteToast } from '@/components/FavoriteToast';
import Svg, { Circle, Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';

const AVATAR_SIZE = 148;
const EDIT_SIZE = 36;

// Clean vector avatar placeholder matching Home page aesthetic, fitting 100% of the ring
function AvatarPlaceholder({ size, isDark, primaryColor }: { size: number; isDark: boolean; primaryColor: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
      <Defs>
        <SvgLinearGradient id="profileAvatarBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={isDark ? '#2e2545' : '#ede7f6'} />
          <Stop offset="100%" stopColor={isDark ? '#1c1826' : '#f7f5fc'} />
        </SvgLinearGradient>
      </Defs>
      <Circle cx="50" cy="50" r="52" fill="url(#profileAvatarBg)" />
      <Circle cx="50" cy="39" r="17" fill={isDark ? '#b79fe0' : '#937abd'} />
      <Path
        d="M 14 102 C 14 70, 30 63, 50 63 C 70 63, 86 70, 86 102 Z"
        fill={isDark ? '#b79fe0' : '#937abd'}
      />
    </Svg>
  );
}

// Custom elongated Pill Toggle Switch
function ToggleSwitch({
  value,
  onValueChange,
  activeColor,
  isDark,
}: {
  value: boolean;
  onValueChange: (val: boolean) => void;
  activeColor: string;
  isDark: boolean;
}) {
  const anim = React.useRef(new Animated.Value(value ? 1 : 0)).current;

  React.useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      useNativeDriver: false,
      friction: 8,
      tension: 50,
    }).start();
  }, [value]);

  const trackBg = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [isDark ? '#27272a' : '#e5e7eb', activeColor],
  });

  const thumbTranslateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [3, 27],
  });

  return (
    <Pressable onPress={() => onValueChange(!value)} hitSlop={10}>
      <Animated.View
        style={{
          width: 52,
          height: 28,
          borderRadius: 14,
          backgroundColor: trackBg,
          justifyContent: 'center',
        }}
      >
        <Animated.View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: '#ffffff',
            transform: [{ translateX: thumbTranslateX }],
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1.5 },
            shadowOpacity: 0.2,
            shadowRadius: 2.5,
            elevation: 3,
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

// Memoized modal action button that owns its disabled state so typing never re-renders the parent modal
const MemoizedModalSubmitButton = React.memo(({
  primaryColor,
  isDark,
  label,
  onPress,
  registerFieldMutated,
  checkFormValid,
}: {
  primaryColor: string;
  isDark: boolean;
  label: string;
  onPress: () => void;
  registerFieldMutated: (cb: () => void) => void;
  checkFormValid: () => boolean;
}) => {
  const [isDisabled, setIsDisabled] = React.useState(true);

  const handleFieldMutated = React.useCallback(() => {
    const valid = checkFormValid();
    setIsDisabled((prev) => (prev !== !valid ? !valid : prev));
  }, [checkFormValid]);

  React.useEffect(() => {
    registerFieldMutated(handleFieldMutated);
  }, [registerFieldMutated, handleFieldMutated]);

  return (
    <Pressable
      style={[
        styles.modalActionBtn,
        { backgroundColor: !isDisabled ? primaryColor : (isDark ? '#27272a' : '#e5e7eb') },
      ]}
      disabled={isDisabled}
      onPress={onPress}
    >
      <Text style={[styles.confirmBtnText, { color: !isDisabled ? '#ffffff' : (isDark ? '#71717a' : '#9ca3af') }]}>
        {label}
      </Text>
    </Pressable>
  );
});

export default function ProfileScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const PRIMARY_COLOR = isDark ? Colors.dark.primary : Colors.light.primary;
  const insets = useSafeAreaInsets();
  const { restorePurchases } = useSuperwall();
  const subscriptionStatus = useSuperwall((s) => s.subscriptionStatus);
  const customerInfo = useSuperwall((s) => s.customerInfo);
  const isPro = useScanStore((s) => s.isPro);
  const setIsPro = useScanStore((s) => s.setIsPro);
  const isRestoringRef = React.useRef(false);
  const [isRestoring, setIsRestoring] = React.useState(false);

  const selectedTheme = useThemeStore((state) => state.selectedOption);
  const [avatarUri, setAvatarUri] = React.useState<string | null>(null);
  const [name, setName] = React.useState('');
  const nameRef = React.useRef('');
  const [isPublic, setIsPublic] = React.useState(false);
  const [notificationsOn, setNotificationsOn] = React.useState(false);
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);
  const [showNotificationModal, setShowNotificationModal] = React.useState(false);
  const [showClearSearchModal, setShowClearSearchModal] = React.useState(false);
  const [profileToast, setProfileToast] = React.useState<{
    visible: boolean;
    message: string;
    key: number;
  }>({ visible: false, message: '', key: 0 });

  const showProfileToast = React.useCallback((message: string) => {
    setProfileToast((prev) => ({ visible: true, message, key: prev.key + 1 }));
  }, []);

  const loadSearchHistory = useSearchStore((s) => s.loadHistory);
  React.useEffect(() => {
    loadSearchHistory();
  }, [loadSearchHistory]);
  const [restoreModal, setRestoreModal] = React.useState<{
    visible: boolean;
    title: string;
    message: string;
    type?: 'info' | 'success' | 'error';
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });
  const [canDelete, setCanDelete] = React.useState(false);
  const deleteInputRef = React.useRef('');

  // FAQ expanded state
  const [expandedFaqIndex, setExpandedFaqIndex] = React.useState<number | null>(null);
  const toggleFaq = (i: number) => setExpandedFaqIndex(prev => prev === i ? null : i);

  const profileFaqs = [
    {
      q: 'Do top-up credits ever expire?',
      a: 'No. Extra purchased credits never expire and roll over permanently, even if your weekly subscription resets.',
    },
    {
      q: 'When does my weekly credit pool refresh?',
      a: 'Your weekly allowance replenishes automatically every 7 days from the start of your subscription, giving you a fresh batch of generation credits each week.',
    },
    {
      q: 'Which credits are deducted first?',
      a: 'Your weekly pool credits are always consumed first. Your purchased top-up credits remain safely banked and are only used once your weekly allowance is exhausted.',
    },
    {
      q: 'What happens if a generation fails?',
      a: 'If a generation is cancelled, interrupted, or fails due to network issues, no credits are deducted from your balance.',
    },
  ];

  // Support Form Modal State
  const [showSupportModal, setShowSupportModal] = React.useState(false);
  const supportNameRef = React.useRef('');
  const supportEmailRef = React.useRef('');
  const supportIssueRef = React.useRef('');
  const notifySupportMutatedRef = React.useRef<() => void>(() => {});

  // Feedback Form Modal State
  const [showFeedbackModal, setShowFeedbackModal] = React.useState(false);
  const feedbackTextRef = React.useRef('');
  const notifyFeedbackMutatedRef = React.useRef<() => void>(() => {});

  const primary = Colors.light.primary;

  // Load profile data on mount from local storage
  React.useEffect(() => {
    const loadProfile = async () => {
      try {
        const stored = await AsyncStorage.getItem('user_profile');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.name && parsed.name.trim()) {
            setName(parsed.name);
            nameRef.current = parsed.name;
          } else {
            setName('');
            nameRef.current = '';
          }
          if (parsed.avatarUri) setAvatarUri(parsed.avatarUri);
        } else {
          setName('');
          nameRef.current = '';
        }

        // Check saved notification state & system permissions
        const storedNotif = await AsyncStorage.getItem('notifications_enabled');
        if (storedNotif === 'true') {
          if (Platform.OS === 'android' && Platform.Version >= 33) {
            const hasPerm = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
            setNotificationsOn(hasPerm);
          } else {
            setNotificationsOn(true);
          }
        } else {
          setNotificationsOn(false);
        }
      } catch (e) {
        console.error('Failed to load profile data', e);
        setName('');
        nameRef.current = '';
        setNotificationsOn(false);
      }
    };
    loadProfile();
  }, []);

  // Handle native notification permission request
  const handleToggleNotifications = async (val: boolean) => {
    if (val) {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        try {
          const isGranted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
          if (!isGranted) {
            // Android OS has not granted it yet â€” triggers Android's native system prompt dialog
            const result = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
            );
            if (result === PermissionsAndroid.RESULTS.GRANTED) {
              setNotificationsOn(true);
              await AsyncStorage.setItem('notifications_enabled', 'true');
            } else {
              setNotificationsOn(false);
              await AsyncStorage.setItem('notifications_enabled', 'false');
            }
            return;
          }
        } catch (e) {
          console.warn('Failed to check notification permission', e);
        }
      }

      // If already granted at the Android OS level (where Android suppresses duplicate dialogs),
      // prompt the user with the permission confirmation modal every single time:
      setShowNotificationModal(true);
    } else {
      setNotificationsOn(false);
      await AsyncStorage.setItem('notifications_enabled', 'false');
    }
  };

  // Save profile data on change strictly to local AsyncStorage
  const saveProfileData = async (updatedName: string, updatedAvatar: string | null) => {
    try {
      await AsyncStorage.setItem('user_profile', JSON.stringify({
        name: updatedName || '',
        avatarUri: updatedAvatar
      }));
    } catch (e) {
      console.error('Failed to save profile data', e);
    }
  };

  const handleNameChange = (text: string) => {
    const limited = text.slice(0, 24);
    nameRef.current = limited;
    // Save immediately on each keystroke â€” simple and reliable
    saveProfileData(limited, avatarUri);
  };

  const handleAvatarChange = (uri: string | null) => {
    setAvatarUri(uri);
    saveProfileData(nameRef.current, uri);
  };

  const setScheme = (newScheme: 'light' | 'dark' | 'system') => {
    useThemeStore.getState().setColorScheme(newScheme);
  };

  const handleRestorePurchases = async () => {
    if (isRestoringRef.current || isRestoring) return;
    isRestoringRef.current = true;
    setIsRestoring(true);

    try {
      const response = await restorePurchases();
      const hasActivePro =
        subscriptionStatus?.status === 'ACTIVE' &&
        subscriptionStatus.entitlements?.some((e) => e.id === 'pro');

      if (response && response.result === 'restored' && hasActivePro) {
        const detectedPlan = detectActivePlanFromCustomerInfo(customerInfo);
        setIsPro(true, detectedPlan);
        const currentPlan = useScanStore.getState().activePlan;
        const planLabel =
          currentPlan === 'yearly'
            ? 'Glamly Yearly Pro'
            : currentPlan === 'weekly'
            ? 'Glamly Weekly Pro'
            : 'Glamly Pro';
        setRestoreModal({
          visible: true,
          title: 'Purchase Restored',
          message: `Your ${planLabel} subscription has been restored successfully.`,
          type: 'success',
        });
      } else {
        setRestoreModal({
          visible: true,
          title: 'No Purchases Found',
          message: `We couldn't find any active subscription for your ${Platform.OS === 'ios' ? 'App Store' : 'Google Play'} account.`,
          type: 'info',
        });
      }
    } catch (e: any) {
      setRestoreModal({
        visible: true,
        title: 'Restore Failed',
        message: "Couldn't restore purchase. Please check your internet connection.",
        type: 'error',
      });
    } finally {
      isRestoringRef.current = false;
      setIsRestoring(false);
    }
  };

  const handlePickImage = async () => {
    const options: any[] = [
      {
        text: 'Camera',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permission needed', 'Camera access is required.'); return; }
          const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.85 });
          if (!result.canceled && result.assets && result.assets.length > 0) {
            handleAvatarChange(result.assets[0].uri);
          }
        },
      },
      {
        text: 'Gallery',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permission needed', 'Gallery access is required.'); return; }
          const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.85 });
          if (!result.canceled && result.assets && result.assets.length > 0) {
            handleAvatarChange(result.assets[0].uri);
          }
        },
      },
    ];

    if (avatarUri) {
      options.push({
        text: 'Remove Photo',
        style: 'destructive',
        onPress: () => handleAvatarChange(null),
      });
    }

    options.push({ text: 'Cancel', style: 'cancel' });

    Alert.alert('Profile Photo', 'Choose a photo source', options);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, isDark ? styles.bgDark : styles.bgLight]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* â”€â”€ Top Nav Bar â”€â”€ */}
      <View style={[styles.navBar, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={[styles.backBtn, isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight]}
        >
          <ChevronLeft size={22} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 0, paddingBottom: insets.bottom + 14, paddingHorizontal: 24 }}
      >

        {/* â”€â”€ Avatar â”€â”€ */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrap}>
            <Pressable
              onPress={handlePickImage}
              style={({ pressed }) => [
                styles.avatarRing,
                { borderWidth: 0, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              {avatarUri
                ? <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                : <AvatarPlaceholder size={AVATAR_SIZE} isDark={isDark} primaryColor={primary} />
              }
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderRadius: AVATAR_SIZE / 2,
                    borderWidth: 3.5,
                    borderColor: primary,
                  },
                ]}
              />
            </Pressable>
            <Pressable style={[styles.editBtn, { backgroundColor: primary }]} onPress={handlePickImage} hitSlop={10}>
              <Pencil size={15} color="#fff" strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>

        {/* â”€â”€ Fields â”€â”€ */}
        <View style={styles.content}>

          {/* Name */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Name
            </Text>
            <View style={[styles.inputContainer, isDark ? styles.cardDark : styles.cardLight]}>
              <TextInput
                key={`profile-name-input-${name ? 'loaded' : 'empty'}`}
                style={[styles.inputBox, isDark ? styles.inputTextDark : styles.inputTextLight]}
                placeholder="Enter your name"
                placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
                defaultValue={name}
                onChangeText={handleNameChange}
                maxLength={24}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                multiline={false}
                scrollEnabled={false}
                returnKeyType="done"
                blurOnSubmit={true}
              />
            </View>
          </View>

          {/* â”€â”€ Free Account Upgrade Card (Free Users Only) â”€â”€ */}
          {!isPro && (
            <View style={styles.section}>
              <View
                style={[
                  styles.card,
                  isDark ? styles.cardDark : styles.cardLight,
                  {
                    padding: 18,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: isDark ? 0.28 : 0.08,
                    shadowRadius: 12,
                    elevation: 5,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      backgroundColor: PRIMARY_COLOR + '18',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Zap size={26} color={PRIMARY_COLOR} fill={PRIMARY_COLOR} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: isDark ? '#ffffff' : '#09090b' }}>
                      Free Account
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#a1a1aa' : '#6b7280', marginTop: 2 }}>
                      Upgrade to unlock full access
                    </Text>
                  </View>
                </View>

                <View style={{ marginTop: 16, gap: 11 }}>
                  {[
                    'Unlock all viral makeup styles',
                    'Access to every global look',
                    'Ultra HD export, zero watermark',
                  ].map((benefit, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: PRIMARY_COLOR,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Check size={13} color="#ffffff" strokeWidth={3.5} />
                      </View>
                      <Text
                        numberOfLines={0}
                        style={{
                          flex: 1,
                          fontSize: 16,
                          fontWeight: '800',
                          lineHeight: 22,
                          letterSpacing: -0.1,
                          color: isDark ? '#ffffff' : '#09090b',
                        }}
                      >
                        {benefit}
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  onPress={() => router.push('/paywall')}
                  style={({ pressed }) => ({
                    marginTop: 16,
                    paddingVertical: 14,
                    borderRadius: 999,
                    backgroundColor: PRIMARY_COLOR,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.88 : 1,
                    shadowColor: PRIMARY_COLOR,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.28,
                    shadowRadius: 8,
                    elevation: 4,
                  })}
                >
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#ffffff' }}>
                    Upgrade to Glamly Pro
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* â”€â”€ Permissions â”€â”€ */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Permissions
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              {/* Allow Notifications â€” plain bell, muted color, no circle */}
              <View style={styles.row}>
                <Bell size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                <Text style={[styles.rowText, { flex: 1 }, isDark ? styles.textDark : styles.textLight]}>
                  Allow Notifications
                </Text>
                <ToggleSwitch
                  value={notificationsOn}
                  onValueChange={handleToggleNotifications}
                  activeColor={primary}
                  isDark={isDark}
                />
              </View>
            </View>
          </View>

          {/* â”€â”€ Appearance â”€â”€ */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Appearance
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              <Pressable style={styles.option} onPress={() => setScheme('light')}>
                <View style={styles.optionLeft}>
                  <Sun size={22} color={isDark ? '#a1a1aa' : '#4b5563'} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>Light Mode</Text>
                </View>
                <View style={[styles.radio, selectedTheme === 'light' && styles.radioActive]} />
              </Pressable>
              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />
              <Pressable style={styles.option} onPress={() => setScheme('dark')}>
                <View style={styles.optionLeft}>
                  <Moon size={22} color={isDark ? '#a1a1aa' : '#4b5563'} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>Dark Mode</Text>
                </View>
                <View style={[styles.radio, selectedTheme === 'dark' && styles.radioActive]} />
              </Pressable>
              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />
              <Pressable style={styles.option} onPress={() => setScheme('system')}>
                <View style={styles.optionLeft}>
                  <Monitor size={22} color={isDark ? '#a1a1aa' : '#4b5563'} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>System Default</Text>
                </View>
                <View style={[styles.radio, selectedTheme === 'system' && styles.radioActive]} />
              </Pressable>
            </View>
          </View>

          {/* â”€â”€ Frequently Asked Questions â”€â”€ */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Frequently Asked Questions
            </Text>
            <View style={styles.faqList}>
              {profileFaqs.map((faq, idx) => {
                const isExpanded = expandedFaqIndex === idx;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => toggleFaq(idx)}
                    style={[
                      styles.faqCard,
                      isDark ? styles.faqCardDark : styles.faqCardLight,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <Text style={[styles.faqQuestionText, isDark ? styles.textDark : styles.textLight]}>
                        {faq.q}
                      </Text>
                      <View style={[styles.faqChevronCircle, isDark ? styles.chevronCircleDark : styles.chevronCircleLight]}>
                        {isExpanded
                          ? <ChevronUp size={16} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.8} />
                          : <ChevronDown size={16} color={isDark ? '#ffffff' : '#09090b'} strokeWidth={2.8} />
                        }
                      </View>
                    </View>
                    {isExpanded && (
                      <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(150,150,150,0.12)' }}>
                        <Text style={{ fontSize: 13, fontWeight: '500', lineHeight: 20, color: isDark ? '#a1a1aa' : '#4b5563' }}>
                          {faq.a}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* â”€â”€ Support & Feedback â”€â”€ */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Support &amp; Feedback
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              {/* Support - Opens Modal Form */}
              <Pressable
                style={styles.option}
                onPress={() => {
                  supportNameRef.current = nameRef.current || name;
                  supportEmailRef.current = '';
                  supportIssueRef.current = '';
                  setShowSupportModal(true);
                }}
              >
                <View style={styles.optionLeft}>
                  <Headphones size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Support
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>

              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />

              {/* Feedback - Opens Feedback Modal */}
              <Pressable
                style={styles.option}
                onPress={() => {
                  feedbackTextRef.current = '';
                  setShowFeedbackModal(true);
                }}
              >
                <View style={styles.optionLeft}>
                  <MessageSquareHeart size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Feedback
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>
            </View>
          </View>

          {/* â”€â”€ Search & Data â”€â”€ */}
          <View style={[styles.section, { marginBottom: 20 }]}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Search &amp; Data
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              <Pressable
                style={styles.option}
                onPress={async () => {
                  await useSearchStore.getState().loadHistory();
                  if (useSearchStore.getState().history.length === 0) {
                    showProfileToast('Already cleared');
                  } else {
                    setShowClearSearchModal(true);
                  }
                }}
              >
                <View style={styles.optionLeft}>
                  <Search size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Clear search history
                  </Text>
                </View>
                <View
                  style={[
                    styles.clearPillBtn,
                    isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight,
                  ]}
                >
                  <Text style={[styles.clearPillText, { color: isDark ? '#ffffff' : '#09090b' }]}>
                    Clear
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>

          {/* â”€â”€ About & Legal â”€â”€ */}
          <View style={[styles.section, { marginBottom: 20 }]}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              About &amp; Legal
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              {/* Privacy Policy */}
              <Pressable
                style={styles.option}
                onPress={() => router.push('/privacy-policy')}
              >
                <View style={styles.optionLeft}>
                  <ShieldCheck size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Privacy Policy
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>

              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />

              {/* Terms of Service */}
              <Pressable
                style={styles.option}
                onPress={() => router.push('/terms-of-service')}
              >
                <View style={styles.optionLeft}>
                  <FileText size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Terms of Service
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>

              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />

              {/* Data Deletion Policy */}
              <Pressable
                style={styles.option}
                onPress={() => router.push('/data-deletion')}
              >
                <View style={styles.optionLeft}>
                  <Trash2 size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Data Deletion Policy
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.section, { marginBottom: 12 }]}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#ffffff' : '#09090b', marginBottom: 12 }]}>
              Subscription &amp; Billing
            </Text>
            <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
              {/* Refund & Cancellation */}
              <Pressable
                style={styles.option}
                onPress={() => router.push('/refund-cancellation')}
              >
                <View style={styles.optionLeft}>
                  <RotateCcw size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Refund &amp; Cancellation
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>

              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />

              {/* Restore Purchases */}
              <Pressable
                style={styles.option}
                disabled={isRestoring}
                onPress={handleRestorePurchases}
              >
                <View style={styles.optionLeft}>
                  <RefreshCw size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    {isRestoring ? 'Restoring Purchases...' : 'Restore Purchases'}
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>

              <View style={[styles.divider, isDark ? styles.dividerDark : styles.dividerLight]} />

              {/* Manage Subscription */}
              <Pressable
                style={styles.option}
                onPress={() => {
                  const url =
                    Platform.OS === 'ios'
                      ? 'https://apps.apple.com/account/subscriptions'
                      : 'https://play.google.com/store/account/subscriptions?package=com.skinstory.app';
                  Linking.openURL(url).catch(() => {});
                }}
              >
                <View style={styles.optionLeft}>
                  <CreditCard size={22} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                  <Text style={[styles.optionText, isDark ? styles.textDark : styles.textLight]}>
                    Manage Subscription
                  </Text>
                </View>
                <ChevronRight size={20} color={isDark ? '#71717a' : '#9ca3af'} />
              </Pressable>
            </View>
          </View>

          {/* â”€â”€ Bottom Account Action Buttons (Delete Account only) â”€â”€ */}
          <View style={styles.accountActionRow}>
            <Pressable
              style={[styles.accountBtn, styles.deleteBtn]}
              onPress={() => {
                deleteInputRef.current = '';
                setCanDelete(false);
                setShowDeleteModal(true);
              }}
            >
              <Trash2 size={17} color="#ffffff" strokeWidth={2} />
              <Text style={styles.deleteBtnText}>
                Delete Account
              </Text>
            </Pressable>
          </View>

          {/* â”€â”€ App Version Footer â”€â”€ */}
          <Text style={[styles.versionText, isDark ? styles.versionDark : styles.versionLight]}>
            {(() => {
              const version = Constants.expoConfig?.version ?? '1.0.0';
              const build =
                Platform.OS === 'ios'
                  ? Constants.expoConfig?.ios?.buildNumber
                  : Constants.expoConfig?.android?.versionCode;
              return build
                ? `Glamly Â· Version ${version} (Build ${build})`
                : `Glamly Â· Version ${version}`;
            })()}
          </Text>

        </View>
      </ScrollView>

      {/* â”€â”€ Restore Purchases Modal â”€â”€ */}
      <Modal
        visible={restoreModal.visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setRestoreModal((prev) => ({ ...prev, visible: false }))}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 28,
          }}
          onPress={() => setRestoreModal((prev) => ({ ...prev, visible: false }))}
        >
          <Pressable
            style={[
              {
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
              isDark
                ? { backgroundColor: '#121212', borderWidth: 1, borderColor: '#2b2b30' }
                : { backgroundColor: '#FAF8F6', borderWidth: 1, borderColor: '#e5e7eb' },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor:
                  restoreModal.type === 'success'
                    ? isDark ? '#052e16' : '#dcfce7'
                    : restoreModal.type === 'error'
                    ? isDark ? '#450a0a' : '#fee2e2'
                    : isDark ? '#2e1065' : '#f3e8ff',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <CreditCard
                size={32}
                color={
                  restoreModal.type === 'success'
                    ? '#16a34a'
                    : restoreModal.type === 'error'
                    ? '#dc2626'
                    : PRIMARY_COLOR
                }
                strokeWidth={2}
              />
            </View>

            <Text style={{ fontSize: 21, fontWeight: '800', letterSpacing: -0.3, textAlign: 'center', marginBottom: 8, color: isDark ? '#ffffff' : '#111827' }}>
              {restoreModal.title}
            </Text>
            <Text style={{ fontSize: 13.5, fontWeight: '600', textAlign: 'center', lineHeight: 20, marginBottom: 8, color: isDark ? '#a1a1aa' : '#6b7280' }}>
              {restoreModal.message}
            </Text>

            <Pressable
              disabled={isRestoring}
              onPress={() => {
                if (restoreModal.type === 'error') {
                  handleRestorePurchases();
                } else {
                  setRestoreModal((prev) => ({ ...prev, visible: false }));
                }
              }}
              style={({ pressed }) => ({
                width: '100%',
                paddingVertical: 15,
                borderRadius: 999,
                backgroundColor: PRIMARY_COLOR,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed || isRestoring ? 0.85 : 1,
              })}
            >
              {isRestoring ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={{ fontSize: 16, fontWeight: '800', letterSpacing: -0.2, color: '#ffffff' }}>
                  {restoreModal.type === 'success'
                    ? 'Okay, thank you'
                    : restoreModal.type === 'error'
                    ? 'Try again'
                    : 'OK, got it!'}
                </Text>
              )}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* â”€â”€ Clear Search History Modal (matching Restore Purchases Modal UI) â”€â”€ */}
      <Modal
        visible={showClearSearchModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowClearSearchModal(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 28,
          }}
          onPress={() => setShowClearSearchModal(false)}
        >
          <Pressable
            style={[
              {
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
              isDark
                ? { backgroundColor: '#121212', borderWidth: 1, borderColor: '#2b2b30' }
                : { backgroundColor: '#FAF8F6', borderWidth: 1, borderColor: '#e5e7eb' },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Warning Triangle Icon */}
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: isDark ? '#450a0a' : '#fee2e2',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <AlertTriangle size={32} color="#ef4444" strokeWidth={2} />
            </View>

            <Text
              style={{
                fontSize: 21,
                fontWeight: '800',
                letterSpacing: -0.3,
                textAlign: 'center',
                marginBottom: 8,
                color: isDark ? '#ffffff' : '#111827',
              }}
            >
              Clear Search History
            </Text>
            <Text
              numberOfLines={0}
              style={{
                width: '100%',
                flexShrink: 1,
                fontSize: 14,
                fontWeight: '600',
                textAlign: 'center',
                lineHeight: 21,
                marginBottom: 24,
                color: isDark ? '#a1a1aa' : '#6b7280',
              }}
            >
              Do you really want to delete your search history?
            </Text>

            <View style={{ flexDirection: 'row', width: '100%', gap: 12 }}>
              <Pressable
                onPress={() => setShowClearSearchModal(false)}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    paddingVertical: 15,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? '#27272a' : '#ffffff',
                    borderWidth: 1,
                    borderColor: isDark ? '#3f3f46' : '#e5e7eb',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.08,
                    shadowRadius: 4,
                    elevation: 3,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: isDark ? '#ffffff' : '#111827',
                  }}
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  await useSearchStore.getState().clearHistory();
                  setShowClearSearchModal(false);
                }}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    paddingVertical: 15,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: PRIMARY_COLOR,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.16,
                    shadowRadius: 5,
                    elevation: 3,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: '#ffffff',
                  }}
                >
                  Delete
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* â”€â”€ Allow Notification Modal (matches Purchase Restored UI) â”€â”€ */}
      <Modal
        visible={showNotificationModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowNotificationModal(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
          onPress={() => setShowNotificationModal(false)}
        >
          <Pressable
            style={[
              {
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
              isDark
                ? { backgroundColor: '#121212', borderWidth: 1, borderColor: '#2b2b30' }
                : { backgroundColor: '#FAF8F6', borderWidth: 1, borderColor: '#e5e7eb' },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: isDark ? '#2e1065' : '#f3e8ff',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <Bell size={32} color={PRIMARY_COLOR} strokeWidth={2} />
            </View>

            <Text
              style={{
                fontSize: 21,
                fontWeight: '800',
                letterSpacing: -0.3,
                textAlign: 'center',
                marginBottom: 8,
                color: isDark ? '#ffffff' : '#111827',
              }}
            >
              Allow notification?
            </Text>
            <Text
              style={{
                width: '100%',
                fontSize: 14,
                fontWeight: '600',
                textAlign: 'center',
                lineHeight: 20,
                marginBottom: 24,
                color: isDark ? '#a1a1aa' : '#6b7280',
              }}
            >
              Allow Glamly to send you new makeup styles via notification.
            </Text>

            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
              <Pressable
                onPress={() => {
                  setShowNotificationModal(false);
                  setNotificationsOn(false);
                  AsyncStorage.setItem('notifications_enabled', 'false');
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 15,
                  borderRadius: 999,
                  backgroundColor: isDark ? '#27272a' : '#ffffff',
                  borderWidth: 1,
                  borderColor: isDark ? '#3f3f46' : '#e5e7eb',
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.08,
                  shadowRadius: 8,
                  elevation: 4,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    letterSpacing: -0.2,
                    color: isDark ? '#f4f4f5' : '#111827',
                  }}
                >
                  Don&apos;t allow
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setShowNotificationModal(false);
                  setNotificationsOn(true);
                  await AsyncStorage.setItem('notifications_enabled', 'true');
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 15,
                  borderRadius: 999,
                  backgroundColor: PRIMARY_COLOR,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: PRIMARY_COLOR,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.25,
                  shadowRadius: 8,
                  elevation: 4,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    letterSpacing: -0.2,
                    color: '#ffffff',
                  }}
                >
                  Allow
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* â”€â”€ Delete Account Modal (with Warning & 'delete' input) â”€â”€ */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowDeleteModal(false)}
        >
          <Pressable
            style={[styles.modalCard, isDark ? styles.modalCardDark : styles.modalCardLight]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.modalIconWrap, isDark ? { backgroundColor: '#3f1f1f' } : { backgroundColor: '#fee2e2' }]}>
              <AlertTriangle size={28} color="#ef4444" strokeWidth={2.2} />
            </View>

            <Text style={[styles.modalTitle, isDark ? styles.textDark : styles.textLight]}>
              Delete Account
            </Text>

            <Text style={[styles.modalDescription, isDark ? styles.modalDescDark : styles.modalDescLight]}>
              Delete your account? All data and purchased credits will be lost, while your active plan remains until it expires.
            </Text>

            <Text style={[styles.deleteInstruction, isDark ? styles.deleteInstructionDark : styles.deleteInstructionLight]}>
              Type <Text style={{ fontWeight: '800', color: '#ef4444' }}>delete</Text> below to confirm:
            </Text>

            <TextInput
              key={`profile-delete-${showDeleteModal ? 'open' : 'closed'}`}
              style={[styles.deleteInput, isDark ? styles.deleteInputDark : styles.deleteInputLight]}
              placeholder="delete"
              placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
              defaultValue={deleteInputRef.current}
              onChangeText={(val) => {
                deleteInputRef.current = val;
                const matches = val.trim().toLowerCase() === 'delete';
                if (matches !== canDelete) {
                  setCanDelete(matches);
                }
              }}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              multiline={false}
              scrollEnabled={false}
              returnKeyType="done"
              blurOnSubmit={true}
            />

            <View style={styles.modalBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  isDark ? styles.cancelBtnDark : styles.cancelBtnLight,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
                onPress={() => {
                  deleteInputRef.current = '';
                  setCanDelete(false);
                  setShowDeleteModal(false);
                }}
              >
                <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { backgroundColor: canDelete ? '#ef4444' : (isDark ? '#27272a' : '#e5e7eb'), opacity: pressed ? 0.85 : 1 },
                ]}
                disabled={!canDelete}
                onPress={async () => {
                  if (canDelete) {
                    deleteInputRef.current = '';
                    setCanDelete(false);
                    setShowDeleteModal(false);
                    Alert.alert(
                      'Account Deleted',
                      'Your account and stored data have been completely deleted.',
                      [
                        {
                          text: 'OK',
                          onPress: async () => {
                            try {
                              await AsyncStorage.multiRemove([
                                'user_profile',
                                'notifications_enabled',
                                'user_onboarding_answers',
                                'cached_scans',
                              ]);
                              setName('');
                              nameRef.current = '';
                              setAvatarUri(null);
                              setNotificationsOn(false);
                              await useScanStore.getState().resetAccountData();
                              // Stack.Protected in _layout.tsx atomically purges (tabs)/profile
                              // and transitions once to onboarding with slide_from_left
                              await useOnboardingStore.getState().resetOnboarding();
                            } catch (e) {
                              console.error('Error clearing user data:', e);
                            }
                          },
                        },
                      ]
                    );
                  }
                }}
              >
                <Text style={[styles.confirmBtnText, { color: canDelete ? '#ffffff' : (isDark ? '#71717a' : '#9ca3af') }]}>Delete</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      {/* â”€â”€ Support Form Modal (Large Centered Modal with ScrollView) â”€â”€ */}
      <Modal
        visible={showSupportModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSupportModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowSupportModal(false)}
        >
          <Pressable
            style={[styles.largeModalCard, isDark ? styles.modalCardDark : styles.modalCardLight]}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ overflow: 'visible' }}
              contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 8 }}
            >
              {/* Header row */}
              <View style={styles.largeModalHeader}>
                <View style={[styles.modalIconWrap, isDark ? styles.modalIconWrapDark : styles.modalIconWrapLight]}>
                  <Headphones size={24} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalTitle, isDark ? styles.textDark : styles.textLight, { textAlign: 'left', marginBottom: 2 }]}>
                    Get Support
                  </Text>
                  <Text style={[styles.modalDescTwoLines, isDark ? styles.modalDescDark : styles.modalDescLight]}>
                    Tell us what issue you are facing and our support team will help you promptly.
                  </Text>
                </View>
              </View>

              {/* Name */}
              <Text style={[styles.formLabel, isDark ? styles.textDark : styles.textLight]}>Name</Text>
              <View style={[styles.inputContainer, isDark ? styles.cardDark : styles.cardLight]}>
                <TextInput
                  key={`support-name-${showSupportModal ? 'open' : 'closed'}`}
                  style={[styles.inputBox, isDark ? styles.inputTextDark : styles.inputTextLight]}
                  placeholder="Enter your name"
                  placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
                  defaultValue={supportNameRef.current}
                  onChangeText={(val) => { supportNameRef.current = val; }}
                  maxLength={24}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  multiline={false}
                  scrollEnabled={false}
                  returnKeyType="done"
                  blurOnSubmit={true}
                />
              </View>

              {/* Email */}
              <Text style={[styles.formLabel, isDark ? styles.textDark : styles.textLight, { marginTop: 14 }]}>Email</Text>
              <View style={[styles.inputContainer, isDark ? styles.cardDark : styles.cardLight]}>
                <TextInput
                  key={`support-email-${showSupportModal ? 'open' : 'closed'}`}
                  style={[styles.inputBox, isDark ? styles.inputTextDark : styles.inputTextLight]}
                  placeholder="Enter your email"
                  placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
                  defaultValue={supportEmailRef.current}
                  onChangeText={(val) => { supportEmailRef.current = val; }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  multiline={false}
                  scrollEnabled={false}
                  returnKeyType="done"
                  blurOnSubmit={true}
                />
              </View>

              {/* Message (Text Area) */}
              <Text style={[styles.formLabel, isDark ? styles.textDark : styles.textLight, { marginTop: 14 }]}>Your message</Text>
              <View style={[styles.textAreaContainer, isDark ? styles.cardDark : styles.cardLight]}>
                <TextInput
                  key={`support-issue-${showSupportModal ? 'open' : 'closed'}`}
                  style={[styles.inputBox, styles.textAreaBox, isDark ? styles.inputTextDark : styles.inputTextLight]}
                  placeholder="Describe your issue..."
                  placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
                  defaultValue={supportIssueRef.current}
                  onChangeText={(val) => {
                    supportIssueRef.current = val;
                    notifySupportMutatedRef.current();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  multiline={true}
                  returnKeyType="default"
                />
              </View>

              {/* Buttons */}
              <View style={[styles.modalBtnRow, { marginTop: 20 }]}>
                <Pressable
                  style={[styles.modalActionBtn, isDark ? styles.cancelBtnDark : styles.cancelBtnLight]}
                  onPress={() => setShowSupportModal(false)}
                >
                  <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                    Cancel
                  </Text>
                </Pressable>

                <MemoizedModalSubmitButton
                  primaryColor={primary}
                  isDark={isDark}
                  label="Submit"
                  checkFormValid={() => supportIssueRef.current.trim().length > 0}
                  registerFieldMutated={(cb) => { notifySupportMutatedRef.current = cb; }}
                  onPress={() => {
                    supportNameRef.current = '';
                    supportEmailRef.current = '';
                    supportIssueRef.current = '';
                    setShowSupportModal(false);
                    showProfileToast('Thanks for reaching out!');
                  }}
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* â”€â”€ Give Feedback Modal (Larger size with two-line subtitle & bigger textarea) â”€â”€ */}
      <Modal
        visible={showFeedbackModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFeedbackModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowFeedbackModal(false)}
        >
          <Pressable
            style={[styles.largeFeedbackModalCard, isDark ? styles.modalCardDark : styles.modalCardLight]}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ overflow: 'visible' }}
              contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 8 }}
            >
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.modalIconWrap, isDark ? styles.modalIconWrapDark : styles.modalIconWrapLight]}>
                  <MessageSquareHeart size={26} color={isDark ? '#a1a1aa' : '#6b7280'} strokeWidth={2} />
                </View>

                <Text style={[styles.modalTitle, isDark ? styles.textDark : styles.textLight]}>
                  Give Feedback
                </Text>

                <Text style={[styles.modalDescTwoLines, { textAlign: 'center', marginBottom: 18 }, isDark ? styles.modalDescDark : styles.modalDescLight]}>
                  We'd love to know what you think of Glamly and how we can make your experience even better!
                </Text>
              </View>

              {/* Feedback Description Area (Text Area) */}
              <View style={[styles.textAreaContainer, isDark ? styles.cardDark : styles.cardLight]}>
                <TextInput
                  key={`feedback-text-${showFeedbackModal ? 'open' : 'closed'}`}
                  style={[styles.inputBox, styles.textAreaBox, isDark ? styles.inputTextDark : styles.inputTextLight]}
                  placeholder="Write your feedback..."
                  placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
                  defaultValue={feedbackTextRef.current}
                  onChangeText={(val) => {
                    feedbackTextRef.current = val;
                    notifyFeedbackMutatedRef.current();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  multiline={true}
                  returnKeyType="default"
                />
              </View>

              <View style={[styles.modalBtnRow, { marginTop: 20 }]}>
                <Pressable
                  style={[styles.modalActionBtn, isDark ? styles.cancelBtnDark : styles.cancelBtnLight]}
                  onPress={() => setShowFeedbackModal(false)}
                >
                  <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                    Cancel
                  </Text>
                </Pressable>

                <MemoizedModalSubmitButton
                  primaryColor={primary}
                  isDark={isDark}
                  label="Submit"
                  checkFormValid={() => feedbackTextRef.current.trim().length > 0}
                  registerFieldMutated={(cb) => { notifyFeedbackMutatedRef.current = cb; }}
                  onPress={() => {
                    feedbackTextRef.current = '';
                    setShowFeedbackModal(false);
                    showProfileToast('Thank you for your feedback!');
                  }}
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <FavoriteToast
        visible={profileToast.visible}
        added={false}
        triggerKey={profileToast.key}
        message={profileToast.message}
        hideIcon
        onHide={() => setProfileToast((prev) => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bgLight: { backgroundColor: '#f5f5f7' },
  bgDark: { backgroundColor: '#121212' },

  /* Avatar */
  avatarSection: { alignItems: 'center', marginBottom: 4 },
  avatarWrap: {
    width: AVATAR_SIZE + 10,
    height: AVATAR_SIZE + 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 3.5,
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  editBtn: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: EDIT_SIZE,
    height: EDIT_SIZE,
    borderRadius: EDIT_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 5,
  },

  /* Content */
  content: { paddingTop: 16 },

  /* Section container â€” matches credits page layout logic */
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  textLight: { color: '#09090b' },
  textDark: { color: '#ffffff' },

  /* Card â€” uplifted like credits page calcCard */
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardLight: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb' },
  cardDark: { backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a' },
  inputCard: {
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  /* FAQ List and Cards â€” exactly matches credits page faqCard */
  faqList: {
    gap: 12,
  },
  faqCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  faqCardLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  faqCardDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  faqQuestionText: {
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
    letterSpacing: -0.2,
  },

  /* Text input container & box â€” clean native typography matching profile */
  inputContainer: {
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  textAreaContainer: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  inputBox: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Montserrat_500Medium',
    paddingHorizontal: 16,
    paddingVertical: 10,
    height: 48,
    includeFontPadding: false,
  },
  textAreaBox: {
    height: 80,
    maxHeight: 80,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  inputTextLight: { color: '#09090b' },
  inputTextDark: { color: '#ffffff' },

  /* Row (toggle rows) */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
  },
  labelWithInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoBtn: {
    padding: 2,
  },
  rowText: { fontSize: 16, fontWeight: '800' },

  /* Divider â€” inset on both sides so it doesn't touch card edges */
  divider: { height: 1, marginHorizontal: 16 },
  dividerLight: { backgroundColor: '#f3f4f6' },
  dividerDark: { backgroundColor: '#27272a' },

  /* Appearance option rows */
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
  optionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionText: { fontSize: 16, fontWeight: '800' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#d1d5db' },
  radioActive: { borderColor: Colors.light.primary, borderWidth: 6 },

  /* FAQ chevron circle */
  faqChevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chevronCircleLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  chevronCircleDark: {
    backgroundColor: '#27272a',
    borderWidth: 1,
    borderColor: '#3f3f46',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },

  /* Modal */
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
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalDescription: {
    fontSize: 14,
    fontWeight: '600',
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
  modalCloseBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  modalCloseBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },

  /* Bottom Account Action Buttons (Side by Side) */
  accountActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 0,
  },
  accountBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 999,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  logoutBtnLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  logoutBtnDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  deleteBtn: {
    backgroundColor: '#ef4444',
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.2,
  },

  /* App Version Footer */
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 0,
  },
  versionLight: { color: '#9ca3af' },
  versionDark: { color: '#52525b' },

  /* Modal Icon Wraps */
  modalIconWrapLight: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalIconWrapDark: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },

  /* Modal Action Rows & Inputs */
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
    fontWeight: '800',
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  deleteInstruction: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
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
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Montserrat_500Medium',
    height: 48,
    includeFontPadding: false,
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

  /* Top Back Button Header */
  navBar: {
    paddingHorizontal: 20,
    paddingBottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 10,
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
  clearPillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPillText: {
    fontSize: 13,
    fontWeight: '800',
  },

  /* Support & Feedback Form Modal Inputs (legacy â€” kept for feedback modal) */
  formInput: {
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  formTextArea: {
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    fontSize: 15,
    fontWeight: '600',
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: 18,
  },

  /* Large Modal Card (Support Form) */
  largeModalCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '88%',
    borderRadius: 24,
    padding: 22,
    backgroundColor: '#FAF8F6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  largeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  modalDescTwoLines: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
    flexWrap: 'wrap',
  },

  /* Large Feedback Modal Card */
  largeFeedbackModalCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    borderRadius: 24,
    padding: 22,
    backgroundColor: '#FAF8F6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  largeFeedbackTextarea: {
    minHeight: 140,
    textAlignVertical: 'top',
    paddingTop: 14,
    paddingHorizontal: 16,
    fontSize: 14,
    fontWeight: '800',
  },

  /* Modal form field labels */
  formLabel: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 6,
    paddingLeft: 2,
  },
});
