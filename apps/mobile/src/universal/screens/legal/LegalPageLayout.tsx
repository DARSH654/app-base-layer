import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useIsDark } from '../../theme/useTheme';
import { AppText } from '../../ui/AppText';

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalPageLayoutProps {
  title: string;
  sections: LegalSection[];
}

/**
 * Shared layout for all universal legal screens (Privacy Policy, Terms, Refund, Data Deletion).
 */
export function LegalPageLayout({ title, sections }: LegalPageLayoutProps) {
  const isDark = useIsDark();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        isDark ? styles.containerDark : styles.containerLight,
      ]}
    >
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
          <ChevronLeft
            size={24}
            color={isDark ? '#ffffff' : '#111827'}
            strokeWidth={2.8}
          />
        </Pressable>
        <AppText
          style={[styles.headerTitle, isDark ? styles.textDark : styles.textLight]}
        >
          {title}
        </AppText>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {sections.map((section, idx) => (
          <View key={idx} style={styles.section}>
            <AppText
              style={[
                styles.sectionHeading,
                isDark ? styles.textDark : styles.textLight,
              ]}
            >
              {section.heading}
            </AppText>
            <AppText
              style={[styles.bodyText, isDark ? styles.subDark : styles.subLight]}
            >
              {section.body}
            </AppText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerLight: { backgroundColor: '#f5f5f7' },
  containerDark: { backgroundColor: '#121212' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnLight: { backgroundColor: '#ffffff' },
  backBtnDark: { backgroundColor: '#212225' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSpacer: { width: 40 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
  textLight: { color: '#09090b' },
  textDark: { color: '#ffffff' },
  subLight: { color: '#4b5563' },
  subDark: { color: '#a1a1aa' },
});
