import { createRef } from 'react';
import type { ScanOptionSheetRef } from '@/components/ScanOptionSheet';
import type { CompareSheetRef } from '@/components/CompareSheet';

/**
 * Global singleton refs so any screen can open sheets
 * without prop-drilling through the tab bar.
 */
export const globalScanSheetRef = createRef<ScanOptionSheetRef>();
export const globalCompareSheetRef = createRef<CompareSheetRef>();

/**
 * Callback ref wired by CustomTabBar so scrollable tab screens can smoothly
 * hide the floating bottom tab bar on scroll down and restore it on scroll up.
 */
export const setTabBarVisibleRef: { current: ((visible: boolean) => void) | null } = {
  current: null,
};

type TabBarListener = (visible: boolean) => void;
const tabBarListeners = new Set<TabBarListener>();

export function subscribeTabBarVisibility(listener: TabBarListener): () => void {
  tabBarListeners.add(listener);
  return () => {
    tabBarListeners.delete(listener);
  };
}

export function notifyTabBarVisibility(visible: boolean) {
  tabBarListeners.forEach((listener) => listener(visible));
}
