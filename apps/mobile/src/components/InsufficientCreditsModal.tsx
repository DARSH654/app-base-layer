import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Text } from '@/components/AppText';
import { Zap } from 'lucide-react-native';
import { CreditPackSheet } from './CreditPackSheet';

export interface InsufficientCreditsModalProps {
  visible: boolean;
  isDark: boolean;
  primaryColor: string;
  selectedResolution: string;
  isPurchasing?: boolean;
  onClose: () => void;
  onGetCredits?: () => void;
}

export function InsufficientCreditsModal({
  visible,
  isDark,
  primaryColor,
  selectedResolution,
  isPurchasing = false,
  onClose,
  onGetCredits,
}: InsufficientCreditsModalProps) {
  const [creditPackVisible, setCreditPackVisible] = useState(false);

  const handleGetCreditsPress = () => {
    if (onGetCredits) {
      onGetCredits();
    } else {
      setCreditPackVisible(true);
    }
  };

  return (
    <>
      <Modal
        visible={visible && !creditPackVisible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={onClose}
        >
          <Pressable
            style={[
              styles.modalCard,
              isDark ? styles.modalCardDark : styles.modalCardLight,
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Uplifted circle with upgrade/thunder icon */}
            <View
              style={[
                styles.modalIconWrap,
                { backgroundColor: isDark ? '#2e1065' : '#f3e8ff' },
              ]}
            >
              <Zap size={26} color={primaryColor} fill={primaryColor} strokeWidth={2} />
            </View>

            <Text style={[styles.modalTitle, isDark ? styles.textDark : styles.textLight]}>
              Insufficient Credits
            </Text>

            <Text style={[styles.modalDescription, isDark ? styles.modalDescDark : styles.modalDescLight]}>
              You need more generation credits to render this look at {selectedResolution}. Upgrade now to unlock full access.
            </Text>

            {/* Actions Row: Cancel & Get Credits */}
            <View style={styles.modalBtnRow}>
              <Pressable
                style={[
                  styles.modalActionBtn,
                  isDark ? styles.cancelBtnDark : styles.cancelBtnLight,
                ]}
                onPress={onClose}
              >
                <Text style={[styles.cancelBtnText, isDark ? styles.textDark : styles.textLight]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                disabled={isPurchasing}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { backgroundColor: primaryColor, opacity: pressed || isPurchasing ? 0.85 : 1 },
                ]}
                onPress={handleGetCreditsPress}
              >
                {isPurchasing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmBtnText}>Get Credits</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Credit Pack Sheet self-contained directly inside this modal */}
      <CreditPackSheet
        visible={creditPackVisible}
        isDark={isDark}
        primaryColor={primaryColor}
        onClose={() => {
          setCreditPackVisible(false);
          onClose();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  modalDescription: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  modalDescLight: { color: '#6b7280' },
  modalDescDark: { color: '#a1a1aa' },
  textLight: { color: '#111827' },
  textDark: { color: '#ffffff' },

  modalBtnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
    marginTop: 6,
  },
  modalActionBtn: {
    flex: 1,
    paddingVertical: 15,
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
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
