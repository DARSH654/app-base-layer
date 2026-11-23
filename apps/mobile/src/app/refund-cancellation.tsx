import React from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/AppText';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

export default function RefundCancellationScreen() {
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
          Refund &amp; Cancellation
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          1. Official Billing Platform &amp; Payment Processor
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          All in-app purchases, credit bundles, aesthetic passes, and recurring VIP Pro subscriptions within Glamly are processed exclusively through the official Google Play Store In-App Billing system. Glamly is an AI makeup and styling platform and does not maintain direct access to, process, or store your payment cards, UPI accounts, banking details, or financial credentials.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          2. Transparent Subscription Cancellation Policy
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          You maintain unconditional freedom to terminate or cancel subscription auto-renewal at any time without fees, penalties, or questions asked. Because recurring subscriptions are managed directly by Google, cancellations must be completed via your Google Play account settings:
          {'\n\n'}1. Launch the Google Play Store on your Android phone or tablet.
          {'\n'}2. Tap your Profile Avatar located at the upper-right corner of the screen.
          {'\n'}3. Select &quot;Payments &amp; subscriptions&quot; and then tap &quot;Subscriptions&quot;.
          {'\n'}4. Locate and select Glamly from your active subscriptions list.
          {'\n'}5. Tap &quot;Cancel subscription&quot; and follow the on-screen confirmation prompts.
          {'\n\n'}Important: Cancelling a subscription halts future recurring renewal charges. You will continue to enjoy complete access to all VIP Pro styling tools and features until the expiration date of your current paid billing cycle.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          3. Consumable Credit Packs &amp; Digital Generation Tokens
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Generation credit packages (such as Starter, Creator, and Pro Top-Up packs) represent instant digital goods delivered immediately into your app wallet upon successful transaction confirmation. 
          {'\n\n'}• Once generation credits have been consumed to render AI makeover photos, haircuts, or aesthetic looks, they cannot be cancelled, restored, refunded, or redeemed for cash.
          {'\n'}• If technical failure occurs during an AI rendering session (e.g., connection drop or engine timeout), consumed credits are designed to be automatically returned to your available local balance.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          4. Google Play Standard Refund Procedure
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          Because transactions occur through Google Play, all refund assessments and disbursements are governed by Google Play’s official commercial refund policies:
          {'\n\n'}• Within 48 Hours of Purchase: You can file for an immediate automated refund directly through Google Play by navigating to play.google.com/store/account/orderhistory, locating your Glamly transaction, selecting &quot;Report a problem&quot;, and picking the appropriate reason.
          {'\n\n'}• Beyond 48 Hours: Google Play handles exceptions according to their regional consumer protection guidelines. If you encounter issues, you may also contact Glamly support with your official purchase receipt for technical assistance.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          5. Restoring Active Purchases Across Devices
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          If you upgrade your phone, reinstall Glamly, or switch Android devices under the same Google account, you can quickly reinstate your entitlements. Simply navigate to the Profile screen and tap &quot;Restore Purchases&quot;. Our system will authenticate with Google Play’s licensing service and re-activate your VIP subscription immediately without duplicate charges.
        </Text>

        <Text style={[styles.sectionHeading, isDark ? styles.textDark : styles.textLight]}>
          6. Dedicated Support &amp; Billing Assistance
        </Text>
        <Text style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}>
          If you experienced an accidental double charge, unfulfilled credit credit delivery, or billing discrepancies, our support team is available to assist you. When contacting us, please provide your Google Play Order Number (beginning with GPA.XXXX-XXXX-XXXX-XXXXX):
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
