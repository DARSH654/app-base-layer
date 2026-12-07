import React from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { CreditCard } from 'lucide-react-native';
import { useIsDark, useUniversalTheme } from '../theme/useTheme';
import { AppText } from '../ui/AppText';

export interface RestorePurchaseModalProps {
  visible: boolean;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'error';
  isRestoring?: boolean;
  onClose: () => void;
  onRetry?: () => void;
}

/**
 * Universal Restore Purchases modal matching the exact production UI.
 */
export function RestorePurchaseModal({
  visible,
  title,
  message,
  type = 'info',
  isRestoring = false,
  onClose,
  onRetry,
}: RestorePurchaseModalProps) {
  const isDark = useIsDark();
  const theme = useUniversalTheme();
  const primaryColor = theme.primary;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.55)',
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 28,
        }}
        onPress={onClose}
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
          <View
            style={{
              width: 68,
              height: 68,
              borderRadius: 34,
              backgroundColor:
                type === 'success'
                  ? isDark
                    ? '#052e16'
                    : '#dcfce7'
                  : type === 'error'
                  ? isDark
                    ? '#450a0a'
                    : '#fee2e2'
                  : isDark
                  ? '#2e1065'
                  : '#f3e8ff',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
            }}
          >
            <CreditCard
              size={32}
              color={
                type === 'success'
                  ? '#16a34a'
                  : type === 'error'
                  ? '#dc2626'
                  : primaryColor
              }
              strokeWidth={2}
            />
          </View>

          <AppText
            style={{
              fontSize: 21,
              fontWeight: '800',
              letterSpacing: -0.3,
              textAlign: 'center',
              marginBottom: 8,
              color: isDark ? '#ffffff' : '#111827',
            }}
          >
            {title}
          </AppText>
          <AppText
            style={{
              fontSize: 13.5,
              fontWeight: '600',
              textAlign: 'center',
              lineHeight: 20,
              marginBottom: 8,
              color: isDark ? '#a1a1aa' : '#6b7280',
            }}
          >
            {message}
          </AppText>

          <Pressable
            disabled={isRestoring}
            onPress={() => {
              if (type === 'error' && onRetry) {
                onRetry();
              } else {
                onClose();
              }
            }}
            style={({ pressed }) => ({
              width: '100%',
              paddingVertical: 15,
              borderRadius: 999,
              backgroundColor: primaryColor,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed || isRestoring ? 0.85 : 1,
            })}
          >
            {isRestoring ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <AppText
                style={{
                  fontSize: 16,
                  fontWeight: '800',
                  letterSpacing: -0.2,
                  color: '#ffffff',
                }}
              >
                {type === 'success'
                  ? 'Okay, thank you'
                  : type === 'error'
                  ? 'Try again'
                  : 'OK, got it!'}
              </AppText>
            )}
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
