import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const ALLOWED_RESOLUTIONS = new Set(['High Quality', 'Full HD Quality', 'Cinema 4K Ultra']);
const ALLOWED_INTENSITIES = new Set(['Low', 'Normal', 'High']);
const MAX_RAW_BODY_BYTES = 3_200_000;
const MAX_BASE64_CHARS = 2_800_000; // ~2 MB raw input selfie cap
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

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash-image';
    if (!geminiApiKey) {
      return jsonResponse({ error: 'GEMINI_NOT_CONFIGURED', placeholder: true }, 503);
    }

    recent.push(now);
    clientHistory.set(clientKey, recent);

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
      return jsonResponse({ error: 'NO_IMAGE_RETURNED' }, 502);
    }

    return jsonResponse({
      imageBase64: outBase64,
      mimeType: candidate?.inlineData?.mimeType || 'image/jpeg',
    }, 200);
  } finally {
    inFlightClients.delete(clientKey);
  }
});
