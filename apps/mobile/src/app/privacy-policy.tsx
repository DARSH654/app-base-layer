import React from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

export default function PrivacyPolicyScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, isDark ? styles.containerDark : styles.containerLight]}>
      {/* Top Header Bar */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          hitSlop={12}
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            isDark ? styles.backBtnDark : styles.backBtnLight,
            pressed && { opacity: 0.8 },
          ]}
        >
          <ChevronLeft size={24} color={isDark ? '#ffffff' : '#111827'} strokeWidth={2.8} />
        </Pressable>
        <Text style={[styles.headerTitle, isDark ? styles.textDark : styles.textLight]}>
          Privacy Policy
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          1. Overview &amp; Fundamental Philosophy
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Glamly is an advanced AI makeup and styling platform built from the ground up on privacy-first engineering. We believe that your personal photos, beauty preferences, style experimentation, and aesthetic data belong solely and exclusively to you. We do not require account sign-ups, passwords, phone numbers, social media logins, or personal contact details to access or use the application. Your personal creative sanctuary remains entirely your own.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          2. Local-First Encrypted On-Device Data Architecture
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          All core personal attributes—including your customized display name, chosen avatar image, routine check-ins, daily streaks, look preferences, saved transformations, and styling history—are stored solely on your device’s local sandboxed hardware using encrypted storage mechanisms. We do not transmit, sync, or harvest your private user profile or personal selfie assets into external cloud user databases.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          3. AI Generation, Model Processing &amp; Zero-Retention Guarantee
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          When you request an AI makeover, cosmetic enhancement, or visual aesthetic styling:
          {'\n\n'}• Secure Transmission: Your chosen photo is encrypted using enterprise-grade TLS/HTTPS protocols during direct transit to Google Gemini AI inference endpoints exclusively to calculate and render your requested style look.
          {'\n\n'}• Transient In-Memory Execution: Visual processing occurs strictly in transient volatile RAM memory. Once the generated look is returned to your device, the source image is purged from active processing queues.
          {'\n\n'}• Zero Model Training on User Data: Your selfies and facial captures are NEVER retained on remote servers, NEVER sold or shared with commercial brokers, and NEVER used to train foundational machine learning or generative AI models.
          {'\n\n'}• No Biometric Profiling: Glamly strictly does not construct biometric recognition databases, facial recognition vectors, identity surveillance matrices, or persistent biometric identifier maps.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          4. Device Hardware &amp; System Permissions
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Glamly requests access only to features essential for your creative workflow:
          {'\n\n'}• Camera Permission: Granted solely when you intentionally trigger real-time capture for an immediate makeup or styling session. Continuous background recording or passive monitoring is architecturally impossible.
          {'\n\n'}• Photo Library &amp; Storage: Accessed strictly to allow you to select portrait photos from your gallery for styling, or to download and export your finished high-resolution rendered creations.
          {'\n\n'}You retain full discretion to revoke, disable, or adjust these permissions at any time through your Android operating system settings.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          5. Payments, Subscriptions &amp; Financial Security
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          All financial transactions—including credit pack purchases, lifetime access, and ongoing VIP subscriptions—are administered entirely through Google Play In-App Billing. Glamly never requests, collects, intercepts, or retains your credit card details, bank information, billing addresses, or payment authentication credentials. All billing protocols adhere strictly to Google’s industry-standard financial PCI-DSS compliance frameworks.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          6. Analytics, Telemetry &amp; Crash Diagnostics
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          To maintain smooth frame rates, crash-free performance, and rapid AI rendering speeds, Glamly may collect depersonalized, aggregated technical telemetry (such as device OS version, GPU hardware capability tier, and anonymous crash logs). These telemetry signals contain no identifiable photos, names, or individual user footprints and serve solely to optimize software stability across diverse mobile devices.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          7. Total User Data Sovereignty &amp; Instant Erasure
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          You maintain full sovereignty over your information at all times. Tapping &quot;Wipe &amp; Delete All My Data Now&quot; in the Data Deletion section instantly and permanently purges all local storage entries, saved photos, and personalized records from your device memory. Alternatively, removing Glamly from your device clears all sandboxed application files immediately.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          8. Children&apos;s Online Privacy Protection
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Glamly does not knowingly solicit, collect, or store personal information from individuals under the age of 13. If you become aware that a child has provided personal information without verifiable parental consent, please notify our team immediately so we can enforce complete local deletion.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          9. Inquiries &amp; Privacy Governance
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          For formal privacy inquiries, compliance verification, or questions regarding our security protocols, our data governance team is available at:
          {'\n'}Email: support@glamly.com
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerDark: { backgroundColor: '#121212' },
  containerLight: { backgroundColor: '#F5F5F7' },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnDark: { backgroundColor: '#18181b', borderColor: '#27272a' },
  backBtnLight: { backgroundColor: '#ffffff', borderColor: '#e5e7eb' },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 22,
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  bodyText: {
    fontSize: 14.5,
    lineHeight: 23,
    fontWeight: '400',
  },
  textDark: { color: '#ffffff' },
  textLight: { color: '#111827' },
  subDark: { color: '#a1a1aa' },
  subLight: { color: '#4b5563' },
});
