import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';
import type { RxStatus } from '@/types/models';

// Under the 'prescriptions' key, so every screen that refreshes prescriptions refreshes this too.
export const GUIDE_KEY = ['prescriptions', 'judge-guide'] as const;

const dismissedKey = (userId: string) => `judge-guide-dismissed:${userId}`;
const testAlarmKey = (userId: string) => `judge-guide-test-alarm:${userId}`;

export interface GuideProgress {
  dismissed: boolean;
  prescriptions: { id: string; status: RxStatus }[];
  sent: boolean;
  reserved: boolean;
  alarms: boolean;
  testAlarm: boolean;
}

async function hasRows(table: 'requests' | 'reservations' | 'alarms'): Promise<boolean> {
  const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true });
  if (error) throw error;
  return (count ?? 0) > 0;
}

export async function loadGuideProgress(userId: string): Promise<GuideProgress> {
  const [dismissed, testAlarm, rx, sent, reserved, alarms] = await Promise.all([
    AsyncStorage.getItem(dismissedKey(userId)).catch(() => null),
    AsyncStorage.getItem(testAlarmKey(userId)).catch(() => null),
    supabase.from('prescriptions').select('id, status').order('created_at', { ascending: false }).limit(20),
    hasRows('requests'),
    hasRows('reservations'),
    hasRows('alarms'),
  ]);
  if (rx.error) throw rx.error;
  return {
    dismissed: dismissed === '1',
    prescriptions: rx.data,
    sent,
    reserved,
    alarms,
    testAlarm: testAlarm === '1',
  };
}

export async function dismissGuide(userId: string) {
  await AsyncStorage.setItem(dismissedKey(userId), '1').catch(() => undefined);
}

export async function markTestAlarmDone(userId: string) {
  await AsyncStorage.setItem(testAlarmKey(userId), '1').catch(() => undefined);
}
