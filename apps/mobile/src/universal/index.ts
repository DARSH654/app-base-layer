export {
  UniversalColors,
  UniversalLightTheme,
  UniversalDarkTheme,
  type UniversalThemeColor,
} from './theme/colors';

export {
  useUniversalThemeStore,
  type ThemeOption,
} from './theme/themeStore';

export {
  useUniversalColorScheme,
  useIsDark,
  useUniversalTheme,
} from './theme/useTheme';

export { SystemNavBar } from './ui/SystemNavBar';

export {
  UniversalAppShell,
  type UniversalAppShellProps,
} from './ui/AppShell';

export {
  AppText,
  TitleText,
  BodyText,
  UNIVERSAL_ROBOTO_FONTS,
  type AppTextProps,
} from './ui/AppText';

export {
  UniversalToast,
  type UniversalToastProps,
} from './components/Toast';

export {
  UniversalBottomSheet,
  type UniversalBottomSheetProps,
} from './components/BottomSheet';

export {
  UniversalBottomTabBar,
  type UniversalBottomTabBarProps,
  type UniversalTabItem,
} from './components/BottomTabBar';

export {
  DeleteModal,
  type DeleteModalProps,
} from './components/DeleteModal';

export {
  RestorePurchaseModal,
  type RestorePurchaseModalProps,
} from './components/RestorePurchaseModal';

export {
  UniversalProfileScreen,
  type UniversalProfileScreenProps,
} from './screens/ProfileScreen';

export {
  LegalPageLayout,
  type LegalPageLayoutProps,
  type LegalSection,
} from './screens/legal/LegalPageLayout';

export { UniversalPrivacyPolicyScreen } from './screens/legal/PrivacyPolicyScreen';
export { UniversalTermsOfServiceScreen } from './screens/legal/TermsOfServiceScreen';
export { UniversalRefundCancellationScreen } from './screens/legal/RefundCancellationScreen';
export { UniversalDataDeletionScreen } from './screens/legal/DataDeletionScreen';
