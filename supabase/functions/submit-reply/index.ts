import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight, readJson, UUID } from '../_shared/cors.ts';
import { createReply, ReplyError, type Verdict } from '../_shared/reply.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

const VERDICTS = new Set<Verdict>(['verified', 'corrected', 'unreadable']);
const CANCELLED = 'The patient cancelled this prescription';

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405, 'bad_request');

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401, 'unauthorized');
  if (caller.role !== 'pharmacy') {
    return errorResponse('Only pharmacies can reply', 403, 'wrong_pharmacy');
  }

  const body = await readJson(req);
  const requestId = body?.request_id;
  const verdict = body?.verdict as Verdict;
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  if (typeof requestId !== 'string' || !UUID.test(requestId)) {
    return errorResponse('request_id must be a valid id', 400, 'bad_request');
  }
  if (!VERDICTS.has(verdict)) {
    return errorResponse('verdict must be verified, corrected or unreadable', 400, 'bad_request');
  }
  if (verdict === 'unreadable' && !note) {
    return errorResponse('Add a note telling the patient what is unclear', 400, 'note_required');
  }

  const admin = adminClient();
  const { data: request } = await admin
    .from('requests')
    .select('id, status, expires_at, pharmacy_id')
    .eq('id', requestId)
    .maybeSingle();
  // Deleting a prescription removes its requests, so a missing request means the patient cancelled.
  if (!request) return errorResponse(CANCELLED, 410, 'cancelled');
  const { data: pharmacy } = await admin
    .from('pharmacies')
    .select('owner_id, status')
    .eq('id', request.pharmacy_id)
    .maybeSingle();
  if (!pharmacy || pharmacy.owner_id !== caller.user.id || pharmacy.status !== 'approved') {
    return errorResponse('This request belongs to another pharmacy', 403, 'wrong_pharmacy');
  }
  if (request.status === 'cancelled') return errorResponse(CANCELLED, 410, 'cancelled');
  if (request.status !== 'sent') {
    return errorResponse('You have already replied to this request', 409, 'already_replied');
  }
  if (new Date(request.expires_at).getTime() < Date.now()) {
    return errorResponse('The time to reply has passed', 410, 'expired');
  }

  try {
    const quote = await createReply({ requestId, verdict, note: note || null, lines: body?.lines });
    return json({ quote });
  } catch (error) {
    if (error instanceof ReplyError) return errorResponse(error.message, error.status, error.code);
    console.error('submit-reply failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse('Could not send the reply', 500, 'server_error');
  }
});
