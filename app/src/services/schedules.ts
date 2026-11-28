import { supabase } from '@/lib/supabase';
import type { RxStatus } from '@/types/models';

import { rescheduleAll } from './alarms';
import type { ScheduleItemWithAlarms } from './doses';
import { toTimeOfDay, type ScheduleSlot } from './scheduleParser';

export interface SchedulePrescription {
  id: string;
  status: RxStatus;
  created_at: string;
  doctor_name: string | null;
  verifiedBy: string | null;
  recipientName: string | null;
  items: ScheduleItemWithAlarms[];
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function fetchSchedulePrescription(id: string): Promise<SchedulePrescription> {
  const { data, error } = await supabase
    .from('prescriptions')
    .select(
      'id, status, created_at, doctor_name, pharmacy:pharmacies!prescriptions_verified_by_pharmacy_id_fkey(name), recipient:care_recipients(name), prescription_items(*, alarms(*))',
    )
    .eq('id', id)
    .order('created_at', { referencedTable: 'prescription_items', ascending: true })
    .single();
  if (error) throw error;
  return {
    id: data.id,
    status: data.status,
    created_at: data.created_at,
    doctor_name: data.doctor_name,
    verifiedBy: one(data.pharmacy)?.name ?? null,
    recipientName: one(data.recipient)?.name ?? null,
    items: data.prescription_items,
  };
}

// Creates one alarms row per medicine per slot, marks the prescription active and schedules alarms.
export async function startReminders(
  prescriptionId: string,
  patientId: string,
  slots: ScheduleSlot[],
  enabled: Record<string, boolean>,
) {
  const rows = slots.flatMap((slot) =>
    slot.doses.map((dose) => ({
      patient_id: patientId,
      item_id: dose.itemId,
      time_of_day: toTimeOfDay(slot.minutes),
      enabled: enabled[slot.key] ?? true,
    })),
  );
  if (rows.length > 0) {
    const { error } = await supabase.from('alarms').insert(rows);
    if (error) throw error;
  }
  const { error: statusError } = await supabase
    .from('prescriptions')
    .update({ status: 'active' })
    .eq('id', prescriptionId);
  if (statusError) throw statusError;
  await rescheduleAll();
}

export async function setSlotEnabled(alarmIds: string[], enabled: boolean) {
  const { error } = await supabase.from('alarms').update({ enabled }).in('id', alarmIds);
  if (error) throw error;
  await rescheduleAll();
}
