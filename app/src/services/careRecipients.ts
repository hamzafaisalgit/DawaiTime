import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

export type CareRecipient = Tables<'care_recipients'>;

export const RELATIONS = [
  'Father',
  'Mother',
  'Grandfather',
  'Grandmother',
  'Husband',
  'Wife',
  'Son',
  'Daughter',
  'Other',
] as const;

export async function listCareRecipients(): Promise<CareRecipient[]> {
  const { data, error } = await supabase
    .from('care_recipients')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function addCareRecipient(caregiverId: string, name: string, relation: string) {
  const { data, error } = await supabase
    .from('care_recipients')
    .insert({ caregiver_id: caregiverId, name: name.trim(), relation: relation.trim() })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateCareRecipient(id: string, name: string, relation: string) {
  const { error } = await supabase
    .from('care_recipients')
    .update({ name: name.trim(), relation: relation.trim() })
    .eq('id', id);
  if (error) throw error;
}

// Their prescriptions stay; the database clears recipient_id on them.
export async function removeCareRecipient(id: string) {
  const { error } = await supabase.from('care_recipients').delete().eq('id', id);
  if (error) throw error;
}

const lastUsedKey = (caregiverId: string) => `last-recipient:${caregiverId}`;

export async function lastUsedRecipient(caregiverId: string): Promise<string | null> {
  return AsyncStorage.getItem(lastUsedKey(caregiverId)).catch(() => null);
}

export async function rememberRecipient(caregiverId: string, recipientId: string) {
  await AsyncStorage.setItem(lastUsedKey(caregiverId), recipientId).catch(() => undefined);
}
