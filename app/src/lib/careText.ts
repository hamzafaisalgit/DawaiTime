import { translate } from '@/i18n/translate';

const HIS = new Set(['father', 'grandfather', 'husband', 'son', 'brother', 'uncle']);
const HER = new Set(['mother', 'grandmother', 'wife', 'daughter', 'sister', 'aunt']);

export interface CarePerson {
  name: string;
  relation: string | null;
}

export function possessiveFor(relation: string | null | undefined): string {
  const key = (relation ?? '').trim().toLowerCase();
  if (HIS.has(key)) return 'his';
  if (HER.has(key)) return 'her';
  return 'their';
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${translate('common.and')} ${names[names.length - 1]}`;
}

// Alarm title for a caregiver's dose; null keeps the usual "Time for your … medicine".
export function caregiverAlarmTitle(people: CarePerson[]): string | null {
  const unique = people.filter((p, i) => people.findIndex((q) => q.name === p.name) === i);
  if (unique.length === 0) return null;
  if (unique.length === 1) {
    return translate('alarm.giveOne', {
      name: unique[0].name,
      possessive: possessiveFor(unique[0].relation),
    });
  }
  return translate('alarm.giveMany', { names: joinNames(unique.map((p) => p.name)) });
}

export function possessiveName(name: string): string {
  return name.endsWith('s') ? `${name}'` : `${name}'s`;
}
