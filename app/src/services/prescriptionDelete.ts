import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';
import type { RxStatus } from '@/types/models';

import { rescheduleAll } from './alarms';

export interface DeleteContext {
  id: string;
  status: RxStatus;
  openRequests: number;
  // Pharmacy name of a reservation that is still being held.
  heldAt: string | null;
  alarmIds: string[];
  remindersOn: boolean;
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function loadDeleteContext(id: string): Promise<DeleteContext> {
  const [rx, requests, reservations, items] = await Promise.all([
    supabase.from('prescriptions').select('id, status').eq('id', id).single(),
    supabase.from('requests').select('status, expires_at').eq('prescription_id', id),
    supabase
      .from('reservations')
      .select('status, held_until, pharmacy:pharmacies(name)')
      .eq('prescription_id', id),
    supabase.from('prescription_items').select('alarms(id, enabled)').eq('prescription_id', id),
  ]);
  if (rx.error) throw rx.error;

  const now = Date.now();
  const held = (reservations.data ?? []).find(
    (r) => r.status === 'reserved' && new Date(r.held_until).getTime() > now,
  );
  const alarms = (items.data ?? []).flatMap((i) => i.alarms);
  return {
    id,
    status: rx.data.status,
    openRequests: (requests.data ?? []).filter(
      (r) => r.status === 'sent' && new Date(r.expires_at).getTime() > now,
    ).length,
    heldAt: held ? (one(held.pharmacy)?.name ?? 'the pharmacy') : null,
    alarmIds: alarms.map((a) => a.id),
    remindersOn: alarms.some((a) => a.enabled),
  };
}

// Turns the prescription's alarm rows off and lets the normal reschedule cancel what was set.
export async function stopReminders(alarmIds: string[]) {
  if (alarmIds.length === 0) return;
  const { error } = await supabase.from('alarms').update({ enabled: false }).in('id', alarmIds);
  if (error) throw error;
  await rescheduleAll().catch(() => undefined);
}

export async function deletePrescription(context: DeleteContext) {
  await stopReminders(context.alarmIds);
  await callFunction<{ deleted: boolean }>('delete-prescription', { prescription_id: context.id });
  await rescheduleAll().catch(() => undefined);
}
