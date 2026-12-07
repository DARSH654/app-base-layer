import React, { forwardRef, useCallback } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUniversalTheme } from '../theme/useTheme';

export interface UniversalBottomSheetProps {
  children?: React.ReactNode;
  onDismiss?: () => void;
  enableDynamicSizing?: boolean;
  snapPoints?: (string | number)[];
}

/**
 * Universal bottom sheet wrapper with a gray pill handle,
 * theme-aware background, and Android dynamic-sizing flash protection.
 */
export const UniversalBottomSheet = forwardRef<
  BottomSheetModal,
  UniversalBottomSheetProps
>(function UniversalBottomSheet(
  { children, onDismiss, enableDynamicSizing = true, snapPoints },
  ref
) {
  const theme = useUniversalTheme();
  const insets = useSafeAreaInsets();

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.45}
      />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onDismiss}
      enableDynamicSizing={enableDynamicSizing}
      snapPoints={snapPoints}
      detached={Platform.OS === 'android'}
      bottomInset={Platform.OS === 'android' ? insets.bottom : 0}
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: theme.backgroundElement,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      }}
      handleIndicatorStyle={styles.pill}
    >
      <BottomSheetView
        style={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        {children ?? <View style={styles.emptyPlaceholder} />}
      </BottomSheetView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  pill: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#9CA3AF',
    marginTop: 8,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  emptyPlaceholder: {
    height: 48,
  },
});
