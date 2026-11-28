import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight, readJson, UUID } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';
import { MEAL_TIMINGS, OCR_SYSTEM_PROMPT } from './prompt.ts';

// The app waits up to 40 s in total, so give the model a little less than that.
const MODEL_TIMEOUT_MS = 35_000;
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Overridable with the GROQ_MODEL secret, so the model can change without a redeploy.
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
// Trigram similarity at or above this counts as "the same medicine" as a catalogue entry.
const MATCH_THRESHOLD = 0.45;
const UNMATCHED_CONFIDENCE_CAP = 0.5;
const COUNTABLE_FORMS = new Set(['tablet', 'capsule']);
const FORMS = new Set([
  'tablet',
  'capsule',
  'syrup',
  'suspension',
  'injection',
  'drops',
  'cream',
  'ointment',
  'inhaler',
  'sachet',
  'other',
]);

type MealTiming = (typeof MEAL_TIMINGS)[number];

interface ModelMedicine {
  medicine_name: string;
  strength: string;
  form: string;
  morning: number;
  noon: number;
  night: number;
  timing: MealTiming;
  duration_days: number | null;
  total_qty: number | null;
  dose_note: string;
  as_needed: boolean;
  confidence: number;
}

interface ModelResult {
  is_prescription: boolean;
  legible: boolean;
  doctor_name: string;
  medicines: ModelMedicine[];
}

interface MedicineMatch {
  name: string;
  strength: string;
  form: string;
  score: number;
}

class TimeoutError extends Error {}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function positiveInt(value: unknown): number | null {
  const n = num(value, NaN);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function dose(value: unknown): number {
  const n = Math.max(0, num(value));
  return Math.min(Math.round(n * 2) / 2, 20);
}

function normaliseForm(raw: string): string {
  const form = raw.toLowerCase();
  if (FORMS.has(form)) return form;
  if (form.startsWith('tab')) return 'tablet';
  if (form.startsWith('cap')) return 'capsule';
  if (form.startsWith('syr') || form.startsWith('syp')) return 'syrup';
  if (form.startsWith('susp')) return 'suspension';
  if (form.startsWith('inj')) return 'injection';
  if (form.includes('drop')) return 'drops';
  return form ? 'other' : '';
}

// The model output is untrusted: coerce every field into the shape the table expects.
function parseModelResult(raw: unknown): ModelResult {
  const obj = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(obj.items) ? obj.items : Array.isArray(obj.medicines) ? obj.medicines : [];
  const medicines = list.map((entry): ModelMedicine => {
    const m = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
    const timing = MEAL_TIMINGS.find((t) => t === m.timing) ?? 'any';
    return {
      medicine_name: str(m.medicine_name),
      strength: str(m.strength),
      form: normaliseForm(str(m.form)),
      morning: dose(m.morning),
      noon: dose(m.noon),
      night: dose(m.night),
      timing,
      duration_days: positiveInt(m.duration_days),
      total_qty: positiveInt(m.total_qty),
      dose_note: str(m.dose_note),
      as_needed: m.as_needed === true,
      confidence: Math.min(1, Math.max(0, num(m.confidence, 0.5))),
    };
  });
  return {
    is_prescription: obj.is_prescription !== false,
    legible: obj.legible !== false,
    doctor_name: str(obj.doctor_name),
    medicines: medicines.filter((m) => m.medicine_name.length > 0),
  };
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// Reasoning models may wrap the JSON in <think> blocks or code fences; keep only the object.
function extractJson(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('Model reply contained no JSON object');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function callGroqOCR(base64Image: string, mimeType: string): Promise<unknown> {
  const apiKey = Deno.env.get('GROQ_API_KEY');
  if (!apiKey) throw new Error('Missing GROQ_API_KEY');
  const model = Deno.env.get('GROQ_MODEL') || DEFAULT_GROQ_MODEL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `${OCR_SYSTEM_PROMPT}
Return strictly valid JSON with an "items" array.`,
          },
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${base64Image}` },
              },
              {
                type: 'text',
                text: 'Extract all medicines, strengths, dosages, frequencies, slots, and duration_days from this prescription as JSON.',
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      // Logged server-side only; the client gets a plain model_error.
      throw new Error(`Groq failed (${res.status}): ${(await res.text()).slice(0, 500)}`);
    }

    const body = await res.json();
    const rawText = body?.choices?.[0]?.message?.content;
    if (typeof rawText !== 'string' || !rawText.trim()) throw new Error('Empty response from Groq');
    return extractJson(rawText);
  } catch (error) {
    if (controller.signal.aborted) throw new TimeoutError('Model call timed out');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function readPrescription(base64: string, mimeType: string): Promise<ModelResult> {
  return parseModelResult(await callGroqOCR(base64, mimeType));
}

function sameBrand(catalogueName: string, written: string): boolean {
  const a = catalogueName.toLowerCase().replace(/[^a-z]/g, '');
  const b = written.toLowerCase().replace(/[^a-z]/g, '');
  return a.length >= 3 && b.length >= 3 && a.slice(0, 3) === b.slice(0, 3);
}

async function bestMatch(name: string, strength: string): Promise<MedicineMatch | null> {
  const { data, error } = await adminClient().rpc('match_medicine', {
    q: strength ? `${name} ${strength}` : name,
  });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data[0] as MedicineMatch;
}

async function toItemRow(prescriptionId: string, m: ModelMedicine) {
  let medicineName = m.medicine_name;
  let strength = m.strength;
  let form = m.form;
  let confidence = m.confidence;

  const match = await bestMatch(m.medicine_name, m.strength);
  if (match && match.score >= MATCH_THRESHOLD) {
    // A generic name can match a brand's generic_name; keep what the doctor wrote in that case.
    if (sameBrand(match.name, m.medicine_name)) {
      medicineName = match.name;
      strength = strength || match.strength;
      form = form || match.form;
    }
  } else {
    confidence = Math.min(confidence, UNMATCHED_CONFIDENCE_CAP);
  }

  let totalQty = m.total_qty;
  const perDay = m.morning + m.noon + m.night;
  if (totalQty === null && !m.as_needed && m.duration_days && COUNTABLE_FORMS.has(form) && perDay > 0) {
    totalQty = Math.ceil(perDay * m.duration_days);
  }

  return {
    prescription_id: prescriptionId,
    medicine_name: medicineName,
    strength: strength || null,
    form: form || null,
    morning: m.morning,
    noon: m.noon,
    night: m.night,
    timing: m.timing,
    duration_days: m.duration_days,
    total_qty: totalQty,
    dose_note: m.dose_note || null,
    as_needed: m.as_needed,
    confidence: Math.round(confidence * 100) / 100,
  };
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405, 'bad_request');

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401, 'unauthorized');

  const body = await readJson(req);
  const prescriptionId = body?.prescription_id;
  if (typeof prescriptionId !== 'string' || !UUID.test(prescriptionId)) {
    return errorResponse('prescription_id must be a valid id', 400, 'bad_request');
  }

  const admin = adminClient();
  const { data: rx } = await admin
    .from('prescriptions')
    .select('id, patient_id, image_path, status')
    .eq('id', prescriptionId)
    .maybeSingle();
  if (!rx || rx.patient_id !== caller.user.id) {
    return errorResponse('Prescription not found', 404, 'not_found');
  }
  if (rx.status !== 'scanned') {
    return errorResponse('This prescription has already been sent', 409, 'already_sent');
  }
  if (!rx.image_path) return errorResponse('No photo for this prescription', 400, 'no_photo');

  const { data: photo, error: downloadError } = await admin.storage
    .from('prescriptions')
    .download(rx.image_path);
  if (downloadError || !photo) {
    console.error('ocr-extract download failed', downloadError?.message);
    return errorResponse('Could not open the prescription photo', 404, 'no_photo');
  }

  let result: ModelResult;
  try {
    const bytes = new Uint8Array(await photo.arrayBuffer());
    result = await readPrescription(toBase64(bytes), photo.type || 'image/jpeg');
  } catch (error) {
    if (error instanceof TimeoutError) {
      return errorResponse('Reading took too long. Please try again.', 504, 'timeout');
    }
    console.error('ocr-extract model failed', error instanceof Error ? error.message : 'unknown');
    return errorResponse('Could not read the prescription right now.', 502, 'model_error');
  }

  if (!result.is_prescription) {
    return errorResponse('This photo does not look like a prescription.', 422, 'not_a_prescription');
  }
  if (!result.legible || result.medicines.length === 0) {
    return errorResponse('The prescription could not be read clearly.', 422, 'unreadable');
  }

  const rows = await Promise.all(result.medicines.map((m) => toItemRow(prescriptionId, m)));

  const { error: deleteError } = await admin
    .from('prescription_items')
    .delete()
    .eq('prescription_id', prescriptionId);
  if (deleteError) {
    console.error('ocr-extract delete failed', deleteError.message);
    return errorResponse('Could not save the medicines', 500, 'save_failed');
  }

  const { data: items, error: insertError } = await admin
    .from('prescription_items')
    .insert(rows)
    .select('*')
    .order('created_at', { ascending: true });
  if (insertError) {
    console.error('ocr-extract insert failed', insertError.message);
    return errorResponse('Could not save the medicines', 500, 'save_failed');
  }

  const doctorName = result.doctor_name || null;
  await admin.from('prescriptions').update({ doctor_name: doctorName }).eq('id', prescriptionId);

  return json({ items, doctor_name: doctorName });
});
