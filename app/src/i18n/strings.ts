import { en } from './en';
import { ur } from './ur';

export interface Bilingual {
  en: string;
  ur: string;
}

export const alarmActions = {
  taken: { en: en['alarm.taken'], ur: ur['alarm.taken'] },
  snooze: { en: en['alarm.snooze'], ur: ur['alarm.snooze'] },
  turnOff: { en: en['alarm.turnOff'], ur: ur['alarm.turnOff'] },
  backHome: { en: en['alarm.backHome'], ur: ur['alarm.backHome'] },
} satisfies Record<string, Bilingual>;

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

// One line per time of day, matching the bundled voice clips.
export const spokenLines: Record<DayPart, Bilingual> = {
  morning: { en: en['alarm.spoken.morning'], ur: ur['alarm.spoken.morning'] },
  afternoon: { en: en['alarm.spoken.afternoon'], ur: ur['alarm.spoken.afternoon'] },
  evening: { en: en['alarm.spoken.evening'], ur: ur['alarm.spoken.evening'] },
  night: { en: en['alarm.spoken.night'], ur: ur['alarm.spoken.night'] },
};

export function dayPartFor(hour: number): DayPart {
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}
