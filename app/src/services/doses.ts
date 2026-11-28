// Reads the patient's active schedules and turns them into concrete dose times.
// Shared by the alarm engine (also in the background), Home and the Alarms tab.

import { supabase } from '@/lib/supabase';
import type { Alarm, DoseLog, DoseSlot, DoseStatus, PrescriptionItem } from '@/types/models';

import {
  amountLabel,
  courseWindow,
  dayOfCourse,
  expandOccurrences,
  formatClock,
  groupByTime,
  parseClock,
  slotKey,
  SLOTS,
  TIMING_LABEL,
  type DoseEntry,
} from './scheduleParser';

export interface ActiveSchedule {
  prescriptionId: string;
  createdAt: string;
  doctorName: string | null;
  verifiedBy: string | null;
  // The person a caregiver gives these medicines to; null for patients' own prescriptions.
  recipient: { id: string; name: string; relation: string } | null;
  items: (PrescriptionItem & { alarms: Alarm[] })[];
}

export interface DoseRef {
  alarmId: string;
  itemId: string;
  prescriptionId: string;
  name: string;
  strength: string | null;
  amountLabel: string;
  timingLabel: string;
  doseNote: string | null;
  slot: DoseSlot;
  totalDays: number | null;
  verified: boolean;
  pharmacyName: string | null;
  recipientId: string | null;
  recipientName: string | null;
  recipientRelation: string | null;
}

export interface AlarmEntry extends DoseEntry {
  ref: DoseRef;
}

export interface DoseGroup {
  key: string;
  at: Date;
  doses: (DoseRef & { day: number })[];
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function loadActiveSchedules(): Promise<ActiveSchedule[]> {
  const { data, error } = await supabase
    .from('prescriptions')
    .select(
      'id, created_at, doctor_name, pharmacy:pharmacies!prescriptions_verified_by_pharmacy_id_fkey(name), recipient:care_recipients(id, name, relation), prescription_items(*, alarms(*))',
    )
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((rx) => ({
    prescriptionId: rx.id,
    createdAt: rx.created_at,
    doctorName: rx.doctor_name,
    verifiedBy: one(rx.pharmacy)?.name ?? null,
    recipient: one(rx.recipient),
    items: rx.prescription_items,
  }));
}

// alarms rows store only a time, so match an item's alarms (in time order) to its dose slots.
function slotsForAlarms(item: PrescriptionItem, alarms: Alarm[]): Map<string, DoseSlot> {
  const slots = SLOTS.filter((s) => Number(item[s]) > 0);
  const sorted = [...alarms].sort((a, b) => a.time_of_day.localeCompare(b.time_of_day));
  const map = new Map<string, DoseSlot>();
  sorted.forEach((alarm, index) => map.set(alarm.id, slots[index] ?? slots[slots.length - 1] ?? 'morning'));
  return map;
}

export function buildEntries(schedules: ActiveSchedule[]): AlarmEntry[] {
  const entries: AlarmEntry[] = [];
  for (const schedule of schedules) {
    for (const item of schedule.items) {
      if (item.as_needed || item.alarms.length === 0) continue;
      const times = item.alarms.map((a) => parseClock(a.time_of_day));
      // Reminders started when the alarms rows were created; the course runs from the next dose after that.
      const startedAt = new Date(
        Math.min(...item.alarms.map((a) => new Date(a.created_at).getTime())),
      );
      const window = courseWindow(times, startedAt, item.duration_days);
      const slots = slotsForAlarms(item, item.alarms);

      for (const alarm of item.alarms) {
        if (!alarm.enabled) continue;
        const slot = slots.get(alarm.id) ?? 'morning';
        entries.push({
          id: alarm.id,
          minutes: parseClock(alarm.time_of_day),
          firstDose: window.firstDose,
          endsAt: window.endsAt,
          ref: {
            alarmId: alarm.id,
            itemId: item.id,
            prescriptionId: schedule.prescriptionId,
            name: item.medicine_name,
            strength: item.strength,
            amountLabel: amountLabel(Number(item[slot]) || 1, item.form),
            timingLabel: TIMING_LABEL[item.timing],
            doseNote: item.dose_note,
            slot,
            totalDays: item.duration_days,
            verified: schedule.verifiedBy !== null,
            pharmacyName: schedule.verifiedBy,
            recipientId: schedule.recipient?.id ?? null,
            recipientName: schedule.recipient?.name ?? null,
            recipientRelation: schedule.recipient?.relation ?? null,
          },
        });
      }
    }
  }
  return entries;
}

export function doseGroups(entries: AlarmEntry[], from: Date, to: Date): DoseGroup[] {
  return groupByTime(expandOccurrences(entries, from, to)).map((group) => ({
    key: `${slotKey(group.at.getHours() * 60 + group.at.getMinutes())}_${group.at.getTime()}`,
    at: group.at,
    doses: group.entries.map((entry) => ({ ...entry.ref, day: dayOfCourse(group.at, entry.firstDose) })),
  }));
}

export function logKey(alarmId: string, scheduledAt: Date | string): string {
  return `${alarmId}|${new Date(scheduledAt).getTime()}`;
}

export async function loadLogs(from: Date, to: Date): Promise<DoseLog[]> {
  const { data, error } = await supabase
    .from('dose_logs')
    .select('*')
    .gte('scheduled_at', from.toISOString())
    .lt('scheduled_at', to.toISOString());
  if (error) throw error;
  return data;
}

export async function logDoses(
  alarmIds: string[],
  scheduledAt: Date | string,
  status: DoseStatus,
  skipReason: string | null = null,
  { overwrite = true }: { overwrite?: boolean } = {},
) {
  if (alarmIds.length === 0) return;
  const { data } = await supabase.auth.getSession();
  const patientId = data.session?.user.id;
  if (!patientId) throw new Error('Please sign in again.');
  const when = new Date(scheduledAt).toISOString();
  const { error } = await supabase.from('dose_logs').upsert(
    alarmIds.map((alarmId) => ({
      patient_id: patientId,
      alarm_id: alarmId,
      scheduled_at: when,
      status,
      skip_reason: skipReason,
      acted_at: new Date().toISOString(),
    })),
    { onConflict: 'alarm_id,scheduled_at', ignoreDuplicates: !overwrite },
  );
  if (error) throw error;
}

export async function removeDoseLogs(alarmIds: string[], scheduledAt: Date | string) {
  if (alarmIds.length === 0) return;
  const { error } = await supabase
    .from('dose_logs')
    .delete()
    .in('alarm_id', alarmIds)
    .eq('scheduled_at', new Date(scheduledAt).toISOString());
  if (error) throw error;
}

export interface ScheduleItemWithAlarms extends PrescriptionItem {
  alarms: Alarm[];
}

export interface StartedSlot {
  key: string;
  minutes: number;
  timeLabel: string;
  enabled: boolean;
  alarmIds: string[];
  doses: { itemId: string; name: string; strength: string | null; amountLabel: string; timingLabel: string; doseNote: string | null }[];
}

export interface CourseSpan {
  itemId: string;
  name: string;
  strength: string | null;
  firstDose: Date;
  endsAt: Date | null;
  days: number | null;
}

// Slots of a schedule whose reminders were already started, read back from the alarms rows.
export function slotsFromAlarms(items: ScheduleItemWithAlarms[]): StartedSlot[] {
  const map = new Map<number, StartedSlot>();
  for (const item of items) {
    const slots = slotsForAlarms(item, item.alarms);
    for (const alarm of item.alarms) {
      const minutes = parseClock(alarm.time_of_day);
      const slot = map.get(minutes) ?? {
        key: slotKey(minutes),
        minutes,
        timeLabel: formatClock(minutes),
        enabled: true,
        alarmIds: [],
        doses: [],
      };
      const doseSlot = slots.get(alarm.id) ?? 'morning';
      slot.alarmIds.push(alarm.id);
      slot.enabled = slot.enabled && alarm.enabled;
      slot.doses.push({
        itemId: item.id,
        name: item.medicine_name,
        strength: item.strength,
        amountLabel: amountLabel(Number(item[doseSlot]) || 1, item.form),
        timingLabel: TIMING_LABEL[item.timing],
        doseNote: item.dose_note,
      });
      map.set(minutes, slot);
    }
  }
  return [...map.values()].sort((a, b) => a.minutes - b.minutes);
}

export function coursesFromAlarms(items: ScheduleItemWithAlarms[]): CourseSpan[] {
  return items
    .filter((item) => !item.as_needed && item.alarms.length > 0)
    .map((item) => {
      const startedAt = new Date(Math.min(...item.alarms.map((a) => new Date(a.created_at).getTime())));
      const window = courseWindow(
        item.alarms.map((a) => parseClock(a.time_of_day)),
        startedAt,
        item.duration_days,
      );
      return {
        itemId: item.id,
        name: item.medicine_name,
        strength: item.strength,
        firstDose: window.firstDose,
        endsAt: window.endsAt,
        days: item.duration_days,
      };
    });
}

export interface HistoryRow {
  id: string;
  scheduled_at: string;
  status: DoseStatus;
  skip_reason: string | null;
  medicine: string;
}

export async function loadHistory(days = 7): Promise<HistoryRow[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const { data, error } = await supabase
    .from('dose_logs')
    .select('id, scheduled_at, status, skip_reason, alarm:alarms(item:prescription_items(medicine_name, strength))')
    .gte('scheduled_at', since.toISOString())
    .lte('scheduled_at', new Date().toISOString())
    .order('scheduled_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data.map((row) => {
    const item = one(one(row.alarm)?.item);
    return {
      id: row.id,
      scheduled_at: row.scheduled_at,
      status: row.status,
      skip_reason: row.skip_reason,
      medicine: item ? [item.medicine_name, item.strength].filter(Boolean).join(' ') : 'Medicine',
    };
  });
}
