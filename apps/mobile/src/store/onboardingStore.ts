import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const ONBOARDING_COMPLETED_KEY = 'has_completed_onboarding';

interface OnboardingState {
  hasCompletedOnboarding: boolean | null; // null = checking, false = pending, true = completed
  name: string;
  goodDayFeeling: string[];
  answers: Record<string, any>;
  checkOnboardingStatus: () => Promise<boolean>;
  completeOnboarding: () => void;
  resetOnboarding: () => Promise<void>;
  setName: (name: string) => void;
  setGoodDayFeeling: (feeling: string[]) => void;
  setAnswer: (key: string, value: any) => void;
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  hasCompletedOnboarding: null,
  name: '',
  goodDayFeeling: [],
  answers: {},

  checkOnboardingStatus: async () => {
    try {
      const val = await AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY);
      const isCompleted = val === 'true';
      set({ hasCompletedOnboarding: isCompleted });
      return isCompleted;
    } catch {
      set({ hasCompletedOnboarding: false });
      return false;
    }
  },

  completeOnboarding: () => {
    // Update in-memory state immediately so Stack.Protected transitions on the very next frame (0ms lag)
    set({ hasCompletedOnboarding: true });
    AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true').catch((e) => {
      console.error('Failed to set onboarding complete:', e);
    });
  },

  resetOnboarding: async () => {
    try {
      await AsyncStorage.removeItem(ONBOARDING_COMPLETED_KEY);
      set({ hasCompletedOnboarding: false, name: '', answers: {}, goodDayFeeling: [] });
    } catch (e) {
      console.error('Failed to reset onboarding:', e);
      set({ hasCompletedOnboarding: false });
    }
  },

  setName: (name) => set({ name }),
  setGoodDayFeeling: (goodDayFeeling) => set({ goodDayFeeling }),
  setAnswer: (key, value) =>
    set((state) => ({ answers: { ...state.answers, [key]: value } })),
}));
