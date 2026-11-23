import React from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

export default function DataDeletionScreen() {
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
          Data Deletion Policy
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          1. 100% Local-First Data Architecture
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Glamly operates entirely on a strict local-first architecture as an AI makeup and styling platform. We do not store, synchronize, or transmit your personalized profile name, selected avatar photo, daily streak progress, styling records, or generation history to any remote cloud servers. All your data lives solely and exclusively on your physical phone’s encrypted local storage.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          2. How to Instantly Delete All Your Data
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Because all information resides locally on your device, you have complete control over data removal at any time without needing to request server permissions or wait for processing:
          {'\n\n'}1. Open your Android device Settings.
          {'\n'}2. Navigate to Apps (or App Management) &gt; Glamly.
          {'\n'}3. Tap Storage &amp; Cache.
          {'\n'}4. Tap Clear Storage and Clear Cache.
          {'\n\n'}Doing this immediately and permanently wipes every piece of local data, cached image, user preference, and profile detail from your phone.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          3. Total Deletion Upon Application Removal
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Alternatively, simply uninstalling Glamly from your Android device permanently destroys all local storage, cached photos, and preferences. Android automatically scrubs the sandboxed container completely upon app uninstallation.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          4. Remote AI Model Processing &amp; Ephemeral Memory
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          When photos are submitted for AI makeover or styling enhancements, image packets are streamed via encrypted TLS connections directly to AI inference models and cleared from volatile memory immediately upon delivery. No persistent copies, facial recognition databases, or biometric templates are ever retained.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          5. Contact Support for Inquiries
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          If you have any questions regarding your data privacy or local storage hygiene, contact our team:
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
