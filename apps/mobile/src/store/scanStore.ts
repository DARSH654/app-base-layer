import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { formatSmartDate } from '@/utils/dateUtils';
import { getTrustedNetworkTime } from '@/utils/trustedTime';
import { glamlySupabase } from '@/lib/glamlySupabase';

// ── Fast MMKV Storage (with AsyncStorage fallback) ───────────────────────────
let mmkvInstance: { getString: (k: string) => string | undefined; set: (k: string, v: string) => void; delete?: (k: string) => void; remove?: (k: string) => void } | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mmkvMod = require('react-native-mmkv');
  if (typeof mmkvMod.createMMKV === 'function') {
    mmkvInstance = mmkvMod.createMMKV({ id: 'glamly-scan-store' });
  } else if (typeof mmkvMod.MMKV === 'function') {
    mmkvInstance = new mmkvMod.MMKV({ id: 'glamly-scan-store' });
  }
} catch {
  mmkvInstance = null;
}

const fastStateStorage: StateStorage = {
  getItem: async (name) => {
    if (mmkvInstance) {
      const val = mmkvInstance.getString(name);
      if (val !== undefined) return val;
      // One-time migration from AsyncStorage so existing users keep their data
      const legacy = await AsyncStorage.getItem(name);
      if (legacy !== null) {
        mmkvInstance.set(name, legacy);
        return legacy;
      }
      return null;
    }
    return AsyncStorage.getItem(name);
  },
  setItem: async (name, value) => {
    if (mmkvInstance) {
      mmkvInstance.set(name, value);
      return;
    }
    await AsyncStorage.setItem(name, value);
  },
  removeItem: async (name) => {
    if (mmkvInstance) {
      if (typeof mmkvInstance.remove === 'function') mmkvInstance.remove(name);
      else if (typeof mmkvInstance.delete === 'function') mmkvInstance.delete(name);
    }
    await AsyncStorage.removeItem(name);
  },
};

/**
 * Downscales & compresses local images to max 1440px width (0.85 JPEG)
 * so 4-8 MB camera photos shrink to ~200-350 KB with no visible quality loss.
 */
async function optimizeLocalImage(uri: string, maxWidth = 1024, compress = 0.75): Promise<string> {
  if (!uri || uri.startsWith('http://') || uri.startsWith('https://')) return uri;
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: maxWidth } }],
      { compress, format: ImageManipulator.SaveFormat.JPEG },
    );
    return result.uri || uri;
  } catch {
    return uri;
  }
}

// ── Permanent local photo storage ─────────────────────────────────────────────
// Camera / ImagePicker URIs live in a temp cache the OS can delete at any time.
// We copy every photo into app-permanent documentDirectory before recording it.
const PHOTOS_DIR = FileSystem.documentDirectory + 'skinstory_photos/';

async function ensurePhotosDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true });
  }
}

function deleteLocalPhotoFile(uri: string | null | undefined): void {
  if (!uri || !uri.startsWith(PHOTOS_DIR)) return;
  FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

async function copyToCacheStorage(uri: string, prefix = 'uploaded'): Promise<string> {
  if (!uri) return uri;
  const cacheBase = FileSystem.cacheDirectory;
  if (!cacheBase) return copyToDocumentStorage(uri, 'uploaded');
  if (uri.startsWith(cacheBase)) return uri;
  try {
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 6);
    const dest = `${cacheBase}${prefix}_${ts}_${rand}.jpg`;
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      const dl = await FileSystem.downloadAsync(uri, dest);
      return dl.uri;
    }
    const optimizedUri = await optimizeLocalImage(uri);
    await FileSystem.copyAsync({ from: optimizedUri, to: dest });
    if (optimizedUri !== uri) {
      FileSystem.deleteAsync(optimizedUri, { idempotent: true }).catch(() => {});
    }
    return dest;
  } catch {
    return uri;
  }
}

async function pruneOrphanedPhotos(
  savedPhotos: { uri: string }[],
  activeUris: (string | null | undefined)[] = [],
): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
    if (!info.exists) return;
    const files = await FileSystem.readDirectoryAsync(PHOTOS_DIR);
    const keepNames = new Set<string>();
    for (const p of savedPhotos) {
      if (p.uri?.startsWith(PHOTOS_DIR)) {
        keepNames.add(p.uri.slice(PHOTOS_DIR.length));
      }
    }
    for (const u of activeUris) {
      if (u?.startsWith(PHOTOS_DIR)) {
        keepNames.add(u.slice(PHOTOS_DIR.length));
      }
    }
    await Promise.all(
      files
        .filter((name) => !keepNames.has(name))
        .map((name) => FileSystem.deleteAsync(`${PHOTOS_DIR}${name}`, { idempotent: true }).catch(() => {})),
    );
  } catch {
    // Non-fatal cleanup
  }
}

/**
 * Copies a photo URI to documentDirectory (permanent local storage).
 * Returns the new permanent URI, or the original if it is already permanent
 * or if the copy fails (graceful degradation).
 */
async function copyToDocumentStorage(
  uri: string,
  prefix: 'scan' | 'generated' | 'uploaded' = 'uploaded',
): Promise<string> {
  if (!uri) return uri;
  // Already in permanent storage – nothing to do
  if (FileSystem.documentDirectory && uri.startsWith(FileSystem.documentDirectory)) return uri;

  try {
    await ensurePhotosDir();
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 6);
    const dest = `${PHOTOS_DIR}${prefix}_${ts}_${rand}.jpg`;

    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      // Remote URL — download it
      const dl = await FileSystem.downloadAsync(uri, dest);
      return dl.uri;
    } else {
      // Local temp URI — downscale/compress then copy
      const optimizedUri = await optimizeLocalImage(uri);
      await FileSystem.copyAsync({ from: optimizedUri, to: dest });
      if (optimizedUri !== uri) {
        FileSystem.deleteAsync(optimizedUri, { idempotent: true }).catch(() => {});
      }
      return dest;
    }
  } catch (e) {
    console.warn('[scanStore] copyToDocumentStorage failed, using original URI:', e);
    return uri; // graceful degradation
  }
}

// ── User Photo Record ──────────────────────────────────────────────────────
export async function cleanupTempCacheFiles(): Promise<void> {
  try {
    const cacheDir = FileSystem.cacheDirectory;
    if (!cacheDir) return;
    const entries = await FileSystem.readDirectoryAsync(cacheDir);
    const targets = entries.filter(
      (name) =>
        name === 'gemini_makeup_input.jpg' ||
        name === 'gemini_face.jpg' ||
        name.startsWith('temp_gen_') ||
        name.startsWith('opt_')
    );
    await Promise.all(
      targets.map((name) => FileSystem.deleteAsync(`${cacheDir}${name}`, { idempotent: true }).catch(() => {}))
    );
  } catch {
    // Ignore cache cleanup errors
  }
}
export interface UserPhotoRecord {
  id: string;
  uri: string;
  timestamp: number;
  date: string;
  type?: 'uploaded' | 'captured' | 'generated';
}

// ── Gemini Vision API & Anti-Cost-Bleed Guards ──────────────────────────────
const getGeminiApiKey = () => process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const getGeminiProxyUrl = () =>
  process.env.EXPO_PUBLIC_GEMINI_PROXY_URL ||
  'https://jsqrnbgmbtstokluaeup.supabase.co/functions/v1/generate-makeup';
const getSyncWalletUrl = () =>
  process.env.EXPO_PUBLIC_SYNC_WALLET_URL ||
  'https://jsqrnbgmbtstokluaeup.supabase.co/functions/v1/smart-processor';
const getSupabaseAnonKey = () =>
  process.env.EXPO_PUBLIC_GLAMLY_SUPABASE_KEY ||
  'sb_publishable_V3gaveAM52MVmkEB2dtnIA_gSxbhpnH';
const getGeminiEndpoint = () =>
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-2.1:generateContent?key=${getGeminiApiKey()}`;

const MAX_BASE64_IMAGE_CHARS = 7_000_000; // ~5 MB raw input selfie cap (does NOT limit 4K output)
const GEMINI_TIMEOUT_MS = 50_000;
const STORAGE_UPLOAD_TIMEOUT_MS = 10_000;
const MIN_GENERATION_COOLDOWN_MS = 2_500;
const MIN_GENERATION_DISPLAY_MS = 3_000;
const DEVICE_ID_STORAGE_KEY = 'glamly_unique_device_id_v1';

let cachedDeviceId: string | null = null;
async function getOrCreateDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    const existing = await fastStateStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 8) {
      cachedDeviceId = existing.trim();
      return cachedDeviceId;
    }
    const generated = `glamly_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    await fastStateStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    cachedDeviceId = generated;
    return generated;
  } catch {
    if (!cachedDeviceId) {
      cachedDeviceId = `glamly_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    return cachedDeviceId;
  }
}

let isGenerationInFlight = false;
let lastGenerationCompletedAt = 0;
let isWalletSyncInFlight = false;
let lastWalletSyncAt = 0;
const WALLET_SYNC_COOLDOWN_MS = 10_000;

const SKIN_ANALYSIS_PROMPT = `You are an expert dermatologist and skin analysis AI. Analyze this face photo and provide a structured JSON skin analysis report.

Return ONLY valid JSON with this exact structure, no markdown, no explanation:
{
  "overall_score": <number 0-100, overall skin health>,
  "skin_type": "<Oily | Dry | Normal | Combination>",
  "concerns": [
    { "name": "<concern name>", "severity": "<None | Mild | Moderate | Severe>", "detected": <true|false> }
  ],
  "recommendations": ["<actionable tip 1>", "<actionable tip 2>", "<actionable tip 3>"],
  "summary": "<2-3 sentence overall skin health summary>"
}

The concerns array must include these items in order: Acne, Dark Circles, Eye Bags, Blackheads, Dark Spots, Wrinkles, Pores, Redness.
Be accurate but encouraging. If the image is not a face or is unclear, set overall_score to -1 and summary to "Could not analyze image. Please take a clear, well-lit photo of your face."`;

// ── Types ──────────────────────────────────────────────────────────────────
export interface SkinConcern {
  name: string;
  severity: 'None' | 'Mild' | 'Moderate' | 'Severe';
  detected: boolean;
}

export interface SkinAnalysisResult {
  overall_score: number;
  skin_type: string;
  concerns: SkinConcern[];
  recommendations: string[];
  summary: string;
}

export interface GenerationOptions {
  resolution?: string;
  intensity?: 'Low' | 'Normal' | 'High';
  preserveSkinTone?: boolean;
}

export interface GenerationResult {
  success: boolean;
  rateLimited429?: boolean;
  message?: string;
}

export function buildOptimizedMakeupPrompt(
  styleName: string | null,
  options?: GenerationOptions,
): string {
  const style = styleName || 'Natural Glam';
  const intensity = options?.intensity ?? 'Normal';
  const intensityMap = {
    Low: 'a light, natural, clearly visible makeup look—softer and less heavy than full glam, but with unmistakable, well-defined eye, lip, and cheek color so the makeup is clearly noticeable',
    Normal: 'balanced, natural editorial makeup intensity',
    High: 'bold, high-impact, heavily pigmented makeup intensity',
  } as const;
  const intensityDesc = intensityMap[intensity];

  const skinInstruction =
    options?.preserveSkinTone === false
      ? 'Adapt and harmonize the skin tone to match the reference makeup aesthetic and lighting while preserving facial identity.'
      : 'Strictly preserve the exact natural skin tone, undertone, facial structure, and lighting of the uploaded person.';

  const detailHint =
    options?.resolution === 'Cinema 4K Ultra'
      ? 'Render at ultra-sharp 4K studio detail with hyper-realistic skin texture and fine cosmetic finish.'
      : options?.resolution === 'Full HD Quality'
      ? 'Render at sharp 2K Full HD portrait quality with refined cosmetic detail.'
      : 'Render at crisp 1K high quality with clean realistic detail.';

  return `Edit this exact photo by applying "${style}" makeup (eyes, lips, cheeks, brows, colors) with ${intensityDesc}, allowing subtle heroine-style hair/expression polish only if it naturally complements the look. Keep the exact same person, face, body pose/position, clothing, lighting, and background completely unchanged—do not crop or replace the background or person. ${skinInstruction} ${detailHint} Photorealistic editorial beauty photography, no artifacts.`;
}

interface ScanState {
  imageUri: string | null;
  scanResult: SkinAnalysisResult | null;
  isLoading: boolean;
  error: string | null;
  selectedPhotoForHome: string | null;
  generatedPhotoUri: string | null;
  selectedStyle: string | null;
  selectedStyleImage: string | null;
  isGenerating: boolean;
  savedPhotos: UserPhotoRecord[];
  isPro: boolean;
  activePlan: 'yearly' | 'weekly' | null;
  storeTransactionId: string | null;
  weeklyAllowance: number;
  purchasedCredits: number;
  userTokens: number;
  maxWeeklyPool: number;
  lastRefillTimestamp: number | null;
  hasGrantedInitialProAllowance: boolean;
  lastReservedBreakdown: { weekly: number; purchased: number } | null;
  setIsPro: (
    val: boolean,
    plan?: 'yearly' | 'weekly',
    cloudTimestamp?: number,
    trustedServerNow?: number,
    isFreshPurchase?: boolean,
  ) => void;
  setLastRefillTimestamp: (ts: number | null) => void;
  setStoreTransactionId: (txId: string | null) => void;
  syncWalletFromCloud: (txId?: string, plan?: 'yearly' | 'weekly') => Promise<void>;
  addPurchasedCreditsToCloud: (amount: number) => Promise<void>;
  setUserTokens: (val: number) => void;
  addTokens: (amount: number) => void;
  deductTokens: (amount: number) => void;
  reserveTokens: (amount: number) => boolean;
  refundTokens: (amount: number) => void;
  checkAndRefillWeeklyPool: () => Promise<void>;
  /** Copies uri to permanent local storage, then prepends to savedPhotos list. */
  addSavedPhoto: (uri: string, type?: 'uploaded' | 'captured' | 'generated') => Promise<void>;
  /** Deletes saved photos by their IDs from savedPhotos. */
  deleteSavedPhotos: (ids: string[]) => void;
  setSelectedPhotoForHome: (uri: string | null) => Promise<void>;
  setGeneratedPhotoUri: (uri: string | null) => Promise<void>;
  setSelectedStyle: (style: string | null, imageUri?: string | null) => void;
  generateMakeupImage: (options?: GenerationOptions) => Promise<GenerationResult>;
  setImage: (uri: string | null) => void;
  clearImage: () => void;
  runAnalysis: () => Promise<void>;
  resetAccountData: () => Promise<void>;
}

export const useScanStore = create<ScanState>()(
  persist(
    (set, get) => ({
      imageUri: null,
      scanResult: null,
      isLoading: false,
      error: null,
      selectedPhotoForHome: null,
      generatedPhotoUri: null,
      selectedStyle: null,
      selectedStyleImage: null,
      isGenerating: false,
      savedPhotos: [],
      isPro: false,
      activePlan: null,
      storeTransactionId: null,
      weeklyAllowance: 0,
      purchasedCredits: 0,
      userTokens: 0,
      maxWeeklyPool: 20,
      lastRefillTimestamp: null,
      hasGrantedInitialProAllowance: false,
      lastReservedBreakdown: null,

      setLastRefillTimestamp: (ts) => set({ lastRefillTimestamp: ts }),
      setStoreTransactionId: (txId) => set({ storeTransactionId: txId }),
      syncWalletFromCloud: async (txId, plan) => {
        const id = (txId || get().storeTransactionId || '').trim();
        const resolvedPlan = plan || get().activePlan;
        if (!id || !resolvedPlan) return;
        const now = Date.now();
        if (isWalletSyncInFlight || now - lastWalletSyncAt < WALLET_SYNC_COOLDOWN_MS) return;
        isWalletSyncInFlight = true;
        try {
          const res = await fetch(getSyncWalletUrl(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: getSupabaseAnonKey(),
              Authorization: `Bearer ${getSupabaseAnonKey()}`,
            },
            body: JSON.stringify({
              transactionId: id,
              plan: resolvedPlan,
            }),
          });
          if (!res.ok) return;
          const data = await res.json();
          if (data?.wallet) {
            set({
              storeTransactionId: id,
              weeklyAllowance: data.wallet.weekly_allowance ?? get().weeklyAllowance,
              purchasedCredits: data.wallet.purchased_credits ?? get().purchasedCredits,
              userTokens: data.wallet.user_tokens ?? get().userTokens,
            });
          }
        } catch {
          // Non-fatal: keep cached balance if offline
        } finally {
          isWalletSyncInFlight = false;
          lastWalletSyncAt = Date.now();
        }
      },
      addPurchasedCreditsToCloud: async (amount) => {
        const id = (get().storeTransactionId || '').trim();
        if (!id || amount <= 0) return;
        try {
          const res = await fetch(getSyncWalletUrl(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: getSupabaseAnonKey(),
              Authorization: `Bearer ${getSupabaseAnonKey()}`,
            },
            body: JSON.stringify({
              transactionId: id,
              action: 'add_credits',
              amount,
            }),
          });
          if (!res.ok) return;
          const data = await res.json();
          if (data?.wallet) {
            set({
              weeklyAllowance: data.wallet.weekly_allowance ?? get().weeklyAllowance,
              purchasedCredits: data.wallet.purchased_credits ?? get().purchasedCredits,
              userTokens: data.wallet.user_tokens ?? get().userTokens,
            });
          }
        } catch {
          // Non-fatal: local addTokens already updated UI cache
        }
      },

      setIsPro: (val, plan, cloudTimestamp, trustedServerNow, isFreshPurchase) => {
        set((state) => {
          if (val) {
            const selectedPlan = plan || state.activePlan || null;
            const validCloudTs =
              typeof cloudTimestamp === 'number' &&
              Number.isFinite(cloudTimestamp) &&
              cloudTimestamp > 1730000000000
                ? cloudTimestamp
                : null;
            const effectiveTimestamp = state.lastRefillTimestamp || validCloudTs || null;
            const alreadyGranted =
              state.hasGrantedInitialProAllowance || Boolean(effectiveTimestamp);

            // Prefer trusted server timestamp; only accept device clock if > Nov 2024
            const validTrustedNow =
              typeof trustedServerNow === 'number' &&
              Number.isFinite(trustedServerNow) &&
              trustedServerNow > 1730000000000
                ? trustedServerNow
                : null;
            const localNow = Date.now();
            const safeInitialTs =
              validTrustedNow || (localNow > 1730000000000 ? localNow : null);

            // ── ANTI-EXPLOIT 1 & 7: Restore / Reinstall / App-Launch Sync ──
            // Only preserve existing weeklyAllowance (e.g. 0 if already spent this week)
            // when this is NOT a brand-new purchase (e.g. restore or app-launch sync).
            // If isFreshPurchase === true (user just paid for a new sub, renewal, or plan switch),
            // always grant a fresh 20-credit weekly pool and start a new 7-day cycle.
            if (alreadyGranted && !isFreshPurchase) {
              const currentWeekly = state.weeklyAllowance ?? 0;
              return {
                isPro: true,
                activePlan: selectedPlan,
                hasGrantedInitialProAllowance: true,
                lastRefillTimestamp: effectiveTimestamp,
                weeklyAllowance: currentWeekly,
                userTokens: currentWeekly + (state.purchasedCredits || 0),
              };
            }

            // Genuine brand-new purchase, re-subscription after expiry, or plan upgrade/switch:
            const initialAllowance = selectedPlan === 'yearly' ? 150 : 10;
            return {
              isPro: true,
              activePlan: selectedPlan,
              hasGrantedInitialProAllowance: true,
              weeklyAllowance: initialAllowance,
              maxWeeklyPool: initialAllowance,
              lastRefillTimestamp: safeInitialTs || effectiveTimestamp,
              userTokens: initialAllowance + (state.purchasedCredits || 0),
            };
          } else {
            return {
              isPro: false,
              activePlan: null,
              weeklyAllowance: 0,
              lastRefillTimestamp: state.lastRefillTimestamp,
              hasGrantedInitialProAllowance: state.hasGrantedInitialProAllowance,
              userTokens: state.purchasedCredits || 0,
            };
          }
        });
      },

      setUserTokens: (val) =>
        set({
          userTokens:
            typeof val === 'number' && Number.isFinite(val)
              ? Math.max(0, Math.floor(val))
              : 0,
        }),

      // ── ANTI-EXPLOIT 8: Mathematical Input Sanitization Engine ──
      // Strictly sanitizes inputs to guarantee no negative, floating, or NaN injection into wallet
      addTokens: (amount) =>
        set((state) => {
          const cleanAmount =
            typeof amount === 'number' && Number.isFinite(amount)
              ? Math.max(0, Math.floor(amount))
              : 0;
          if (cleanAmount <= 0) return state;

          const newPurchased = Math.max(0, state.purchasedCredits || 0) + cleanAmount;
          return {
            purchasedCredits: newPurchased,
            userTokens: Math.max(0, state.weeklyAllowance || 0) + newPurchased,
          };
        }),

      deductTokens: (amount) =>
        set((state) => {
          const cleanAmount =
            typeof amount === 'number' && Number.isFinite(amount)
              ? Math.max(0, Math.floor(amount))
              : 0;
          if (cleanAmount <= 0) return state;

          let remaining = cleanAmount;
          let newWeekly = Math.max(0, state.weeklyAllowance || 0);
          let newPurchased = Math.max(0, state.purchasedCredits || 0);

          // 1. Burn expiring weekly allowance first
          if (newWeekly >= remaining) {
            newWeekly -= remaining;
            remaining = 0;
          } else {
            remaining -= newWeekly;
            newWeekly = 0;
          }

          // 2. If weekly allowance exhausted, deduct remaining from lifetime purchased credits
          if (remaining > 0) {
            newPurchased = Math.max(0, newPurchased - remaining);
          }

          return {
            weeklyAllowance: newWeekly,
            purchasedCredits: newPurchased,
            userTokens: newWeekly + newPurchased,
          };
        }),

      // ── ANTI-EXPLOIT 3 & 8: Atomic Single-Transaction Upfront Reservation & Sanitization ──
      reserveTokens: (amount) => {
        const cleanAmount =
          typeof amount === 'number' && Number.isFinite(amount)
            ? Math.max(0, Math.floor(amount))
            : 0;
        if (cleanAmount <= 0) return false;

        let didReserve = false;
        set((state) => {
          const curWeekly = Math.max(0, state.weeklyAllowance || 0);
          const curPurchased = Math.max(0, state.purchasedCredits || 0);
          const available = curWeekly + curPurchased;
          if (available < cleanAmount) {
            return state;
          }

          const usedWeekly = Math.min(curWeekly, cleanAmount);
          const usedPurchased = cleanAmount - usedWeekly;
          const newWeekly = curWeekly - usedWeekly;
          const newPurchased = curPurchased - usedPurchased;
          didReserve = true;

          return {
            weeklyAllowance: newWeekly,
            purchasedCredits: newPurchased,
            userTokens: newWeekly + newPurchased,
            lastReservedBreakdown: { weekly: usedWeekly, purchased: usedPurchased },
          };
        });
        return didReserve;
      },

      // ── ANTI-EXPLOIT 4 & 8: Atomic Bucket-Safe Refund Engine ──
      refundTokens: (amount) =>
        set((state) => {
          const cleanAmount =
            typeof amount === 'number' && Number.isFinite(amount)
              ? Math.max(0, Math.floor(amount))
              : 0;
          if (cleanAmount <= 0) return state;

          const breakdown = state.lastReservedBreakdown;
          if (!breakdown) return state;

          let newWeekly = Math.max(0, state.weeklyAllowance || 0);
          let newPurchased = Math.max(0, state.purchasedCredits || 0);
          const maxPool = state.maxWeeklyPool || 20;

          // Only refund back to the exact bucket(s) reserved — never launder weekly into purchased!
          const maxTotal = breakdown.weekly + breakdown.purchased;
          let toRefund = Math.min(cleanAmount, maxTotal);

          const refundPurchased = Math.min(breakdown.purchased, toRefund);
          newPurchased += refundPurchased;
          toRefund -= refundPurchased;

          if (state.isPro && toRefund > 0) {
            const refundWeekly = Math.min(breakdown.weekly, toRefund, Math.max(0, maxPool - newWeekly));
            newWeekly += refundWeekly;
          }

          return {
            weeklyAllowance: newWeekly,
            purchasedCredits: newPurchased,
            userTokens: newWeekly + newPurchased,
            lastReservedBreakdown: null,
          };
        }),

      checkAndRefillWeeklyPool: async () => {
        if ((get().checkAndRefillWeeklyPool as any)._inFlight) return;
        (get().checkAndRefillWeeklyPool as any)._inFlight = true;
        try {
          const { isPro, lastRefillTimestamp, maxWeeklyPool } = get();
          if (!isPro) return;

          // ── ANTI-EXPLOIT 2: Strictly Verified Google Server Time ──
          // Fetches RFC 7231 GMT Date header directly from Google's servers.
          // If offline or in Airplane mode, returns null. Phone clock manipulation in settings is completely rejected!
          const trustedNow = await getTrustedNetworkTime();
          if (!trustedNow) {
            // Offline or Google server unreachable: STRICT REFUSAL to refill
            return;
          }

          const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

          // If subscription timestamp missing, initialize it to the true Google server timestamp
          if (!lastRefillTimestamp) {
            set({ lastRefillTimestamp: trustedNow });
            return;
          }

          // Anti-tamper rollback & future-clamp guard:
          // If phone clock was set to the future when subscribing, clamp timestamp to server time
          if (lastRefillTimestamp > trustedNow) {
            set({ lastRefillTimestamp: trustedNow });
            return;
          }

          // Only refill if 7 real-world days have elapsed on Google's servers
          if (trustedNow - lastRefillTimestamp >= SEVEN_DAYS_MS) {
            set((state) => {
              const refillTarget = maxWeeklyPool || 20;
              return {
                weeklyAllowance: refillTarget,
                lastRefillTimestamp: trustedNow,
                // Weekly refreshes to 20, purchased credits remain untouched!
                userTokens: refillTarget + (state.purchasedCredits || 0),
              };
            });
          }
        } finally {
          (get().checkAndRefillWeeklyPool as any)._inFlight = false;
        }
      },

      // ── Permanently save a photo ───────────────────────────────────────
      // 1. Copies the temp URI into documentDirectory (survives OS cache clears)
      // 2. Pushes the permanent URI record to savedPhotos (itself persisted via AsyncStorage)
      addSavedPhoto: async (uri, type = 'uploaded') => {
        const permanentUri = await copyToDocumentStorage(
          uri,
          type === 'generated' ? 'generated' : type === 'captured' ? 'scan' : 'uploaded',
        );
        const ts = Date.now();
        const newRecord: UserPhotoRecord = {
          id: `photo_${ts}_${Math.random().toString(36).slice(2, 6)}`,
          uri: permanentUri,
          timestamp: ts,
          date: formatSmartDate(ts),
          type,
        };
        set((state) => ({
          savedPhotos: [
            newRecord,
            ...state.savedPhotos.filter((p) => p.uri !== permanentUri && p.uri !== uri),
          ],
        }));
      },

      deleteSavedPhotos: (ids) => {
        if (!ids || ids.length === 0) return;
        const idSet = new Set(ids);
        const toDelete = get().savedPhotos.filter((p) => idSet.has(p.id));
        set((state) => ({
          savedPhotos: state.savedPhotos.filter((p) => !idSet.has(p.id)),
        }));
        for (const p of toDelete) {
          deleteLocalPhotoFile(p.uri);
        }
      },

      setSelectedPhotoForHome: async (uri) => {
        const prev = get().selectedPhotoForHome;
        if (prev && prev !== uri) {
          const isSaved = get().savedPhotos.some((p) => p.uri === prev);
          if (!isSaved) deleteLocalPhotoFile(prev);
        }
        if (!uri) {
          set({ selectedPhotoForHome: null });
          return;
        }
        // Store temporary input selfie in cacheDirectory so it never bloats User Data
        const cachedUri = await copyToCacheStorage(uri, 'uploaded');
        set({ selectedPhotoForHome: cachedUri });
        // NOTE: We deliberately do NOT call addSavedPhoto here.
        // User uploads/captures are inputs for generation, not permanent gallery items.
        // Only final AI-generated photos are saved to savedPhotos.
      },

      setGeneratedPhotoUri: async (uri) => {
        if (!uri) {
          set({ generatedPhotoUri: null });
          return;
        }
        const permanentUri = await copyToDocumentStorage(uri, 'generated');
        set({ generatedPhotoUri: permanentUri });
        await get().addSavedPhoto(permanentUri, 'generated');
      },

      setSelectedStyle: (style, imageUri = null) =>
        set({ selectedStyle: style, selectedStyleImage: imageUri }),

      generateMakeupImage: async (options) => {
        // ── ANTI-EXPLOIT: Synchronous In-Flight Mutex & Rapid-Fire Cooldown ──
        if (isGenerationInFlight || get().isGenerating) {
          return { success: false, message: 'Generation already in progress.' };
        }
        const now = Date.now();
        if (lastGenerationCompletedAt > 0 && now - lastGenerationCompletedAt < MIN_GENERATION_COOLDOWN_MS) {
          return { success: false, message: 'Please wait a moment before generating again.' };
        }

        const { selectedPhotoForHome, selectedStyle, isPro, lastReservedBreakdown } = get();
        if (!selectedPhotoForHome || !selectedStyle) {
          set({ isGenerating: false });
          return { success: false, message: 'No photo or style selected.' };
        }

        // ── ANTI-EXPLOIT: Strict Entitlement / Reservation Gate ──
        if (!isPro && !lastReservedBreakdown) {
          return { success: false, message: 'Insufficient credits or active subscription required.' };
        }

        isGenerationInFlight = true;
        const genStartedAt = Date.now();
        set({ isGenerating: true, error: null });
        try {
          const proxyUrl = getGeminiProxyUrl();
          const apiKey = getGeminiApiKey();
          const deviceId = await getOrCreateDeviceId();

          // Read input selfie as base64
          let base64: string;
          if (
            selectedPhotoForHome.startsWith('http://') ||
            selectedPhotoForHome.startsWith('https://')
          ) {
            const localPath = FileSystem.cacheDirectory + 'gemini_makeup_input.jpg';
            const download = await FileSystem.downloadAsync(selectedPhotoForHome, localPath);
            base64 = await FileSystem.readAsStringAsync(download.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
          } else {
            base64 = await FileSystem.readAsStringAsync(selectedPhotoForHome, {
              encoding: FileSystem.EncodingType.Base64,
            });
          }
          base64 = base64.replace(/^data:image\/\w+;base64,/, '').trim();

          // ── ANTI-EXPLOIT: Hard Input Size Cap (prevents giant-selfie token drain) ──
          if (!base64 || base64.length > MAX_BASE64_IMAGE_CHARS) {
            set({ isGenerating: false });
            return { success: false, message: 'Image is too large or invalid.' };
          }

          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
          let outBase64: string | null = null;
          let wasRateLimited = false;

          try {
            if (proxyUrl) {
              // Primary path: upload compressed selfie to temp-selfies bucket, then send tiny JSON POST
              // Fallback: if storage upload fails/times out, send the compressed selfie as imageBase64 directly
              let uploadedPath: string | null = null;
              try {
                const optimizedUri = await optimizeLocalImage(selectedPhotoForHome);
                const selfieStoragePath = `${deviceId}/${Date.now()}.jpg`;
                const selfieBytes = await (await fetch(optimizedUri)).arrayBuffer();
                const uploadPromise = glamlySupabase.storage
                  .from('temp-selfies')
                  .upload(selfieStoragePath, selfieBytes, {
                    contentType: 'image/jpeg',
                    upsert: true,
                  });
                const uploadTimeoutPromise = new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('Storage upload timed out')), STORAGE_UPLOAD_TIMEOUT_MS)
                );
                const { error: uploadErr } = await Promise.race([uploadPromise, uploadTimeoutPromise]);
                if (!uploadErr) {
                  uploadedPath = selfieStoragePath;
                } else {
                  console.log('[GEN_DEBUG][Store] temp-selfies upload failed, using base64 fallback:', uploadErr.message);
                }
              } catch (uploadEx: any) {
                console.log('[GEN_DEBUG][Store] temp-selfies upload exception, using base64 fallback:', uploadEx?.message);
              }

              const styleImg = get().selectedStyleImage;
              const proxyRes = await fetch(proxyUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  apikey: getSupabaseAnonKey(),
                  Authorization: `Bearer ${getSupabaseAnonKey()}`,
                  'x-device-id': deviceId,
                },
                body: JSON.stringify({
                  ...(uploadedPath ? { selfieStoragePath: uploadedPath } : { imageBase64: base64 }),
                  style: selectedStyle,
                  ...(styleImg && /^https?:\/\//i.test(styleImg) ? { styleImageUrl: styleImg } : {}),
                  resolution: options?.resolution || 'High Quality',
                  intensity: options?.intensity || 'Normal',
                  preserveSkinTone: options?.preserveSkinTone ?? true,
                  ...(get().storeTransactionId ? { transactionId: get().storeTransactionId } : {}),
                }),
                signal: controller.signal,
              });
              if (proxyRes.ok) {
                const proxyData = await proxyRes.json();
                console.log('[GEN_DEBUG][Store] proxyRes OK', { status: proxyRes.status, hasImage: !!proxyData?.imageBase64 });
                outBase64 = proxyData?.imageBase64 || null;
                if (proxyData?.wallet) {
                  set({
                    weeklyAllowance: proxyData.wallet.weeklyAllowance ?? get().weeklyAllowance,
                    purchasedCredits: proxyData.wallet.purchasedCredits ?? get().purchasedCredits,
                    userTokens: proxyData.wallet.userTokens ?? get().userTokens,
                  });
                }
              } else {
                const errText = await proxyRes.text().catch(() => '');
                console.log('[GEN_DEBUG][Store] proxyRes ERROR', { status: proxyRes.status, errText });
                wasRateLimited = proxyRes.status === 429 || proxyRes.status === 503;
              }
            } else if (apiKey) {
              const prompt = buildOptimizedMakeupPrompt(selectedStyle, options);
              const response = await fetch(getGeminiEndpoint(), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [
                    {
                      parts: [
                        { text: prompt },
                        { inline_data: { mime_type: 'image/jpeg', data: base64 } },
                      ],
                    },
                  ],
                }),
                signal: controller.signal,
              });
              if (response.ok) {
                const data = await response.json();
                outBase64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
              } else {
                wasRateLimited = response.status === 429;
              }
            }
          } catch (fetchErr: any) {
            console.log('[GEN_DEBUG][Store] fetch threw error', {
              name: fetchErr?.name,
              message: fetchErr?.message,
            });
          } finally {
            clearTimeout(timeoutId);
          }

          if (outBase64) {
            await ensurePhotosDir();
            const ts = Date.now();
            const tempPath = `${FileSystem.cacheDirectory || PHOTOS_DIR}temp_gen_${ts}.jpg`;
            await FileSystem.writeAsStringAsync(tempPath, outBase64, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const optimizedPath = await optimizeLocalImage(tempPath, 1440, 0.85);
            const permanentPath = `${PHOTOS_DIR}generated_${ts}.jpg`;
            await FileSystem.copyAsync({ from: optimizedPath, to: permanentPath });
            if (tempPath !== permanentPath) {
              FileSystem.deleteAsync(tempPath, { idempotent: true }).catch(() => {});
            }
            if (optimizedPath !== tempPath && optimizedPath !== permanentPath) {
              FileSystem.deleteAsync(optimizedPath, { idempotent: true }).catch(() => {});
            }

            // Ensure loading overlay stays visible for at least 3s on fast responses;
            // if Gemini took >= 3s, show result immediately without extra delay.
            const elapsed = Date.now() - genStartedAt;
            if (elapsed < MIN_GENERATION_DISPLAY_MS) {
              await new Promise((r) => setTimeout(r, MIN_GENERATION_DISPLAY_MS - elapsed));
            }

            set({ generatedPhotoUri: permanentPath, isGenerating: false, lastReservedBreakdown: null });
            await get().addSavedPhoto(permanentPath, 'generated');
            lastGenerationCompletedAt = Date.now();
            return { success: true };
          }

          set({ isGenerating: false });
          return {
            success: false,
            rateLimited429: wasRateLimited,
            message: wasRateLimited
              ? 'Server is busy right now. Please try again in a moment.'
              : 'Could not generate your photo. Please try again.',
          };
        } catch {
          set({ isGenerating: false });
          return {
            success: false,
            message: 'Connection error. Please check your internet and try again.',
          };
        } finally {
          isGenerationInFlight = false;
        }
      },

      setImage: (uri) => set({ imageUri: uri, scanResult: null, error: null }),

      clearImage: () => set({ imageUri: null, scanResult: null, error: null, isLoading: false }),

      resetAccountData: async () => {
        const txId = (get().storeTransactionId || '').trim();
        if (txId.length >= 4) {
          // Best-effort cloud wipe with timeout; never block local reset & redirect
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4000);
          void fetch(getSyncWalletUrl(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: getSupabaseAnonKey(),
              Authorization: `Bearer ${getSupabaseAnonKey()}`,
            },
            body: JSON.stringify({
              transactionId: txId,
              action: 'delete_wallet',
            }),
            signal: controller.signal,
          })
            .catch(() => {})
            .finally(() => clearTimeout(timeoutId));
        }
        set({
          imageUri: null,
          scanResult: null,
          isLoading: false,
          error: null,
          selectedPhotoForHome: null,
          generatedPhotoUri: null,
          selectedStyle: null,
          selectedStyleImage: null,
          savedPhotos: [],
          isGenerating: false,
          isPro: false,
          activePlan: null,
          storeTransactionId: null,
          userTokens: 0,
          weeklyAllowance: 0,
          purchasedCredits: 0,
          lastRefillTimestamp: null,
          hasGrantedInitialProAllowance: false,
          lastReservedBreakdown: null,
        });
        await fastStateStorage.removeItem('skinstory_scan_store_v1');
        FileSystem.deleteAsync(PHOTOS_DIR, { idempotent: true }).catch(() => {});
      },

      runAnalysis: async () => {
        const { imageUri } = get();
        if (!imageUri) {
          set({ error: 'No image found to analyze.' });
          return;
        }

        set({ isLoading: true, error: null });

        try {
          // ── Step 1: Read image as base64 ──────────────────────────────────
          let base64: string;

          if (imageUri.startsWith('http://') || imageUri.startsWith('https://')) {
            const localPath = FileSystem.cacheDirectory + 'gemini_face.jpg';
            const download = await FileSystem.downloadAsync(imageUri, localPath);
            base64 = await FileSystem.readAsStringAsync(download.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
          } else {
            base64 = await FileSystem.readAsStringAsync(imageUri, {
              encoding: FileSystem.EncodingType.Base64,
            });
          }

          base64 = base64.replace(/^data:image\/\w+;base64,/, '').trim();

          // ── Step 2: Build Gemini request body ────────────────────────────
          const requestBody = {
            contents: [
              {
                parts: [
                  { text: SKIN_ANALYSIS_PROMPT },
                  { inline_data: { mime_type: 'image/jpeg', data: base64 } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 1024,
            },
          };

          // ── Step 3: Call Gemini API ───────────────────────────────────────
          const response = await fetch(getGeminiEndpoint(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
          });

          const responseText = await response.text();

          if (!response.ok) {
            throw new Error(`Gemini API error ${response.status}: ${responseText}`);
          }

          const geminiData = JSON.parse(responseText);
          const rawText: string =
            geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

          // ── Step 4: Parse JSON from Gemini's response ─────────────────
          const jsonStr = rawText
            .replace(/```json\n?/g, '')
            .replace(/```\n?/g, '')
            .trim();
          const result: SkinAnalysisResult = JSON.parse(jsonStr);

          set({ scanResult: result, isLoading: false, error: null });
        } catch (err: any) {
          set({
            error: err?.message || 'Analysis failed. Please try again.',
            isLoading: false,
          });
        }
      },
    }),
    {
      name: 'skinstory_scan_store_v1',
      storage: createJSONStorage(() => fastStateStorage),
      // Only persist what must survive app restarts — omit ephemeral UI/loading state
      partialize: (state) => ({
        savedPhotos: state.savedPhotos,
        isPro: state.isPro,
        activePlan: state.activePlan,
        storeTransactionId: state.storeTransactionId,
        weeklyAllowance: state.weeklyAllowance,
        purchasedCredits: state.purchasedCredits,
        userTokens: state.userTokens,
        maxWeeklyPool: state.maxWeeklyPool,
        lastRefillTimestamp: state.lastRefillTimestamp,
        hasGrantedInitialProAllowance: state.hasGrantedInitialProAllowance,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          pruneOrphanedPhotos(state.savedPhotos, [
            state.selectedPhotoForHome,
            state.generatedPhotoUri,
            state.imageUri,
          ]);
        }
        if (state?.storeTransactionId) {
          if (state.storeTransactionId && state.activePlan) {
          state.syncWalletFromCloud(state.storeTransactionId, state.activePlan);
        }
        }
      },
    },
  ),
);
