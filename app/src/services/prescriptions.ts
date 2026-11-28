import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';
import type { MealTiming, Prescription, PrescriptionItem, RxStatus } from '@/types/models';

import { compressImage, uploadJpeg } from './storage';

export type ItemPatch = Partial<
  Pick<
    PrescriptionItem,
    | 'medicine_name'
    | 'strength'
    | 'form'
    | 'morning'
    | 'noon'
    | 'night'
    | 'timing'
    | 'duration_days'
    | 'total_qty'
    | 'dose_note'
    | 'as_needed'
    | 'confidence'
  >
>;

export type PrescriptionWithItems = Prescription & { prescription_items: PrescriptionItem[] };

export interface PrescriptionSummary {
  id: string;
  created_at: string;
  doctor_name: string | null;
  status: RxStatus;
  image_path: string | null;
  verified_by_pharmacy_id: string | null;
  medicineCount: number;
  recipientName: string | null;
}

export async function createScannedPrescription(
  patientId: string,
  localUri: string,
  recipientId: string | null = null,
) {
  const image = await compressImage(localUri);

  const { data: rx, error } = await supabase
    .from('prescriptions')
    .insert(recipientId ? { patient_id: patientId, recipient_id: recipientId } : { patient_id: patientId })
    .select('id')
    .single();
  if (error) throw error;

  const path = `${patientId}/${rx.id}.jpg`;
  await uploadJpeg('prescriptions', path, image.base64);
  const { error: updateError } = await supabase
    .from('prescriptions')
    .update({ image_path: path })
    .eq('id', rx.id);
  if (updateError) throw updateError;
  return rx.id;
}

export async function extractMedicines(prescriptionId: string) {
  return callFunction<{ items: PrescriptionItem[]; doctor_name: string | null }>(
    'ocr-extract',
    { prescription_id: prescriptionId },
    40_000,
  );
}

export async function fetchPrescription(id: string): Promise<PrescriptionWithItems> {
  const { data, error } = await supabase
    .from('prescriptions')
    .select('*, prescription_items(*)')
    .eq('id', id)
    .order('created_at', { referencedTable: 'prescription_items', ascending: true })
    .single();
  if (error) throw error;
  return data;
}

export async function listPrescriptions(limit?: number): Promise<PrescriptionSummary[]> {
  let query = supabase
    .from('prescriptions')
    .select(
      'id, created_at, doctor_name, status, image_path, verified_by_pharmacy_id, prescription_items(count), recipient:care_recipients(name)',
    )
    .order('created_at', { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data.map(({ prescription_items, recipient, ...rest }) => ({
    ...rest,
    medicineCount: prescription_items[0]?.count ?? 0,
    recipientName: (Array.isArray(recipient) ? recipient[0] : recipient)?.name ?? null,
  }));
}

export async function signedPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths)];
  if (unique.length === 0) return {};
  const { data, error } = await supabase.storage.from('prescriptions').createSignedUrls(unique, 3600);
  if (error) throw error;
  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}

export async function updateDoctorName(id: string, doctorName: string) {
  const { error } = await supabase
    .from('prescriptions')
    .update({ doctor_name: doctorName.trim() || null })
    .eq('id', id);
  if (error) throw error;
}

export async function addItem(prescriptionId: string, fields: ItemPatch = {}) {
  const { data, error } = await supabase
    .from('prescription_items')
    .insert({
      prescription_id: prescriptionId,
      medicine_name: '',
      timing: 'after_meal' satisfies MealTiming,
      confidence: 1,
      ...fields,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateItem(id: string, patch: ItemPatch) {
  const { error } = await supabase.from('prescription_items').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteItem(id: string) {
  const { error } = await supabase.from('prescription_items').delete().eq('id', id);
  if (error) throw error;
}

export async function suggestMedicines(query: string) {
  const { data, error } = await supabase.rpc('match_medicine', { q: query });
  if (error) throw error;
  return data;
}

// Demo fallback so the flow never dead-ends when the photo can't be read.
export const SAMPLE_ITEMS: readonly ItemPatch[] = [
  {
    medicine_name: 'Augmentin',
    strength: '625mg',
    form: 'tablet',
    morning: 1,
    noon: 1,
    night: 1,
    timing: 'after_meal',
    duration_days: 5,
    total_qty: 15,
    confidence: 1,
  },
  {
    medicine_name: 'Risek',
    strength: '20mg',
    form: 'capsule',
    morning: 1,
    noon: 0,
    night: 0,
    timing: 'empty_stomach',
    duration_days: 14,
    total_qty: 14,
    confidence: 1,
  },
  {
    medicine_name: 'Panadol',
    strength: '500mg',
    form: 'tablet',
    morning: 1,
    noon: 0,
    night: 1,
    timing: 'after_meal',
    duration_days: 3,
    total_qty: 6,
    confidence: 1,
  },
];

export async function loadSampleItems(prescriptionId: string) {
  const { error } = await supabase
    .from('prescription_items')
    .insert(SAMPLE_ITEMS.map((item) => ({ prescription_id: prescriptionId, medicine_name: '', ...item })));
  if (error) throw error;
}

export const COUNTABLE_FORMS = new Set(['tablet', 'capsule']);

export function computeTotal(item: Pick<PrescriptionItem, 'morning' | 'noon' | 'night' | 'duration_days' | 'form' | 'as_needed'>): number | null {
  const perDay = item.morning + item.noon + item.night;
  if (item.as_needed || !item.duration_days || perDay <= 0) return null;
  if (item.form && !COUNTABLE_FORMS.has(item.form)) return null;
  return Math.ceil(perDay * item.duration_days);
}

export function routeForStatus(status: RxStatus, id: string) {
  switch (status) {
    case 'scanned':
      return { pathname: '/review' as const, params: { id } };
    case 'reserved':
    case 'collected':
      return { pathname: '/reserved' as const, params: { id } };
    case 'active':
      return { pathname: '/schedule' as const, params: { id } };
    default:
      return { pathname: '/replies' as const, params: { id } };
  }
}
