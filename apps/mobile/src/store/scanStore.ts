import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { formatSmartDate } from '@/utils/dateUtils';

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
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${getGeminiApiKey()}`;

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
  userTokens: number;
  setIsPro: (val: boolean) => void;
  setUserTokens: (val: number) => void;
  addTokens: (amount: number) => void;
  /** Copies uri to permanent local storage, then prepends to savedPhotos list. */
  addSavedPhoto: (uri: string, type?: 'uploaded' | 'captured' | 'generated') => Promise<void>;
  setSelectedPhotoForHome: (uri: string | null) => Promise<void>;
  setGeneratedPhotoUri: (uri: string | null) => Promise<void>;
  setSelectedStyle: (style: string | null, imageUri?: string | null) => void;
  generateMakeupImage: () => Promise<void>;
  setImage: (uri: string | null) => void;
  clearImage: () => void;
  runAnalysis: () => Promise<void>;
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
      userTokens: 0,

      setIsPro: (val) => set({ isPro: val, userTokens: val ? 999 : 0 }),
      setUserTokens: (val) => set({ userTokens: val }),
      addTokens: (amount) => set((state) => ({ userTokens: state.userTokens + amount })),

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

      generateMakeupImage: async () => {
        const { selectedPhotoForHome, selectedStyle, selectedStyleImage } = get();
        if (!selectedPhotoForHome) return;

        set({ isGenerating: true });
        try {
          const apiKey = getGeminiApiKey();
          if (!apiKey) {
            await new Promise((r) => setTimeout(r, 1200));
            const fallback = selectedStyleImage || selectedPhotoForHome;
            await get().setGeneratedPhotoUri(fallback);
            set({ isGenerating: false });
            return;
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

          const prompt = `Apply a realistic professional ${selectedStyle || 'glamour'} makeup style to this portrait. Enhance cosmetics, skin finish, lips, eyes, and hairstyle. Return high quality photo.`;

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
              return;
            }
          }

          // Fallback: text-only response
          const fallback = selectedStyleImage || selectedPhotoForHome;
          await get().setGeneratedPhotoUri(fallback);
          set({ isGenerating: false });
        } catch {
          const fallback = selectedStyleImage || selectedPhotoForHome;
          await get().setGeneratedPhotoUri(fallback);
          set({ isGenerating: false });
        }
      },

      setImage: (uri) => set({ imageUri: uri, scanResult: null, error: null }),

      clearImage: () => set({ imageUri: null, scanResult: null, error: null, isLoading: false }),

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
        userTokens: state.userTokens,
      }),
    },
  ),
);
