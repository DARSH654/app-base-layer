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

// Module-level synchronous lock prevents concurrent purchases across
// CreditsScreen and CreditPackSheet simultaneously.
let isCreditPurchaseInFlight = false;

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
  if (isCreditPurchaseInFlight) return false;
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
    } catch {
      result = await purchase(config.fallbackId);
    }

    // Consumables must strictly be 'purchased'. Never allow 'restored'.
    if (result && result.type === 'purchased') {
      addTokens(config.credits);
      Alert.alert(
        'Credits Added!',
        `Successfully added ${config.credits} credits to your account.`
      );
      onSuccess?.(packId, config.credits);
      return true;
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
