import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore, type Language } from '@/stores/languageStore';

import { translatorFor, type Translate } from './translate';

export {
  currentLanguage,
  localizeMessage,
  translate,
  type Translate,
  type TranslationKey,
} from './translate';
export type { Language } from '@/stores/languageStore';

function syncEnglishOnly(role: string | null | undefined) {
  const englishOnly = role === 'pharmacy' || role === 'admin';
  if (useLanguageStore.getState().englishOnly !== englishOnly) {
    useLanguageStore.setState({ englishOnly });
  }
}

syncEnglishOnly(useAuthStore.getState().profile?.role ?? useAuthStore.getState().previewRole);
useAuthStore.subscribe((s) => syncEnglishOnly(s.profile?.role ?? s.previewRole));

export function useLanguage(): Language {
  return useLanguageStore((s) => (s.englishOnly ? 'en' : s.language));
}

export function useT(): Translate {
  return translatorFor(useLanguage());
}
