import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';
import type {
  Availability,
  Corrections,
  PrescriptionItem,
  QuoteVerdict,
  RequestStatus,
  ReservationStatus,
} from '@/types/models';

import { signedPhotoUrls } from './prescriptions';

export const UNCLEAR_CONFIDENCE = 0.7;

// Embedded one-to-one relations can be typed as either an object or a one-element array.
function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export interface InboxRequest {
  id: string;
  status: RequestStatus;
  sent_at: string;
  expires_at: string;
  distance_km: number | null;
  prescription_id: string;
  itemCount: number;
  unclearCount: number;
  quote: { id: string; verdict: QuoteVerdict; total_price: number | null; created_at: string } | null;
  reservation: {
    id: string;
    pickup_code: string;
    held_until: string;
    status: ReservationStatus;
    collected_at: string | null;
  } | null;
}

export async function listInbox(pharmacyId: string): Promise<InboxRequest[]> {
  const { data, error } = await supabase
    .from('requests')
    .select(
      'id, status, sent_at, expires_at, distance_km, prescription_id, prescription:prescriptions(prescription_items(confidence)), quote:quotes(id, verdict, total_price, created_at, reservation:reservations(id, pickup_code, held_until, status, collected_at))',
    )
    .eq('pharmacy_id', pharmacyId)
    .order('sent_at', { ascending: false });
  if (error) throw error;

  return data.map((row) => {
    const items = one(row.prescription)?.prescription_items ?? [];
    const quote = one(row.quote);
    return {
      id: row.id,
      status: row.status,
      sent_at: row.sent_at,
      expires_at: row.expires_at,
      distance_km: row.distance_km,
      prescription_id: row.prescription_id,
      itemCount: items.length,
      unclearCount: items.filter((i) => (i.confidence ?? 1) < UNCLEAR_CONFIDENCE).length,
      quote: quote
        ? { id: quote.id, verdict: quote.verdict, total_price: quote.total_price, created_at: quote.created_at }
        : null,
      reservation: quote ? one(quote.reservation) : null,
    };
  });
}

export interface CancelledReservation {
  id: string;
  pickup_code: string;
  patient_label: string;
  item_count: number;
  cancelled_at: string;
}

// Reservations whose prescription the patient deleted (the reservation row itself is gone).
export async function listCancellations(pharmacyId: string): Promise<CancelledReservation[]> {
  const { data, error } = await supabase
    .from('reservation_cancellations')
    .select('id, pickup_code, patient_label, item_count, cancelled_at')
    .eq('pharmacy_id', pharmacyId)
    .order('cancelled_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function patientLabel(requestId: string): Promise<string> {
  const { data, error } = await supabase.rpc('request_patient_label', { request_id: requestId });
  if (error) throw error;
  return data || 'Patient';
}

export interface VerifyData {
  requestId: string;
  status: RequestStatus;
  expires_at: string;
  distance_km: number | null;
  doctorName: string | null;
  photoUrl: string | null;
  items: PrescriptionItem[];
  unitPrices: Record<string, number>;
}

export function priceKey(name: string, strength: string | null | undefined): string {
  return `${name.trim().toLowerCase()}|${(strength ?? '').replace(/\s+/g, '').toLowerCase()}`;
}

export async function fetchVerifyData(requestId: string): Promise<VerifyData> {
  const { data, error } = await supabase
    .from('requests')
    .select(
      'id, status, expires_at, distance_km, prescription:prescriptions(id, image_path, doctor_name, prescription_items(*))',
    )
    .eq('id', requestId)
    .single();
  if (error) throw error;

  const rx = one(data.prescription);
  const items = [...(rx?.prescription_items ?? [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  const [photos, medicines] = await Promise.all([
    rx?.image_path ? signedPhotoUrls([rx.image_path]) : Promise.resolve({} as Record<string, string>),
    items.length > 0
      ? supabase
          .from('medicines')
          .select('name, strength, demo_price')
          .in('name', [...new Set(items.map((i) => i.medicine_name))])
      : Promise.resolve({ data: [], error: null }),
  ]);

  // Exact strength match first, otherwise any strength of the same name.
  const unitPrices: Record<string, number> = {};
  for (const m of medicines.data ?? []) {
    unitPrices[priceKey(m.name, m.strength)] = Number(m.demo_price);
    unitPrices[priceKey(m.name, '')] ??= Number(m.demo_price);
  }

  return {
    requestId: data.id,
    status: data.status,
    expires_at: data.expires_at,
    distance_km: data.distance_km,
    doctorName: rx?.doctor_name ?? null,
    photoUrl: rx?.image_path ? (photos[rx.image_path] ?? null) : null,
    items,
    unitPrices,
  };
}

export interface ReplyLinePayload {
  item_id: string;
  availability: Availability;
  price: number | null;
  substitute_name?: string | null;
  corrections?: Corrections | null;
}

export async function submitReply(payload: {
  request_id: string;
  verdict: QuoteVerdict;
  note?: string;
  lines: ReplyLinePayload[];
}) {
  return callFunction<{ quote: { id: string; verdict: QuoteVerdict } }>('submit-reply', payload);
}

export interface PickupLookup {
  reservation: {
    id: string;
    pickup_code: string;
    held_until: string;
    status: ReservationStatus;
    collected_at: string | null;
  };
  patient: { full_name: string; phone: string | null };
  items: {
    id: string;
    medicine_name: string;
    strength: string | null;
    total_qty: number | null;
    availability: Availability;
    price: number | null;
    substitute_name: string | null;
  }[];
  total: number | null;
  note: string | null;
}

export type PickupKey = { token: string } | { code: string };

export function lookupPickup(key: PickupKey) {
  return callFunction<PickupLookup>('confirm-pickup', { ...key, action: 'lookup' });
}

export function confirmPickup(key: PickupKey) {
  return callFunction<{ status: 'collected'; collected_at: string }>('confirm-pickup', {
    ...key,
    action: 'confirm',
  });
}
