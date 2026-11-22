import { createRef } from 'react';
import type { ScanOptionSheetRef } from '@/components/ScanOptionSheet';
import type { CompareSheetRef } from '@/components/CompareSheet';

/**
 * Global singleton refs so any screen can open sheets
 * without prop-drilling through the tab bar.
 */
export const globalScanSheetRef = createRef<ScanOptionSheetRef>();
export const globalCompareSheetRef = createRef<CompareSheetRef>();
