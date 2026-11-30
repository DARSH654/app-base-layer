import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESOLUTION_COSTS: Record<string, number> = {
  'High Quality': 2,
  'Full HD Quality': 4,
  'Cinema 4K Ultra': 8,
};

const ALLOWED_RESOLUTIONS = new Set(['High Quality', 'Full HD Quality', 'Cinema 4K Ultra']);
const ALLOWED_INTENSITIES = new Set(['Low', 'Normal', 'High']);
const MAX_RAW_BODY_BYTES = 7_500_000;
const MAX_BASE64_CHARS = 7_000_000; // ~5 MB raw input selfie cap
const MIN_COOLDOWN_MS = 3_000;
const HOURLY_WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 20;
const GEMINI_TIMEOUT_MS = 45_000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Per-isolate rate limit & concurrency tracking
const inFlightClients = new Set<string>();
const clientHistory = new Map<string, number[]>();

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function sanitizeStyleName(raw: string): string {
  return raw.replace(/[^A-Za-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function buildServerMakeupPrompt(
  style: string,
  resolution: string,
  intensity: string,
  preserveSkinTone: boolean
): string {
  const intensityInstruction =
    intensity === 'Low'
      ? 'Apply a soft, sheer, subtle makeup intensity.'
      : intensity === 'High'
      ? 'Apply a bold, high-impact, heavily pigmented editorial makeup intensity.'
      : 'Apply a balanced, natural editorial makeup intensity.';

  const skinInstruction = preserveSkinTone
    ? 'Strictly preserve the exact natural skin tone, undertone, facial structure, and lighting of the uploaded person.'
    : 'Adapt and harmonize the skin tone to match the reference makeup aesthetic and lighting while preserving facial identity.';

  const detailHint =
    resolution === 'Cinema 4K Ultra'
      ? 'Render at ultra-sharp 4K studio detail with hyper-realistic skin texture and fine cosmetic finish.'
      : resolution === 'Full HD Quality'
      ? 'Render at sharp 2K Full HD portrait quality with refined cosmetic detail.'
      : 'Render at crisp 1K high quality with clean realistic detail.';

  return [
    `Edit this exact photo by applying "${style}" makeup (eyes, lips, cheeks, brows, colors), allowing subtle heroine-style hair/expression polish only if it naturally complements the look.`,
    intensityInstruction,
    'Keep the exact same person, face, body pose/position, clothing, lighting, and background completely unchanged—do not crop or replace the background or person.',
    skinInstruction,
    detailHint,
    'Photorealistic editorial beauty photography, no artifacts.',
  ].join(' ');
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const contentType = req.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse({ error: 'UNSUPPORTED_MEDIA_TYPE' }, 415);
  }

  const clientKey =
    req.headers.get('x-device-id')?.trim().slice(0, 64) ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  if (inFlightClients.has(clientKey)) {
    return jsonResponse({ error: 'CONCURRENT_REQUEST_BLOCKED' }, 429);
  }

  const now = Date.now();
  const recent = (clientHistory.get(clientKey) || []).filter((t) => now - t < HOURLY_WINDOW_MS);
  if (recent.length > 0 && now - recent[recent.length - 1] < MIN_COOLDOWN_MS) {
    return jsonResponse({ error: 'COOLDOWN_ACTIVE' }, 429);
  }
  if (recent.length >= MAX_REQUESTS_PER_HOUR) {
    return jsonResponse({ error: 'HOURLY_RATE_LIMIT_EXCEEDED' }, 429);
  }

  inFlightClients.add(clientKey);
  try {
    const rawBody = await req.text();
    if (rawBody.length > MAX_RAW_BODY_BYTES) {
      return jsonResponse({ error: 'PAYLOAD_TOO_LARGE' }, 413);
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: 'INVALID_JSON' }, 400);
    }

    const style = typeof payload?.style === 'string' ? sanitizeStyleName(payload.style) : '';
    const resolution = typeof payload?.resolution === 'string' ? payload.resolution : '';
    const intensity = typeof payload?.intensity === 'string' ? payload.intensity : '';
    const preserveSkinTone = typeof payload?.preserveSkinTone === 'boolean' ? payload.preserveSkinTone : true;
    const imageBase64 = typeof payload?.imageBase64 === 'string' ? payload.imageBase64.trim() : '';
    const transactionId = typeof payload?.transactionId === 'string' ? payload.transactionId.trim() : '';

    if (!style) {
      return jsonResponse({ error: 'INVALID_STYLE' }, 400);
    }
    if (!ALLOWED_RESOLUTIONS.has(resolution)) {
      return jsonResponse({ error: 'INVALID_RESOLUTION' }, 400);
    }
    if (!ALLOWED_INTENSITIES.has(intensity)) {
      return jsonResponse({ error: 'INVALID_INTENSITY' }, 400);
    }
    if (!imageBase64 || imageBase64.length > MAX_BASE64_CHARS || !/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
      return jsonResponse({ error: 'INVALID_IMAGE_PAYLOAD' }, 400);
    }
    if (!transactionId) {
      return jsonResponse({ error: 'MISSING_TRANSACTION_ID' }, 402);
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-nano-banana-2.1';
    if (!geminiApiKey) {
      return jsonResponse({ error: 'GEMINI_NOT_CONFIGURED', placeholder: true }, 503);
    }

    recent.push(now);
    clientHistory.set(clientKey, recent);

    // Server-side atomic credit deduction when transactionId is provided
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const admin = transactionId && supabaseUrl && serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey)
      : null;

    let weeklyDeducted = 0;
    let purchasedDeducted = 0;
    let walletAfter: { weeklyAllowance: number; purchasedCredits: number; userTokens: number } | null = null;

    if (admin && transactionId) {
      const cost = RESOLUTION_COSTS[resolution] ?? 1;
      const { data: deductData, error: deductErr } = await admin.rpc('deduct_wallet_credits', {
        p_tx_id: transactionId,
        p_amount: cost,
      });
      const row = Array.isArray(deductData) ? deductData[0] : deductData;
      if (deductErr || !row?.success) {
        return jsonResponse({ error: 'INSUFFICIENT_CREDITS' }, 402);
      }
      weeklyDeducted = row.weekly_deducted ?? 0;
      purchasedDeducted = row.purchased_deducted ?? 0;
      walletAfter = {
        weeklyAllowance: row.weekly_allowance ?? 0,
        purchasedCredits: row.purchased_credits ?? 0,
        userTokens: row.user_tokens ?? 0,
      };
    }

    const refundOnFailure = async () => {
      if (admin && transactionId && (weeklyDeducted > 0 || purchasedDeducted > 0)) {
        await admin.rpc('refund_wallet_credits', {
          p_tx_id: transactionId,
          p_weekly_amount: weeklyDeducted,
          p_purchased_amount: purchasedDeducted,
        });
      }
    };

    const prompt = buildServerMakeupPrompt(style, resolution, intensity, preserveSkinTone);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    let geminiRes: Response;
    try {
      geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['IMAGE'],
          },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!geminiRes.ok) {
      await refundOnFailure();
      return jsonResponse(
        { error: geminiRes.status === 429 ? 'UPSTREAM_RATE_LIMITED' : 'UPSTREAM_ERROR' },
        geminiRes.status === 429 ? 429 : 502
      );
    }

    const data = await geminiRes.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const candidate = Array.isArray(parts)
      ? parts.find((p: { inlineData?: { data?: string; mimeType?: string } }) => Boolean(p?.inlineData?.data))
      : undefined;
    const outBase64 = candidate?.inlineData?.data;
    if (!outBase64) {
      await refundOnFailure();
      return jsonResponse({ error: 'NO_IMAGE_RETURNED' }, 502);
    }

    return jsonResponse({
      imageBase64: outBase64,
      mimeType: candidate?.inlineData?.mimeType || 'image/jpeg',
      ...(walletAfter ? { wallet: walletAfter } : {}),
    }, 200);
  } finally {
    inFlightClients.delete(clientKey);
  }
});
