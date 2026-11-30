import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MakeupStyleItem } from '@/services/makeupStylesService';

const FAVORITES_STORAGE_KEY = 'favorite_makeup_styles';

interface FavoritesState {
  favorites: MakeupStyleItem[];
  isLoaded: boolean;
  loadFavorites: () => Promise<void>;
  toggleFavorite: (item: MakeupStyleItem) => boolean;
  clearFavorites: () => Promise<void>;
}

export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  favorites: [],
  isLoaded: false,

  loadFavorites: async () => {
    if (get().isLoaded) return;
    try {
      const raw = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          set({ favorites: parsed, isLoaded: true });
          return;
        }
      }
    } catch {
      // Ignore corrupt storage and start clean
    }
    set({ isLoaded: true });
  },

  toggleFavorite: (item: MakeupStyleItem) => {
    const current = get().favorites;
    const exists = current.some((fav) => fav.id === item.id);
    const next = exists
      ? current.filter((fav) => fav.id !== item.id)
      : [item, ...current];

    set({ favorites: next });
    AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    return !exists;
  },

  clearFavorites: async () => {
    set({ favorites: [], isLoaded: true });
    await AsyncStorage.removeItem(FAVORITES_STORAGE_KEY).catch(() => {});
  },
}));
