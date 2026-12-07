import React from 'react';
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  FileText,
  Monitor,
  Moon,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react-native';
import { useIsDark, useUniversalTheme } from '../theme/useTheme';
import { useUniversalThemeStore, ThemeOption } from '../theme/themeStore';
import { AppText } from '../ui/AppText';
import { UniversalToast } from '../components/Toast';
import { DeleteModal } from '../components/DeleteModal';
import { RestorePurchaseModal } from '../components/RestorePurchaseModal';

const AVATAR_SIZE = 148;
const EDIT_SIZE = 36;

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

export interface UniversalProfileScreenProps {
  onRestorePurchases?: () => Promise<{
    title: string;
    message: string;
    type: 'info' | 'success' | 'error';
  }>;
  onDeleteAccount?: () => Promise<void>;
}

/**
 * Universal Profile screen preserving the exact card upliftment, typography,
 * theme switcher, permissions/notifications, legal links, and modals.
 */
export function UniversalProfileScreen({
  onRestorePurchases,
  onDeleteAccount,
}: UniversalProfileScreenProps) {
  const router = useRouter();
  const isDark = useIsDark();
  const theme = useUniversalTheme();
  const primary = theme.primary;
  const insets = useSafeAreaInsets();

  const selectedTheme = useUniversalThemeStore((s) => s.selectedOption);
  const setScheme = (newScheme: ThemeOption) => {
    useUniversalThemeStore.getState().setColorScheme(newScheme);
  };

  const [avatarUri, setAvatarUri] = React.useState<string | null>(null);
  const [name, setName] = React.useState('');
  const nameRef = React.useRef('');
  const [notificationsOn, setNotificationsOn] = React.useState(false);
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);
  const [isRestoring, setIsRestoring] = React.useState(false);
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
  const [toast, setToast] = React.useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });

  React.useEffect(() => {
    const loadProfile = async () => {
      try {
        const stored = await AsyncStorage.getItem('user_profile');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.name && parsed.name.trim()) {
            setName(parsed.name);
            nameRef.current = parsed.name;
          }
          if (parsed.avatarUri) setAvatarUri(parsed.avatarUri);
        }

        const storedNotif = await AsyncStorage.getItem('notifications_enabled');
        if (storedNotif === 'true') {
          if (Platform.OS === 'android' && Platform.Version >= 33) {
            const hasPerm = await PermissionsAndroid.check(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
            );
            setNotificationsOn(hasPerm);
          } else {
            setNotificationsOn(true);
          }
        }
      } catch {
        setNotificationsOn(false);
      }
    };
    loadProfile();
  }, []);

  const saveProfileData = async (updatedName: string, updatedAvatar: string | null) => {
    try {
      await AsyncStorage.setItem(
        'user_profile',
        JSON.stringify({ name: updatedName || '', avatarUri: updatedAvatar })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleNameChange = (text: string) => {
    const limited = text.slice(0, 24);
    nameRef.current = limited;
    saveProfileData(limited, avatarUri);
  };

  const handleAvatarChange = (uri: string | null) => {
    setAvatarUri(uri);
    saveProfileData(nameRef.current, uri);
  };

  const handlePickImage = () => {
    const options: any[] = [
      {
        text: 'Camera',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') {
            Alert.alert('Permission needed', 'Camera access is required.');
            return;
          }
          const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!result.canceled && result.assets?.length) {
            handleAvatarChange(result.assets[0].uri);
          }
        },
      },
      {
        text: 'Gallery',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') {
            Alert.alert('Permission needed', 'Gallery access is required.');
            return;
          }
          const result = await ImagePicker.launchImageLibraryAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!result.canceled && result.assets?.length) {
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

  const handleToggleNotifications = async (val: boolean) => {
    if (val) {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        const isGranted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (!isGranted) {
          const result = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
          const granted = result === PermissionsAndroid.RESULTS.GRANTED;
          setNotificationsOn(granted);
          await AsyncStorage.setItem('notifications_enabled', String(granted));
          return;
        }
      }
      setNotificationsOn(true);
      await AsyncStorage.setItem('notifications_enabled', 'true');
      setToast({ visible: true, message: 'Notifications enabled' });
    } else {
      setNotificationsOn(false);
      await AsyncStorage.setItem('notifications_enabled', 'false');
    }
  };

  const handleRestore = async () => {
    if (isRestoring) return;
    setIsRestoring(true);
    try {
      if (onRestorePurchases) {
        const res = await onRestorePurchases();
        setRestoreModal({ visible: true, ...res });
      } else {
        setRestoreModal({
          visible: true,
          title: 'No Purchases Found',
          message: `We couldn't find any active subscription for your ${
            Platform.OS === 'ios' ? 'App Store' : 'Google Play'
          } account.`,
          type: 'info',
        });
      }
    } catch {
      setRestoreModal({
        visible: true,
        title: 'Restore Failed',
        message: "Couldn't restore purchase. Please check your internet connection.",
        type: 'error',
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleConfirmDelete = async () => {
    setShowDeleteModal(false);
    await AsyncStorage.multiRemove(['user_profile', 'notifications_enabled']);
    setName('');
    nameRef.current = '';
    setAvatarUri(null);
    setNotificationsOn(false);
    if (onDeleteAccount) {
      await onDeleteAccount();
    }
    setToast({ visible: true, message: 'Account data cleared' });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.navBar, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            isDark ? styles.navCircleBtnDark : styles.navCircleBtnLight,
          ]}
        >
          <ChevronLeft
            size={22}
            color={isDark ? '#ffffff' : '#09090b'}
            strokeWidth={2.5}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: 0,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 24,
        }}
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrap}>
            <Pressable
              onPress={handlePickImage}
              style={({ pressed }) => [
                styles.avatarRing,
                { opacity: pressed ? 0.85 : 1 },
              ]}
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <View
                  style={[
                    styles.avatarPlaceholder,
                    { backgroundColor: theme.backgroundElement },
                  ]}
                >
                  <User size={56} color={primary} strokeWidth={1.8} />
                </View>
              )}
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
            <Pressable
              style={[styles.editBtn, { backgroundColor: primary }]}
              onPress={handlePickImage}
              hitSlop={10}
            >
              <Pencil size={15} color="#fff" strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>

        {/* Name */}
        <View style={styles.section}>
          <AppText style={[styles.sectionTitle, { color: theme.text }]}>
            Name
          </AppText>
          <View style={[styles.inputContainer, isDark ? styles.cardDark : styles.cardLight]}>
            <TextInput
              key={`universal-profile-name-${name ? 'loaded' : 'empty'}`}
              style={[styles.inputBox, { color: theme.text }]}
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

        {/* Appearance */}
        <View style={styles.section}>
          <AppText style={[styles.sectionTitle, { color: theme.text }]}>
            Appearance
          </AppText>
          <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
            {(
              [
                { key: 'light', label: 'Light', Icon: Sun },
                { key: 'dark', label: 'Dark', Icon: Moon },
                { key: 'system', label: 'System', Icon: Monitor },
              ] as const
            ).map(({ key, label, Icon }, idx) => {
              const active = selectedTheme === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setScheme(key)}
                  style={[
                    styles.row,
                    idx > 0 && [
                      styles.rowBorder,
                      { borderTopColor: theme.border },
                    ],
                  ]}
                >
                  <View style={styles.rowLeft}>
                    <Icon
                      size={20}
                      color={active ? primary : theme.textSecondary}
                    />
                    <AppText style={[styles.rowLabel, { color: theme.text }]}>
                      {label}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      { borderColor: active ? primary : theme.textSecondary },
                    ]}
                  >
                    {active && (
                      <View
                        style={[styles.radioInner, { backgroundColor: primary }]}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Notifications & Permissions */}
        <View style={styles.section}>
          <AppText style={[styles.sectionTitle, { color: theme.text }]}>
            Preferences
          </AppText>
          <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Bell size={20} color={primary} />
                <AppText style={[styles.rowLabel, { color: theme.text }]}>
                  Notifications
                </AppText>
              </View>
              <ToggleSwitch
                value={notificationsOn}
                onValueChange={handleToggleNotifications}
                activeColor={primary}
                isDark={isDark}
              />
            </View>
            <Pressable
              onPress={() => Linking.openSettings()}
              style={[styles.row, styles.rowBorder, { borderTopColor: theme.border }]}
            >
              <View style={styles.rowLeft}>
                <ShieldCheck size={20} color={primary} />
                <AppText style={[styles.rowLabel, { color: theme.text }]}>
                  App Permissions
                </AppText>
              </View>
              <ChevronRight size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* Purchases & Account */}
        <View style={styles.section}>
          <AppText style={[styles.sectionTitle, { color: theme.text }]}>
            Account
          </AppText>
          <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
            <Pressable onPress={handleRestore} style={styles.row}>
              <View style={styles.rowLeft}>
                <RotateCcw size={20} color={primary} />
                <AppText style={[styles.rowLabel, { color: theme.text }]}>
                  Restore Purchases
                </AppText>
              </View>
              <ChevronRight size={18} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => setShowDeleteModal(true)}
              style={[styles.row, styles.rowBorder, { borderTopColor: theme.border }]}
            >
              <View style={styles.rowLeft}>
                <Trash2 size={20} color="#ef4444" />
                <AppText style={[styles.rowLabel, { color: '#ef4444' }]}>
                  Delete Account
                </AppText>
              </View>
              <ChevronRight size={18} color="#ef4444" />
            </Pressable>
          </View>
        </View>

        {/* Legal */}
        <View style={styles.section}>
          <AppText style={[styles.sectionTitle, { color: theme.text }]}>
            Legal
          </AppText>
          <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
            {[
              { label: 'Privacy Policy', route: '/privacy-policy' },
              { label: 'Terms of Service', route: '/terms-of-service' },
              { label: 'Refund & Cancellation', route: '/refund-cancellation' },
              { label: 'Data Deletion Policy', route: '/data-deletion' },
            ].map((item, idx) => (
              <Pressable
                key={item.route}
                onPress={() => router.push(item.route as any)}
                style={[
                  styles.row,
                  idx > 0 && [
                    styles.rowBorder,
                    { borderTopColor: theme.border },
                  ],
                ]}
              >
                <View style={styles.rowLeft}>
                  <FileText size={20} color={theme.textSecondary} />
                  <AppText style={[styles.rowLabel, { color: theme.text }]}>
                    {item.label}
                  </AppText>
                </View>
                <ChevronRight size={18} color={theme.textSecondary} />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      <RestorePurchaseModal
        visible={restoreModal.visible}
        title={restoreModal.title}
        message={restoreModal.message}
        type={restoreModal.type}
        isRestoring={isRestoring}
        onClose={() => setRestoreModal((prev) => ({ ...prev, visible: false }))}
        onRetry={handleRestore}
      />

      <DeleteModal
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleConfirmDelete}
      />

      <UniversalToast
        visible={toast.visible}
        message={toast.message}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  navBar: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleBtnLight: { backgroundColor: '#ffffff' },
  navCircleBtnDark: { backgroundColor: '#212225' },
  avatarSection: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
  },
  avatarImg: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarPlaceholder: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: EDIT_SIZE,
    height: EDIT_SIZE,
    borderRadius: EDIT_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#ffffff',
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  card: {
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  cardLight: {
    backgroundColor: '#ffffff',
  },
  cardDark: {
    backgroundColor: '#1c1c1e',
  },
  inputContainer: {
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 52,
    justifyContent: 'center',
  },
  inputBox: {
    fontSize: 15,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
