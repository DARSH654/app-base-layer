import { Alert } from 'react-native';

export type CreditPackId = 'pack_pro' | 'pack_starter';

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

export async function executeCreditPackPurchase({
  packId,
  purchase,
  addTokens,
  onSuccess,
}: {
  packId: CreditPackId;
  purchase: (productId: string) => Promise<any>;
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
