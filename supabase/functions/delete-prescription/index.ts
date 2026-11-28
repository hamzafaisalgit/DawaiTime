import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight, readJson, UUID } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

interface PrescriptionRow {
  id: string;
  patient_id: string;
  image_path: string | null;
  recipient_id: string | null;
}

interface ReservationRow {
  id: string;
  pharmacy_id: string;
  pickup_code: string;
  qr_token: string;
  status: string;
  held_until: string;
}

// Same "Ayesha K." style the pharmacy saw on the request, plus "for Abu" for caregivers.
function patientLabel(fullName: string, recipientName: string | null): string {
  const name = fullName.trim();
  const parts = name.split(/\s+/);
  const base = !name
    ? 'Patient'
    : parts.length === 1
      ? name
      : `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
  return recipientName?.trim() ? `${base} for ${recipientName.trim()}` : base;
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405, 'bad_request');

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401, 'unauthorized');
  if (caller.role !== 'patient' && caller.role !== 'caregiver') {
    return errorResponse('Only patients can delete prescriptions', 403, 'not_owner');
  }

  const body = await readJson(req);
  const prescriptionId = body?.prescription_id;
  if (typeof prescriptionId !== 'string' || !UUID.test(prescriptionId)) {
    return errorResponse('prescription_id is required', 400, 'bad_request');
  }

  const admin = adminClient();
  const { data: rxData } = await admin
    .from('prescriptions')
    .select('id, patient_id, image_path, recipient_id')
    .eq('id', prescriptionId)
    .maybeSingle();
  const rx = rxData as PrescriptionRow | null;
  // Already gone counts as done, so a retry after a dropped connection succeeds.
  if (!rx) return json({ deleted: true, cancelled_requests: 0, cancelled_reservation: false });
  if (rx.patient_id !== caller.user.id) {
    return errorResponse('This prescription belongs to someone else', 403, 'not_owner');
  }

  const now = Date.now();
  const [{ data: reservationData }, { data: profile }, { data: recipient }, { count: itemCount }] =
    await Promise.all([
      admin
        .from('reservations')
        .select('id, pharmacy_id, pickup_code, qr_token, status, held_until')
        .eq('prescription_id', rx.id),
      admin.from('profiles').select('full_name').eq('id', rx.patient_id).maybeSingle(),
      rx.recipient_id
        ? admin.from('care_recipients').select('name').eq('id', rx.recipient_id).maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .from('prescription_items')
        .select('id', { count: 'exact', head: true })
        .eq('prescription_id', rx.id),
    ]);
  const live = ((reservationData ?? []) as ReservationRow[]).filter(
    (r) => r.status === 'reserved' && new Date(r.held_until).getTime() > now,
  );

  // Status changes first: they reach the pharmacies' open screens through realtime before the
  // rows disappear, and stop a pending demo auto-reply.
  const { data: cancelledRequests, error: requestError } = await admin
    .from('requests')
    .update({ status: 'cancelled' })
    .eq('prescription_id', rx.id)
    .eq('status', 'sent')
    .select('id');
  if (requestError) {
    console.error('cancel requests failed', requestError.message);
    return errorResponse('Could not cancel the open requests', 500, 'server_error');
  }
  if (live.length > 0) {
    const { error } = await admin
      .from('reservations')
      .update({ status: 'cancelled' })
      .in('id', live.map((r) => r.id));
    if (error) {
      console.error('cancel reservation failed', error.message);
      return errorResponse('Could not cancel the reservation', 500, 'server_error');
    }
  }

  if (rx.image_path) {
    const { error } = await admin.storage.from('prescriptions').remove([rx.image_path]);
    if (error) console.warn('photo delete failed', error.message);
  }

  // Items, alarms, dose logs, requests, replies and reservations all cascade from here.
  const { error: deleteError } = await admin.from('prescriptions').delete().eq('id', rx.id);
  if (deleteError) {
    console.error('prescription delete failed', deleteError.message);
    return errorResponse('Could not delete the prescription', 500, 'server_error');
  }

  if (live.length > 0) {
    const label = patientLabel(
      (profile as { full_name: string } | null)?.full_name ?? '',
      (recipient as { name: string } | null)?.name ?? null,
    );
    const { error } = await admin.from('reservation_cancellations').insert(
      live.map((r) => ({
        pharmacy_id: r.pharmacy_id,
        pickup_code: r.pickup_code,
        qr_token: r.qr_token,
        patient_label: label,
        item_count: itemCount ?? 0,
      })),
    );
    if (error) console.error('cancellation record failed', error.message);
  }

  return json({
    deleted: true,
    cancelled_requests: cancelledRequests?.length ?? 0,
    cancelled_reservation: live.length > 0,
  });
});
