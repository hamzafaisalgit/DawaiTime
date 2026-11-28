import { en } from './en';
import { keyForEnglish, type Translate, type TranslationKey } from './translate';

// Labels built in English by the schedule code ("2 tablets", "After meal", "Father") are
// translated only when shown, so the scheduling and parser code stays untouched.

export function fromEnglish(text: string, t: Translate): string {
  const key = keyForEnglish(text);
  return key ? t(key) : text;
}

export function relationLabel(relation: string | null | undefined, t: Translate): string {
  if (!relation) return '';
  const key = `relation.${relation}`;
  return key in en ? t(key as TranslationKey) : relation;
}

const UNITS = ['tablet', 'capsule', 'sachet', 'injection', 'puff', 'drops', 'dose'] as const;

export function amountText(label: string, t: Translate): string {
  for (const unit of UNITS) {
    if (label === en[`unit.${unit}.half`]) return t(`unit.${unit}.half`);
  }
  const match = /^(\S+) (.+)$/.exec(label);
  if (!match) return label;
  const [, n, rest] = match;
  for (const unit of UNITS) {
    for (const form of ['one', 'other'] as const) {
      if (en[`unit.${unit}.${form}`] === `{n} ${rest}`) return t(`unit.${unit}.${form}`, { n });
    }
  }
  return label;
}
