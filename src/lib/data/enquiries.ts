/**
 * Saved enquiries (docs/data-contract.md section 13). Browser only: plain fetch against the
 * Supabase Data API and Storage with the public key, no supabase-js on public pages.
 *
 *   saveEnquiry(input, { photos })  insert the row, then upload the photos, never throws.
 *
 * The caller ALWAYS opens WhatsApp afterwards, whatever the result says: a save that failed,
 * timed out, hit the flood guard (429) or lost photos must never stop the customer.
 * Visitors cannot read the table, so the insert never asks for the row back (Prefer: return=minimal).
 * In SAMPLE mode (no Supabase configured) nothing is sent: it logs and resolves "not saved".
 */
import { SAMPLE_MODE, SUPABASE_URL, supabaseKeyHeaders } from '../config';
import { track } from '../../scripts/analytics';
import { getTurnstileToken, takeTurnstileToken, warmTurnstile } from '../turnstile';

// Start the invisible spam check the first time anything on the page gets focus (never on page load).
if (typeof document !== 'undefined') document.addEventListener('focusin', () => warmTurnstile(), { once: true });

export type EnquiryType = 'part_request' | 'jump_start' | 'workshop' | 'product' | 'other';

export interface EnquiryInput {
  type: EnquiryType;
  /** e.g. part_request_form, jump_start_form, workshops_form (a-z 0-9 _, up to 30). */
  source: string;
  /** The request, jump start and workshop forms always send it. Product leads may send ''. */
  name: string;
  /** As typed: normalised here. Product leads may send '' when an email is given. */
  phone: string;
  email?: string;
  /** Product leads: the page slug (a-z 0-9 -) and the product's name. */
  product_ref?: string;
  product_name?: string;
  message?: string;
  car_make?: string;
  car_model?: string;
  car_year?: string;
  location_url?: string;
  location_text?: string;
  battery_details?: string;
}

export interface EnquiryPhoto {
  blob: Blob;
  ext: 'webp' | 'jpg';
}

export type SaveReason =
  | 'saved'
  | 'sample' // no database configured: nothing sent
  | 'offline' // network error
  | 'timeout'
  | 'flood' // 429
  | 'field' // 400: a field rule slipped past the form
  | 'refused' // 401/403
  | 'server'; // 5xx or anything else

export interface SaveResult {
  id: string;
  /** First 8 characters of the id, capitals: what the shop quotes. */
  ref: string;
  saved: boolean;
  reason: SaveReason;
  /** Database constraint name when reason is 'field'. */
  constraint?: string;
  photosTried: number;
  photosStored: number;
}

export interface SaveOptions {
  photos?: EnquiryPhoto[];
  /** Insert timeout. Default 4000 ms. */
  timeoutMs?: number;
  /** Each photo upload. Default 12000 ms. */
  photoTimeoutMs?: number;
  /** Stop uploading when this many ms have passed since the call began. Default 25000. */
  photoBudgetMs?: number;
  onProgress?: (done: number, total: number) => void;
}

/* ---------------- field rules, shared by the forms and the save ---------------- */

/** "+91 97191 91710", "09719191710", "097191-91710", "919719191710" -> "9719191710"; else null. */
export function normalisePhone(raw: string): string | null {
  let d = raw.replace(/\D+/g, '');
  if (d.startsWith('0091')) d = d.slice(4);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** One repeated digit, or a straight run: the database drops these too, so the pop-up never even sends them. */
export function isJunkPhone(p: string): boolean {
  return /^(\d)\1{9}$/.test(p) || ['0123456789', '1234567890', '9876543210', '0987654321', '6789012345', '7890123456', '8901234567', '9012345678', '8765432109', '7654321098', '6543210987'].includes(p);
}

export function isEmail(s: string): boolean {
  return s.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

export const PHONE_ERROR = 'Enter a 10-digit mobile number.';
export const NAME_ERROR = 'Enter your name.';
export const EMAIL_ERROR = "That email doesn't look right. Check it or leave it empty.";

/** The id is made here so photos and the WhatsApp link can use it before the row could be read back. */
export const newEnquiryId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

const clip = (s: string | undefined, max: number) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return t || null;
};

const headers = supabaseKeyHeaders;

function reasonFor(status: number): SaveReason {
  if (status === 429) return 'flood';
  if (status === 401 || status === 403) return 'refused';
  if (status === 400) return 'field';
  return 'server';
}

/** Save the enquiry, then upload its photos. Never throws; always resolves. */
export async function saveEnquiry(input: EnquiryInput, opts: SaveOptions = {}): Promise<SaveResult> {
  const id = newEnquiryId();
  const photos = (opts.photos ?? []).slice(0, 5);
  const base: SaveResult = { id, ref: id.slice(0, 8).toUpperCase(), saved: false, reason: 'server', photosTried: photos.length, photosStored: 0 };

  if (SAMPLE_MODE) {
    console.debug('[enquiry] SAMPLE mode, not saved', { ...input, photos: photos.length });
    return { ...base, reason: 'sample' };
  }

  const typed = normalisePhone(input.phone);
  const phone = typed && !isJunkPhone(typed) ? typed : null;
  const email = input.email && isEmail(input.email.trim()) ? input.email.trim().toLowerCase() : null;
  const name = clip(input.name, 60);
  // A lead needs a way to reach the person: a usable phone or a usable email. Nothing else is stored.
  if (!phone && !email) return { ...base, reason: 'field', constraint: 'enquiry_needs_contact' };
  // The forms always ask for both name and mobile.
  if (input.type !== 'product' && input.type !== 'other' && (!name || !phone)) {
    return { ...base, reason: 'field', constraint: !name ? 'enquiry_form_details' : 'enquiry_phone_format' };
  }
  const ref = (input.product_ref ?? '').trim().toLowerCase();

  const year = (input.car_year ?? '').trim();
  const row = {
    id,
    type: input.type,
    name,
    phone,
    email,
    product_ref: /^[a-z0-9-]{1,120}$/.test(ref) ? ref : null,
    product_name: clip(input.product_name, 120),
    message: clip(input.message, 1000),
    car_make: clip(input.car_make, 40),
    car_model: clip(input.car_model, 60),
    car_year: /^(19[5-9]\d|20\d\d)$/.test(year) ? year : null,
    location_url: clip(input.location_url, 300),
    location_text: clip(input.location_text, 200),
    battery_details: clip(input.battery_details, 200),
    offers_ok: true, // owner's decision: no tick box, the line under the fields says so
    page_path: (location.pathname || '/').slice(0, 200),
    source: input.source,
  };

  try {
    // The insert is NOT aborted at the timeout: it is a keepalive request, so it can still land
    // after WhatsApp has opened. We only stop WAITING for it (the message then has no ref).
    // Through the site's own /api/lead (spam check + database gate). A token that is not ready
    // within 1 s is simply left out: the lead is then kept, marked suspect. Never blocks WhatsApp.
    const token = takeTurnstileToken() ?? (await getTurnstileToken(1000));
    const insert = fetch('/api/lead', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...row, token: token ?? undefined, hp: '' }),
    });
    // Second goal: a lead reached the shop. What it was about, never who sent it.
    insert.then((r) => {
      if (r.ok) track('lead_saved', { type: input.type, source: input.source, has_phone: !!phone, has_email: !!email });
      else track('lead_save_failed', { type: input.type, status: r.status });
    }, () => track('lead_save_failed', { type: input.type, status: 0 }));
    const ms = opts.timeoutMs ?? 4000;
    const r = await Promise.race([
      insert,
      new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' })), ms)),
    ]);
    if (r.status === 409) {
      // 23505: the same id again (a double tap). It is the same enquiry, already stored.
    } else if (!r.ok) {
      let constraint: string | undefined;
      if (r.status === 400) {
        try {
          const j = (await r.json()) as { message?: string };
          constraint = /enquiry_[a-z_]+/.exec(j.message ?? '')?.[0];
        } catch { /* body is not JSON */ }
      }
      return { ...base, reason: reasonFor(r.status), constraint };
    }
  } catch (e) {
    const timedOut = (e as Error)?.name === 'TimeoutError' || (e as Error)?.name === 'AbortError';
    return { ...base, reason: timedOut ? 'timeout' : 'offline' };
  }

  const result: SaveResult = { ...base, saved: true, reason: 'saved' };

  // Photos, one after the other, only now that the row exists (storage rules need it).
  const t0 = Date.now();
  const budget = opts.photoBudgetMs ?? 25000;
  for (const [i, p] of photos.entries()) {
    if (Date.now() - t0 > budget) break;
    opts.onProgress?.(i, photos.length);
    try {
      const u = await fetch(`${SUPABASE_URL}/storage/v1/object/enquiry-photos/${id}/${i + 1}.${p.ext}`, {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': p.ext === 'webp' ? 'image/webp' : 'image/jpeg', 'x-upsert': 'false', 'cache-control': '3600' },
        body: p.blob,
        signal: AbortSignal.timeout(opts.photoTimeoutMs ?? 12000),
      });
      if (u.ok) result.photosStored++;
    } catch {
      // Not stored; the message asks for this photo in WhatsApp. Never retried (a 403 never improves).
    }
  }
  opts.onProgress?.(photos.length, photos.length);
  return result;
}
