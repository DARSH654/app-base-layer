import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

const REVIEW_REQUESTED_KEY = 'glamly_store_review_requested_v1';

/**
 * Centralized In-App Review rules for Glamly.
 *
 * Rules:
 * 1. Never prompt twice: if the user was already prompted (as a free user or paid user),
 *    do not prompt again.
 * 2. Paid users: prompt right after they close CompareSheet for the first time
 *    after generating an AI makeup look.
 * 3. Free users: (reserved for future micro-win trigger; shares the same flag so
 *    a converted paid user who already reviewed as free is never re-prompted).
 */
export async function maybeRequestReviewAfterCompareClose(
  isPro: boolean,
  hasGeneratedPhoto: boolean,
): Promise<void> {
  if (!isPro || !hasGeneratedPhoto) return;

  try {
    const alreadyRequested = await AsyncStorage.getItem(REVIEW_REQUESTED_KEY);
    if (alreadyRequested === 'true') return;

    const isAvailable = await StoreReview.isAvailableAsync();
    if (!isAvailable) return;

    // Mark before requesting so we never double-prompt even if the OS rate-limits
    await AsyncStorage.setItem(REVIEW_REQUESTED_KEY, 'true');
    await StoreReview.requestReview();
  } catch {
    // Non-fatal: in-app review is best-effort
  }
}

/**
 * Free user trigger: called once when a free user scrolls down the home feed
 * just before hitting the paywall. Shares the same REVIEW_REQUESTED_KEY so
 * if they later upgrade to Pro, CompareSheet will NOT re-prompt them.
 */
export async function maybeRequestReviewForFreeScroll(isPro: boolean): Promise<void> {
  if (isPro) return;

  try {
    const alreadyRequested = await AsyncStorage.getItem(REVIEW_REQUESTED_KEY);
    if (alreadyRequested === 'true') return;

    const isAvailable = await StoreReview.isAvailableAsync();
    if (!isAvailable) return;

    await AsyncStorage.setItem(REVIEW_REQUESTED_KEY, 'true');
    await StoreReview.requestReview();
  } catch {
    // Non-fatal: in-app review is best-effort
  }
}
