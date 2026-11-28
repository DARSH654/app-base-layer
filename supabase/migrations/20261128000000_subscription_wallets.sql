-- Server-authoritative credit ledger keyed by store original transaction ID / purchase token.
-- Survives account deletion, app reinstall, and device wipes.

CREATE TABLE IF NOT EXISTS public.subscription_wallets (
  store_transaction_id TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'yearly' CHECK (plan IN ('weekly', 'monthly', 'yearly')),
  weekly_allowance INTEGER NOT NULL DEFAULT 20 CHECK (weekly_allowance >= 0),
  purchased_credits INTEGER NOT NULL DEFAULT 0 CHECK (purchased_credits >= 0),
  max_weekly_pool INTEGER NOT NULL DEFAULT 20 CHECK (max_weekly_pool > 0),
  last_refill_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.subscription_wallets ENABLE ROW LEVEL SECURITY;

-- No public anon policies: only service_role (Edge Functions) can read/write.

-- Sync or initialize a wallet, refilling weekly_allowance to max_weekly_pool if 7 days elapsed.
CREATE OR REPLACE FUNCTION public.sync_subscription_wallet(
  p_tx_id TEXT,
  p_plan TEXT DEFAULT 'yearly'
)
RETURNS TABLE (
  store_transaction_id TEXT,
  plan TEXT,
  weekly_allowance INTEGER,
  purchased_credits INTEGER,
  user_tokens INTEGER,
  max_weekly_pool INTEGER,
  last_refill_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
BEGIN
  INSERT INTO public.subscription_wallets (store_transaction_id, plan, weekly_allowance, purchased_credits, max_weekly_pool, last_refill_at, updated_at)
  VALUES (p_tx_id, COALESCE(NULLIF(p_plan, ''), 'yearly'), 20, 0, 20, v_now, v_now)
  ON CONFLICT (store_transaction_id) DO UPDATE
  SET
    plan = COALESCE(NULLIF(p_plan, ''), public.subscription_wallets.plan),
    weekly_allowance = CASE
      WHEN v_now - public.subscription_wallets.last_refill_at >= INTERVAL '7 days'
        THEN public.subscription_wallets.max_weekly_pool
      ELSE public.subscription_wallets.weekly_allowance
    END,
    last_refill_at = CASE
      WHEN v_now - public.subscription_wallets.last_refill_at >= INTERVAL '7 days'
        THEN v_now
      ELSE public.subscription_wallets.last_refill_at
    END,
    updated_at = v_now;

  RETURN QUERY
  SELECT
    w.store_transaction_id,
    w.plan,
    w.weekly_allowance,
    w.purchased_credits,
    (w.weekly_allowance + w.purchased_credits) AS user_tokens,
    w.max_weekly_pool,
    w.last_refill_at
  FROM public.subscription_wallets w
  WHERE w.store_transaction_id = p_tx_id;
END;
$$;

-- Atomically deduct credits (weekly_allowance first, then purchased_credits).
CREATE OR REPLACE FUNCTION public.deduct_wallet_credits(
  p_tx_id TEXT,
  p_amount INTEGER
)
RETURNS TABLE (
  success BOOLEAN,
  weekly_deducted INTEGER,
  purchased_deducted INTEGER,
  weekly_allowance INTEGER,
  purchased_credits INTEGER,
  user_tokens INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_weekly INTEGER;
  v_purchased INTEGER;
  v_from_weekly INTEGER;
  v_from_purchased INTEGER;
BEGIN
  IF p_amount <= 0 THEN
    RETURN QUERY SELECT FALSE, 0, 0, 0, 0, 0;
    RETURN;
  END IF;

  SELECT w.weekly_allowance, w.purchased_credits
  INTO v_weekly, v_purchased
  FROM public.subscription_wallets w
  WHERE w.store_transaction_id = p_tx_id
  FOR UPDATE;

  IF NOT FOUND OR (v_weekly + v_purchased) < p_amount THEN
    RETURN QUERY SELECT FALSE, 0, 0, COALESCE(v_weekly, 0), COALESCE(v_purchased, 0), COALESCE(v_weekly + v_purchased, 0);
    RETURN;
  END IF;

  v_from_weekly := LEAST(v_weekly, p_amount);
  v_from_purchased := p_amount - v_from_weekly;

  UPDATE public.subscription_wallets
  SET
    weekly_allowance = weekly_allowance - v_from_weekly,
    purchased_credits = purchased_credits - v_from_purchased,
    updated_at = NOW()
  WHERE store_transaction_id = p_tx_id
  RETURNING public.subscription_wallets.weekly_allowance, public.subscription_wallets.purchased_credits
  INTO v_weekly, v_purchased;

  RETURN QUERY SELECT TRUE, v_from_weekly, v_from_purchased, v_weekly, v_purchased, (v_weekly + v_purchased);
END;
$$;

-- Refund credits if AI generation fails.
CREATE OR REPLACE FUNCTION public.refund_wallet_credits(
  p_tx_id TEXT,
  p_weekly_amount INTEGER,
  p_purchased_amount INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.subscription_wallets
  SET
    weekly_allowance = LEAST(max_weekly_pool, weekly_allowance + GREATEST(0, p_weekly_amount)),
    purchased_credits = purchased_credits + GREATEST(0, p_purchased_amount),
    updated_at = NOW()
  WHERE store_transaction_id = p_tx_id;
END;
$$;

-- Add purchased credit pack tokens to a wallet.
CREATE OR REPLACE FUNCTION public.add_purchased_credits(
  p_tx_id TEXT,
  p_amount INTEGER
)
RETURNS TABLE (
  weekly_allowance INTEGER,
  purchased_credits INTEGER,
  user_tokens INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_amount <= 0 THEN
    RETURN QUERY SELECT 0, 0, 0;
    RETURN;
  END IF;

  INSERT INTO public.subscription_wallets (store_transaction_id, plan, weekly_allowance, purchased_credits, max_weekly_pool, last_refill_at, updated_at)
  VALUES (p_tx_id, 'yearly', 0, p_amount, 20, NOW(), NOW())
  ON CONFLICT (store_transaction_id) DO UPDATE
  SET
    purchased_credits = public.subscription_wallets.purchased_credits + p_amount,
    updated_at = NOW();

  RETURN QUERY
  SELECT w.weekly_allowance, w.purchased_credits, (w.weekly_allowance + w.purchased_credits)
  FROM public.subscription_wallets w
  WHERE w.store_transaction_id = p_tx_id;
END;
$$;
