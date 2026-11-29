import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { transactionId, plan, action, amount } = await req.json();
    if (!transactionId || typeof transactionId !== 'string' || transactionId.trim().length < 4) {
      return jsonResponse({ error: 'INVALID_TRANSACTION_ID' }, 400);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    if (action === 'delete_wallet') {
      const { error } = await admin
        .from('subscription_wallets')
        .delete()
        .eq('store_transaction_id', transactionId.trim());
      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }
      return jsonResponse({ deleted: true }, 200);
    }

    if (action === 'add_credits') {
      const creditAmount = typeof amount === 'number' ? Math.floor(amount) : 0;
      if (creditAmount <= 0) {
        return jsonResponse({ error: 'INVALID_CREDIT_AMOUNT' }, 400);
      }
      const { data, error } = await admin.rpc('add_purchased_credits', {
        p_tx_id: transactionId.trim(),
        p_amount: creditAmount,
      });
      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }
      const wallet = Array.isArray(data) ? data[0] : data;
      return jsonResponse({ wallet }, 200);
    }

    const { data, error } = await admin.rpc('sync_subscription_wallet', {
      p_tx_id: transactionId.trim(),
      p_plan: typeof plan === 'string' ? plan : 'yearly',
    });

    if (error) {
      return jsonResponse({ error: error.message }, 500);
    }

    const wallet = Array.isArray(data) ? data[0] : data;
    return jsonResponse({ wallet }, 200);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || 'INTERNAL_ERROR' }, 500);
  }
});
