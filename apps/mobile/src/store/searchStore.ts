import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SEARCH_HISTORY_KEY = 'makeup_search_history';
const MAX_HISTORY_ITEMS = 20;

interface SearchHistoryState {
  history: string[];
  isLoaded: boolean;
  loadHistory: () => Promise<void>;
  addHistory: (query: string) => void;
  removeHistoryItem: (query: string) => void;
  clearHistory: () => Promise<void>;
}

export const useSearchStore = create<SearchHistoryState>((set, get) => ({
  history: [],
  isLoaded: false,

  loadHistory: async () => {
    if (get().isLoaded) return;
    try {
      const raw = await AsyncStorage.getItem(SEARCH_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          set({
            history: parsed.filter((item): item is string => typeof item === 'string'),
            isLoaded: true,
          });
          return;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    set({ isLoaded: true });
  },

  addHistory: (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const normalized = trimmed.toLowerCase();
    const filtered = get().history.filter((item) => item.toLowerCase() !== normalized);
    const next = [trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    set({ history: next });
    AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next)).catch(() => {});
  },

  removeHistoryItem: (query: string) => {
    const normalized = query.trim().toLowerCase();
    const next = get().history.filter((item) => item.toLowerCase() !== normalized);
    set({ history: next });
    AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next)).catch(() => {});
  },

  clearHistory: async () => {
    set({ history: [] });
    await AsyncStorage.removeItem(SEARCH_HISTORY_KEY).catch(() => {});
  },
}));
