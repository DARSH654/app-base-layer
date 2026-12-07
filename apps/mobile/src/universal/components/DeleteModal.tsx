import React from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { useIsDark } from '../theme/useTheme';
import { AppText } from '../ui/AppText';

export interface DeleteModalProps {
  visible: boolean;
  title?: string;
  description?: string;
  confirmKeyword?: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * Universal Delete Account confirmation modal with typed-keyword confirmation.
 * Uses defaultValue + useRef + dynamic key for Android TextInput stability.
 */
export function DeleteModal({
  visible,
  title = 'Delete Account',
  description = 'Delete your account? All data and purchased credits will be lost, while your active plan remains until it expires.',
  confirmKeyword = 'delete',
  onClose,
  onConfirm,
}: DeleteModalProps) {
  const isDark = useIsDark();
  const [canDelete, setCanDelete] = React.useState(false);
  const deleteInputRef = React.useRef('');

  const handleClose = () => {
    deleteInputRef.current = '';
    setCanDelete(false);
    onClose();
  };

  const handleConfirm = async () => {
    if (!canDelete) return;
    deleteInputRef.current = '';
    setCanDelete(false);
    await onConfirm();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={handleClose}>
        <Pressable
          style={[
            styles.modalCard,
            isDark ? styles.modalCardDark : styles.modalCardLight,
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View
            style={[
              styles.modalIconWrap,
              isDark
                ? { backgroundColor: '#3f1f1f' }
                : { backgroundColor: '#fee2e2' },
            ]}
          >
            <AlertTriangle size={28} color="#ef4444" strokeWidth={2.2} />
          </View>

          <AppText
            style={[
              styles.modalTitle,
              isDark ? styles.textDark : styles.textLight,
            ]}
          >
            {title}
          </AppText>

          <AppText
            style={[
              styles.modalDescription,
              isDark ? styles.modalDescDark : styles.modalDescLight,
            ]}
          >
            {description}
          </AppText>

          <AppText
            style={[
              styles.deleteInstruction,
              isDark
                ? styles.deleteInstructionDark
                : styles.deleteInstructionLight,
            ]}
          >
            Type{' '}
            <AppText style={{ fontWeight: '800', color: '#ef4444' }}>
              {confirmKeyword}
            </AppText>{' '}
            below to confirm:
          </AppText>

          <TextInput
            key={`universal-delete-${visible ? 'open' : 'closed'}`}
            style={[
              styles.deleteInput,
              isDark ? styles.deleteInputDark : styles.deleteInputLight,
            ]}
            placeholder={confirmKeyword}
            placeholderTextColor={isDark ? '#71717a' : '#9ca3af'}
            defaultValue={deleteInputRef.current}
            onChangeText={(val) => {
              deleteInputRef.current = val;
              const matches =
                val.trim().toLowerCase() === confirmKeyword.toLowerCase();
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
              onPress={handleClose}
            >
              <AppText
                style={[
                  styles.cancelBtnText,
                  isDark ? styles.textDark : styles.textLight,
                ]}
              >
                Cancel
              </AppText>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.modalActionBtn,
                {
                  backgroundColor: canDelete
                    ? '#ef4444'
                    : isDark
                    ? '#27272a'
                    : '#e5e7eb',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              disabled={!canDelete}
              onPress={handleConfirm}
            >
              <AppText
                style={[
                  styles.confirmBtnText,
                  {
                    color: canDelete
                      ? '#ffffff'
                      : isDark
                      ? '#71717a'
                      : '#9ca3af',
                  },
                ]}
              >
                Delete
              </AppText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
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
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  modalDescLight: { color: '#6b7280' },
  modalDescDark: { color: '#a1a1aa' },
  deleteInstruction: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  deleteInstructionLight: { color: '#374151' },
  deleteInstructionDark: { color: '#d4d4d8' },
  deleteInput: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 20,
  },
  deleteInputLight: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    color: '#09090b',
  },
  deleteInputDark: {
    backgroundColor: '#18181b',
    borderColor: '#2b2b30',
    color: '#ffffff',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalActionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnLight: { backgroundColor: '#e5e7eb' },
  cancelBtnDark: { backgroundColor: '#27272a' },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  textLight: { color: '#09090b' },
  textDark: { color: '#ffffff' },
});
