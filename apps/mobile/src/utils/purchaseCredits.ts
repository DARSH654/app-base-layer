import { Alert, Platform } from 'react-native';

export type CreditPackId = 'pack_pro' | 'pack_starter';

/**
 * Infers the user's actual active subscription tier ('weekly' | 'yearly') from
 * Superwall's CustomerInfo snapshot so background syncs and restores never
 * guess the wrong plan when local state was cleared.
 */
export function detectActivePlanFromCustomerInfo(
  customerInfo: {
    activeSubscriptionProductIds?: string[];
    subscriptions?: Array<{
      productId: string;
      isActive?: boolean;
      isRevoked?: boolean;
    }>;
  } | null | undefined,
): 'weekly' | 'yearly' | undefined {
  if (!customerInfo) return undefined;

  const activeIds: string[] = [
    ...(Array.isArray(customerInfo.activeSubscriptionProductIds)
      ? customerInfo.activeSubscriptionProductIds
      : []),
    ...(Array.isArray(customerInfo.subscriptions)
      ? customerInfo.subscriptions
          .filter((s) => s.isActive && !s.isRevoked)
          .map((s) => s.productId)
      : []),
  ];

  const normalized = activeIds.map((id) => String(id).toLowerCase());
  if (normalized.some((id) => id.includes('yearly'))) return 'yearly';
  if (normalized.some((id) => id.includes('weekly'))) return 'weekly';
  return undefined;
}

interface OwnedPurchase {
  productIds: string[];
  purchaseToken: string;
}

const PACK_CONFIG: Record<
  CreditPackId,
  { primaryId: string; fallbackId: string; credits: number }
> = {
  pack_pro: {
    primaryId: 'glamly_credits_150:sw-auto:sw-auto',
    fallbackId: 'glamly_credits_150',
    credits: 90,
  },
  pack_starter: {
    primaryId: 'glamly_credits_50:sw-auto:sw-auto',
    fallbackId: 'glamly_credits_50',
    credits: 30,
  },
};

// Module-level synchronous lock & cooldown prevents concurrent or double-tap purchases
// across CreditsScreen and CreditPackSheet simultaneously.
let isCreditPurchaseInFlight = false;
let lastCreditPurchaseAt = 0;
const PURCHASE_COOLDOWN_MS = 1_500;

/**
 * Consumes any owned Google Play in-app purchase tokens matching this pack
 * so Google Play marks the consumable as delivered and allows repeat purchases.
 */
async function consumeMatchingPurchases(
  config: { primaryId: string; fallbackId: string },
  queryInAppPurchases?: () => Promise<OwnedPurchase[]>,
  consume?: (purchaseToken: string) => Promise<string>,
  retryIfEmpty = false,
): Promise<void> {
  if (Platform.OS !== 'android' || !queryInAppPurchases || !consume) return;

  try {
    let owned = await queryInAppPurchases();
    const matchesPack = (item: OwnedPurchase) =>
      Array.isArray(item.productIds) &&
      item.productIds.some(
        (id) =>
          id === config.fallbackId ||
          id === config.primaryId ||
          id.startsWith(`${config.fallbackId}:`),
      );

    let matching = owned.filter(matchesPack);
    if (matching.length === 0 && retryIfEmpty) {
      await new Promise((r) => setTimeout(r, 350));
      owned = await queryInAppPurchases();
      matching = owned.filter(matchesPack);
    }

    for (const item of matching) {
      if (item.purchaseToken) {
        await consume(item.purchaseToken);
      }
    }
  } catch (err) {
    // Non-fatal: pre-purchase cleanup on next tap will also consume any leftover token
    console.warn('[purchaseCredits] consumeMatchingPurchases warning:', err);
  }
}

export async function executeCreditPackPurchase({
  packId,
  purchase,
  queryInAppPurchases,
  consume,
  addTokens,
  onSuccess,
}: {
  packId: CreditPackId;
  purchase: (productId: string) => Promise<any>;
  queryInAppPurchases?: () => Promise<OwnedPurchase[]>;
  consume?: (purchaseToken: string) => Promise<string>;
  addTokens: (amount: number) => void;
  onSuccess?: (packId: CreditPackId, addedCredits: number) => void;
}): Promise<boolean> {
  const now = Date.now();
  if (isCreditPurchaseInFlight || now - lastCreditPurchaseAt < PURCHASE_COOLDOWN_MS) {
    return false;
  }
  isCreditPurchaseInFlight = true;

  // Capture immutable pack config BEFORE any async boundary (prevents TOCTOU pack-swap)
  const config = PACK_CONFIG[packId];
  if (!config) {
    isCreditPurchaseInFlight = false;
    return false;
  }

  try {
    // 1. Consume any leftover unconsumed token for this pack before starting checkout
    //    so Google Play never blocks repeat purchases with "You already own this item."
    await consumeMatchingPurchases(config, queryInAppPurchases, consume, false);

    let result: any = null;
    try {
      result = await purchase(config.primaryId);
    } catch (primaryErr: any) {
      const msg = String(primaryErr?.message || '').toLowerCase();
      // Only fall back to base product ID if the primary ID was not found / unavailable
      if (msg.includes('cancel')) {
        return false;
      }
      result = await purchase(config.fallbackId);
    }

    if (result?.type === 'failed' && String(result?.error || '').toLowerCase().includes('product')) {
      result = await purchase(config.fallbackId);
    }

    // Consumables must strictly be 'purchased'. Never allow 'restored'.
    if (result && result.type === 'purchased') {
      lastCreditPurchaseAt = Date.now();
      addTokens(config.credits);
      void import('../store/scanStore').then(({ useScanStore }) =>
        useScanStore.getState().addPurchasedCreditsToCloud(config.credits)
      );
      // 2. Immediately consume the newly purchased token on Android so the user
      //    can buy this credit pack again unlimited times.
      await consumeMatchingPurchases(config, queryInAppPurchases, consume, true);

      Alert.alert(
        'Credits Added!',
        `Successfully added ${config.credits} credits to your account.`
      );
      onSuccess?.(packId, config.credits);
      return true;
    } else if (result && result.type === 'pending') {
      Alert.alert(
        'Payment Pending',
        'Your payment is still processing. Credits will be added once Play Store confirms it.'
      );
    } else if (result && result.type === 'failed') {
      Alert.alert('Purchase', result.error || 'Payment could not be completed.');
    }
    return false;
  } catch (e: any) {
    Alert.alert('Purchase', e?.message || 'Payment could not be completed.');
    return false;
  } finally {
    isCreditPurchaseInFlight = false;
  }
}
