import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight, readJson, UUID } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

// New codes start with DT-, older ones with DY-; the digits are unique across both.
const PICKUP_CODE = /^D[TY]-\d{4}$/;

interface QuoteLine {
  item_id: string;
  availability: 'in_stock' | 'same_salt' | 'out';
  price: number | null;
  substitute_name: string | null;
}

interface ReservationRow {
  id: string;
  pharmacy_id: string;
  patient_id: string;
  prescription_id: string;
  pickup_code: string;
  held_until: string;
  status: 'reserved' | 'collected' | 'expired' | 'cancelled';
  collected_at: string | null;
  quote: { total_price: number | null; note: string | null; lines: QuoteLine[] } | null;
}

const CANCELLED_MESSAGE = 'This reservation was cancelled by the patient';

async function ownsPharmacy(pharmacyId: string, userId: string): Promise<boolean> {
  const { data } = await adminClient()
    .from('pharmacies')
    .select('owner_id')
    .eq('id', pharmacyId)
    .maybeSingle();
  return Boolean(data && data.owner_id === userId);
}

interface ItemRow {
  id: string;
  medicine_name: string;
  strength: string | null;
  form: string | null;
  total_qty: number | null;
  dose_note: string | null;
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405, 'bad_request');

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401, 'unauthorized');
  if (caller.role !== 'pharmacy') {
    return errorResponse('Only pharmacies can hand over orders', 403, 'wrong_pharmacy');
  }

  const body = await readJson(req);
  const action = body?.action;
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (action !== 'lookup' && action !== 'confirm') {
    return errorResponse('action must be lookup or confirm', 400, 'bad_request');
  }
  if (!(token && UUID.test(token)) && !PICKUP_CODE.test(code)) {
    return errorResponse('Scan the QR code or enter a code like DT-1234', 400, 'bad_request');
  }

  const admin = adminClient();
  const codes = code ? [`DT-${code.slice(3)}`, `DY-${code.slice(3)}`] : [];
  const reservations = admin
    .from('reservations')
    .select(
      'id, pharmacy_id, patient_id, prescription_id, pickup_code, held_until, status, collected_at, quote:quotes(total_price, note, lines)',
    );
  const { data } = await (token
    ? reservations.eq('qr_token', token)
    : reservations.in('pickup_code', codes)
  ).maybeSingle();
  const reservation = data as ReservationRow | null;
  if (!reservation) {
    // The patient deleted the prescription, which removed the reservation itself.
    const cancellations = admin.from('reservation_cancellations').select('pharmacy_id');
    const { data: cancelled } = await (token
      ? cancellations.eq('qr_token', token)
      : cancellations.in('pickup_code', codes)
    )
      .order('cancelled_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (cancelled && (await ownsPharmacy(cancelled.pharmacy_id, caller.user.id))) {
      return errorResponse(CANCELLED_MESSAGE, 410, 'cancelled');
    }
    return errorResponse('No reservation matches this code', 404, 'not_found');
  }

  if (!(await ownsPharmacy(reservation.pharmacy_id, caller.user.id))) {
    return errorResponse('This reservation is for a different pharmacy', 403, 'wrong_pharmacy');
  }
  if (reservation.status === 'cancelled') {
    return errorResponse(CANCELLED_MESSAGE, 410, 'cancelled');
  }

  const expired =
    reservation.status === 'expired' ||
    (reservation.status === 'reserved' && new Date(reservation.held_until).getTime() < Date.now());

  if (action === 'lookup') {
    const [{ data: patient }, { data: items }] = await Promise.all([
      admin.from('profiles').select('full_name, phone').eq('id', reservation.patient_id).maybeSingle(),
      admin
        .from('prescription_items')
        .select('id, medicine_name, strength, form, total_qty, dose_note')
        .eq('prescription_id', reservation.prescription_id)
        .order('created_at', { ascending: true }),
    ]);
    const lines = new Map((reservation.quote?.lines ?? []).map((l) => [l.item_id, l]));

    return json({
      reservation: {
        id: reservation.id,
        pickup_code: reservation.pickup_code,
        held_until: reservation.held_until,
        status: expired ? 'expired' : reservation.status,
        collected_at: reservation.collected_at,
      },
      patient: { full_name: patient?.full_name ?? '', phone: patient?.phone ?? null },
      items: ((items ?? []) as ItemRow[]).map((item) => {
        const line = lines.get(item.id);
        return {
          ...item,
          availability: line?.availability ?? 'out',
          price: line?.price ?? null,
          substitute_name: line?.substitute_name ?? null,
        };
      }),
      total: reservation.quote?.total_price ?? null,
      note: reservation.quote?.note ?? null,
    });
  }

  if (reservation.status === 'collected') {
    return errorResponse('This order was already handed over', 409, 'already_collected');
  }
  if (expired) {
    if (reservation.status === 'reserved') {
      await admin.from('reservations').update({ status: 'expired' }).eq('id', reservation.id);
    }
    return errorResponse('This reservation has expired', 410, 'expired');
  }

  const collectedAt = new Date().toISOString();
  const { data: updated, error } = await admin
    .from('reservations')
    .update({ status: 'collected', collected_at: collectedAt })
    .eq('id', reservation.id)
    .eq('status', 'reserved')
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('confirm-pickup update failed', error.message);
    return errorResponse('Could not mark as handed over', 500, 'server_error');
  }
  if (!updated) return errorResponse('This order was already handed over', 409, 'already_collected');

  await admin
    .from('prescriptions')
    .update({ status: 'collected' })
    .eq('id', reservation.prescription_id);

  return json({ status: 'collected', collected_at: collectedAt });
});
