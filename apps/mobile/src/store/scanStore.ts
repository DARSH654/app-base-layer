import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { formatSmartDate } from '@/utils/dateUtils';
import { getTrustedNetworkTime } from '@/utils/trustedTime';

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
      // Local temp URI — copy it
      await FileSystem.copyAsync({ from: uri, to: dest });
      return dest;
    }
  } catch (e) {
    console.warn('[scanStore] copyToDocumentStorage failed, using original URI:', e);
    return uri; // graceful degradation
  }
}

// ── User Photo Record ──────────────────────────────────────────────────────
export interface UserPhotoRecord {
  id: string;
  uri: string;
  timestamp: number;
  date: string;
  type?: 'uploaded' | 'captured' | 'generated';
}

// ── Gemini Vision API ──────────────────────────────────────────────────────
const getGeminiApiKey = () => process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const getGeminiEndpoint = () =>
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-2.1:generateContent?key=${getGeminiApiKey()}`;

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
  const intensityMap = {
    Low: 'subtle, sheer',
    Normal: 'balanced, natural-looking',
    High: 'bold, editorial',
  } as const;
  const intensityDesc = intensityMap[options?.intensity ?? 'Normal'];
  const skinInstruction =
    options?.preserveSkinTone === false
      ? 'Allow warm studio tone adjustment.'
      : 'Strictly preserve original skin tone, undertone, and identity.';
  const detailHint =
    options?.resolution === 'Cinema 4K Ultra'
      ? 'Ultra-crisp skin texture and fine cosmetic detail.'
      : options?.resolution === 'Full HD Quality'
      ? 'Sharp, clean portrait finish.'
      : 'Clean realistic finish.';

  return `Apply ${intensityDesc} "${style}" makeup to this portrait (eyes, lips, cheeks). ${skinInstruction} ${detailHint} Photorealistic, no artifacts.`;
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
      weeklyAllowance: 0,
      purchasedCredits: 0,
      userTokens: 0,
      maxWeeklyPool: 20,
      lastRefillTimestamp: null,
      hasGrantedInitialProAllowance: false,
      lastReservedBreakdown: null,

      setLastRefillTimestamp: (ts) => set({ lastRefillTimestamp: ts }),

      setIsPro: (val, plan, cloudTimestamp, trustedServerNow, isFreshPurchase) => {
        set((state) => {
          if (val) {
            const selectedPlan = plan || state.activePlan || 'yearly';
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
            const initialAllowance = 20;
            return {
              isPro: true,
              activePlan: selectedPlan,
              hasGrantedInitialProAllowance: true,
              weeklyAllowance: initialAllowance,
              maxWeeklyPool: 20,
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

      // ── ANTI-EXPLOIT 3 & 8: Atomic Upfront Reservation & Sanitization ──
      reserveTokens: (amount) => {
        const cleanAmount =
          typeof amount === 'number' && Number.isFinite(amount)
            ? Math.max(0, Math.floor(amount))
            : 0;
        if (cleanAmount <= 0) return false;

        const state = get();
        const curWeekly = Math.max(0, state.weeklyAllowance || 0);
        const curPurchased = Math.max(0, state.purchasedCredits || 0);
        const available = curWeekly + curPurchased;
        if (available < cleanAmount) {
          return false;
        }

        const usedWeekly = Math.min(curWeekly, cleanAmount);
        const usedPurchased = cleanAmount - usedWeekly;
        set({ lastReservedBreakdown: { weekly: usedWeekly, purchased: usedPurchased } });
        get().deductTokens(cleanAmount);
        return true;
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
        set((state) => ({
          savedPhotos: state.savedPhotos.filter((p) => !idSet.has(p.id)),
        }));
      },

      setSelectedPhotoForHome: async (uri) => {
        if (!uri) {
          set({ selectedPhotoForHome: null });
          return;
        }
        // Copy to permanent storage so it survives cache cleanup while editing/generating
        const permanentUri = await copyToDocumentStorage(uri, 'uploaded');
        set({ selectedPhotoForHome: permanentUri });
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
        const { selectedPhotoForHome, selectedStyle, selectedStyleImage } = get();
        if (!selectedPhotoForHome) {
          set({ isGenerating: false });
          return { success: false, message: 'No photo selected.' };
        }

        set({ isGenerating: true, error: null });
        try {
          const apiKey = getGeminiApiKey();
          if (!apiKey) {
            await new Promise((r) => setTimeout(r, 1200));
            const fallback = selectedStyleImage || selectedPhotoForHome;
            await get().setGeneratedPhotoUri(fallback);
            set({ isGenerating: false });
            return {
              success: true,
              rateLimited429: true,
              message: '429 Simulation: API billing not active. Loaded placeholder preview.',
            };
          }

          // Read image as base64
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

          const prompt = buildOptimizedMakeupPrompt(selectedStyle, options);

          const requestBody = {
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inline_data: { mime_type: 'image/jpeg', data: base64 } },
                ],
              },
            ],
          };

          const response = await fetch(getGeminiEndpoint(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
          });

          if (response.ok) {
            const data = await response.json();
            const candidate = data?.candidates?.[0]?.content?.parts?.[0];
            if (candidate?.inlineData?.data) {
              // ── Write generated image directly into permanent documentDirectory ──
              await ensurePhotosDir();
              const ts = Date.now();
              const permanentPath = `${PHOTOS_DIR}generated_${ts}.jpg`;
              await FileSystem.writeAsStringAsync(permanentPath, candidate.inlineData.data, {
                encoding: FileSystem.EncodingType.Base64,
              });
              set({ generatedPhotoUri: permanentPath, isGenerating: false });
              await get().addSavedPhoto(permanentPath, 'generated');
              return { success: true };
            }
          }

          // ── Temporary Placeholder Generation Logic (429 / Free Plan) ──
          await new Promise((r) => setTimeout(r, 1200));
          const fallback = selectedStyleImage || selectedPhotoForHome;
          if (fallback) {
            await get().setGeneratedPhotoUri(fallback);
            set({ isGenerating: false });
            return {
              success: true,
              rateLimited429: response.status === 429 || !response.ok,
              message:
                response.status === 429
                  ? '429 Error: API rate/quota limit reached on free plan. Loaded placeholder preview.'
                  : 'API preview unavailable. Loaded placeholder preview.',
            };
          }
          set({ isGenerating: false });
          return { success: false };
        } catch {
          // ── Graceful Fallback On Network / 429 Rate Limit Errors ──
          await new Promise((r) => setTimeout(r, 1000));
          const fallback = selectedStyleImage || selectedPhotoForHome;
          if (fallback) {
            await get().setGeneratedPhotoUri(fallback);
            set({ isGenerating: false });
            return {
              success: true,
              rateLimited429: true,
              message: '429 / Network fallback: Loaded placeholder preview.',
            };
          }
          set({ isGenerating: false });
          return { success: false };
        }
      },

      setImage: (uri) => set({ imageUri: uri, scanResult: null, error: null }),

      clearImage: () => set({ imageUri: null, scanResult: null, error: null, isLoading: false }),

      resetAccountData: async () => {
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
          userTokens: 0,
          weeklyAllowance: 0,
          purchasedCredits: 0,
          lastRefillTimestamp: null,
          hasGrantedInitialProAllowance: false,
        });
        await AsyncStorage.removeItem('skinstory_scan_store_v1');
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
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist what must survive app restarts — omit ephemeral UI/loading state
      partialize: (state) => ({
        savedPhotos: state.savedPhotos,
        isPro: state.isPro,
        activePlan: state.activePlan,
        weeklyAllowance: state.weeklyAllowance,
        purchasedCredits: state.purchasedCredits,
        userTokens: state.userTokens,
        maxWeeklyPool: state.maxWeeklyPool,
        lastRefillTimestamp: state.lastRefillTimestamp,
        hasGrantedInitialProAllowance: state.hasGrantedInitialProAllowance,
      }),
    },
  ),
);
