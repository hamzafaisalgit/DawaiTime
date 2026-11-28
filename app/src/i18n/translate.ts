import { useLanguageStore, type Language } from '@/stores/languageStore';

import { en, type TranslationKey } from './en';
import { ur } from './ur';

export type { TranslationKey } from './en';
export type TranslationParams = Record<string, string | number>;
export type Translate = (key: TranslationKey, params?: TranslationParams) => string;

function fill(text: string, params?: TranslationParams): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

const translators: Record<Language, Translate> = {
  en: (key, params) => fill(en[key], params),
  ur: (key, params) => fill(ur[key], params),
};

export function translatorFor(language: Language): Translate {
  return translators[language];
}

export function currentLanguage(): Language {
  const { language, englishOnly } = useLanguageStore.getState();
  return englishOnly ? 'en' : language;
}

export function currentTranslator(): Translate {
  return translators[currentLanguage()];
}

// For code outside React (services, notifications). Components use useT() so they re-render.
export function translate(key: TranslationKey, params?: TranslationParams): string {
  return translators[currentLanguage()](key, params);
}

const keyByEnglish = new Map<string, TranslationKey>(
  (Object.keys(en) as TranslationKey[]).map((key) => [en[key], key]),
);

export function keyForEnglish(text: string): TranslationKey | undefined {
  return keyByEnglish.get(text);
}

// Error and server messages that match a known English sentence are shown in the current language.
export function localizeMessage(message: string): string {
  if (currentLanguage() === 'en') return message;
  const key = keyByEnglish.get(message);
  return key ? ur[key] : message;
}
