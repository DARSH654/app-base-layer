# Glamly Repository Architecture & Index

This file acts as the primary architectural map for the Glamly monorepo (`glamup-monorepo`). It prevents unneeded directory scanning and file searches, reducing token usage and speeding up task execution.

---

## 1. Monorepo Overview

- **`apps/mobile`**: Expo SDK 57 Mobile App (React 19, React Native 0.86, Expo Router, NativeWind/Tailwind, Zustand, Expo Superwall, Shopify FlashList).
- **`supabase/functions`**: Supabase Edge Functions (`generate-makeup/index.ts`) powered by Deno and Gemini AI for virtual makeup generation.

---

## 2. Mobile Application Structure (`apps/mobile/src/`)

### App Router & Navigation (`apps/mobile/src/app/`)
- `_layout.tsx`: Root Provider Layout & Navigation Guard
- `(tabs)/`: Tab Navigation Group
  - `(tabs)/_layout.tsx`: Tab Bar UI & Configuration (`app-tabs.tsx`)
  - `(tabs)/index.tsx`: Main Discovery Feed (Curated & paginated makeup styles masonry/grid)
  - `(tabs)/photos.tsx`: Saved & Generated Makeup Photos Gallery
  - `(tabs)/scan/index.tsx`: Face Scan / Selfie Capture Entry Flow
  - `(tabs)/scan/_layout.tsx`: Scan Stack Navigation
- `camera.tsx`: Camera Selfie Capture Screen
- `search.tsx`: Makeup Style Search Screen
- `favorites.tsx`: Favorited Makeup Looks Screen
- `select-scans.tsx`: Scan Selection for Side-by-Side Comparison
- `credits.tsx`: AI Generation Credits & Credit Pack Purchase Screen
- `paywall.tsx`: Pro Subscription Paywall (Superwall)
- `profile.tsx`: User Profile & Settings Screen
- `onboarding/`: User Onboarding Flow (`_layout.tsx`, `page-1.tsx` with `MasonryMarquee`)
- Legal & Policy Screens: `privacy-policy.tsx`, `terms-of-service.tsx`, `refund-cancellation.tsx`, `data-deletion.tsx`

### Components (`apps/mobile/src/components/`)
- `CompareSheet.tsx`: Side-by-side before/after makeup comparison sheet
- `CreditPackSheet.tsx` & `InsufficientCreditsModal.tsx`: Credit pack purchase & balance prompts
- `GeneratingOverlay.tsx` & `GenerationSettingsModal.tsx`: AI makeup generation progress & settings (resolution, intensity, skin tone preservation)
- `ScanOptionSheet.tsx`: Selfie/photo source selection sheet
- `MasonryMarquee.tsx`, `ConnectingDots.tsx`, `FavoriteToast.tsx`, `EmptyStateView.tsx`, `Logo.tsx`, `AppText.tsx`
- `layout/Header.tsx`, `ui/ZoomableImageModal.tsx`, `app-tabs.tsx`, `custom-icons.tsx`

### Services, State & Utilities (`apps/mobile/src/`)
- `services/`: `makeupStylesService.ts`, `feedAlgorithm.ts`, `searchAlgorithm.ts`
- `store/`: Zustand Global Stores (`scanStore.ts`, `favoritesStore.ts`, `onboardingStore.ts`, `searchStore.ts`, `themeStore.ts`)
- `lib/`: `glamlySupabase.ts` (Supabase client & style image URLs), `globalNavigationGuard.ts`
- `hooks/`: `use-color-scheme.ts`, `use-theme.ts`, `useNavigationGuard.ts`
- `utils/`: `purchaseCredits.ts`, `trustedTime.ts`, `dateUtils.ts`, `globalRefs.ts`
- `constants/`: `theme.ts`, `mockScans.ts`

---

## 3. Supabase Edge Functions (`supabase/functions/`)

- `generate-makeup/index.ts`: Deno edge function that validates selfie payloads, enforces per-client rate limits, and calls Gemini to apply a requested makeup style with configurable resolution (`High Quality`, `Full HD Quality`, `Cinema 4K Ultra`), intensity (`Low`, `Normal`, `High`), and skin-tone preservation.

---

## 4. Execution & Development Rules

1. **Mobile Commands** (Run inside `apps/mobile` or via root `package.json`):
   - Start Dev Server: `npm run dev` (from root) or `npx expo start` (in `apps/mobile`)
   - Run Android: `npx expo run:android`
2. **Coding Standards**:
   - Mobile uses Expo Router file-based navigation (`apps/mobile/src/app/`).
   - Always edit existing components before adding duplicate helper files.
   - **Android Text Inputs & TextAreas (Strict Architectural Rule - Mandatory)**:
     - **Never** use rigidly controlled `value={state}` with `onChangeText={setState}` inside `<BottomSheetTextInput>`, `<Modal>`, or screen forms. Always use `defaultValue={initialValue}` paired with dynamic keys (e.g. `key={id}` or `key={isOpen ? 'open' : 'closed'}`) to prevent native Android cursor jumping and character reversal.
     - **Decouple Keystrokes from Parent Re-renders**: **Never** call a parent-level `setState` directly on every keystroke/backspace in forms, sheets, or modals.
     - **The Standard Pattern**: Store live draft text in a `useRef`, only trigger `useState` when validation state changes, and read finalized values from the ref on submit.
   - **Android Bottom Sheet White Flash on Content Expansion**:
     - Add `detached={Platform.OS === 'android'}` and `bottomInset={insets.bottom}` to every `BottomSheetModal` that has `enableDynamicSizing` and dynamic content.
   - **Draggable Floating Scroll Circle Positioning**:
     - Never hardcode bottom clearance; calculate dynamically using `useSafeAreaInsets()` (`insets.bottom + 16` for full-screen modals, `bottomTabBarHeight + 16` for tab screens).
