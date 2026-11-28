import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, useColorScheme } from 'react-native';
import { create } from 'zustand';

import type { ColorScheme } from '@/theme/colors';

export type AppearancePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'appearance';
const PREFERENCES: readonly AppearancePreference[] = ['system', 'light', 'dark'];

// Also switches native UI (dialogs, pickers) and makes "system" follow the phone again.
function applyToNative(preference: AppearancePreference) {
  try {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  } catch {
    // The JS theme still follows the preference.
  }
}

interface AppearanceState {
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
}

export const useAppearanceStore = create<AppearanceState>((set) => ({
  preference: 'system',
  setPreference: (preference) => {
    set({ preference });
    applyToNative(preference);
    AsyncStorage.setItem(STORAGE_KEY, preference).catch(() => undefined);
  },
}));

export async function loadAppearance(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  const preference = PREFERENCES.find((p) => p === stored) ?? 'system';
  useAppearanceStore.setState({ preference });
  applyToNative(preference);
}

export function useResolvedScheme(): ColorScheme {
  const preference = useAppearanceStore((s) => s.preference);
  const system = useColorScheme();
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}
