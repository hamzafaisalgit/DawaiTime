import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type Language = 'en' | 'ur';

const STORAGE_KEY = 'language';

interface LanguageState {
  language: Language;
  // Pharmacy and admin screens stay in English whatever the saved choice is.
  englishOnly: boolean;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  language: 'en',
  englishOnly: false,
  setLanguage: (language) => {
    set({ language });
    AsyncStorage.setItem(STORAGE_KEY, language).catch(() => undefined);
  },
}));

async function loadLanguage(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === 'ur' || stored === 'en') useLanguageStore.setState({ language: stored });
}

// Starts on import so background tasks (alarm actions) pick up the saved language too.
export const languageLoaded = loadLanguage();
