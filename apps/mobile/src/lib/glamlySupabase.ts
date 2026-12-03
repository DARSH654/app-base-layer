import { createClient } from '@supabase/supabase-js';

const GLAMLY_SUPABASE_URL =
  process.env.EXPO_PUBLIC_GLAMLY_SUPABASE_URL ?? 'https://gentle-bird-8780.darshjain654.workers.dev';
const GLAMLY_SUPABASE_KEY =
  process.env.EXPO_PUBLIC_GLAMLY_SUPABASE_KEY ?? 'sb_publishable_V3gaveAM52MVmkEB2dtnIA_gSxbhpnH';

export const MAKEUP_STYLES_BUCKET = 'makeup-styles';

/**
 * Dedicated Supabase client for the Glamly Makeup Looks project.
 * Isolated from any other backend config so image feed queries stay independent.
 */
export const glamlySupabase = createClient(GLAMLY_SUPABASE_URL, GLAMLY_SUPABASE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

/**
 * Resolves either a full CDN/https URL or a relative path inside the
 * `makeup-styles` public Supabase Storage bucket into a ready-to-render URL.
 */
export function getMakeupStyleImageUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const cleanPath = pathOrUrl.replace(/^\/+/, '');
  const { data } = glamlySupabase.storage.from(MAKEUP_STYLES_BUCKET).getPublicUrl(cleanPath);
  return data.publicUrl;
}
