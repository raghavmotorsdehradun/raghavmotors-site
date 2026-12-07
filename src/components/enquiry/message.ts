/** Request-a-part message, shared by the server render and request-form.ts. Pure. */
import { requestPartMessage } from '../../lib/whatsapp';

export interface RequestFields {
  make: string; model: string; year: string; part: string; pn: string;
  /** Optional: chassis number (VIN) and collect / deliver. */
  vin?: string;
  get?: '' | 'collect' | 'deliver';
}

/** "Other" make is not a car name: the visitor writes make and model in the model field. */
export function requestMessage(v: RequestFields, kind: 'request' | 'order' = 'request'): string {
  const make = /^other$/i.test(v.make.trim()) ? '' : v.make;
  if (kind === 'request') return requestPartMessage({ make, model: v.model, year: v.year, part: v.part, partNumber: v.pn });
  // One page for a part or a list (garv, 7 Dec 2026). A single short part reads as the plain request
  // ("I need front brake pads for my 2018 Maruti Swift."); a list goes as written. Then chassis number and collect / deliver.
  const car = [v.year, make, v.model].map((x) => (x || '').trim()).filter(Boolean).join(' ');
  const part = v.part.trim();
  const single = part.length > 0 && part.length <= 60 && !/[\n,;]/.test(part);
  const lines = single
    ? [requestPartMessage({ make, model: v.model, year: v.year, part, partNumber: v.pn })]
    : [`Hi Raghav Motors, I need these parts${car ? ` for my ${car}` : ''}:`, part || '(list to follow)'];
  const vin = (v.vin || '').trim();
  if (vin) lines.push(`Chassis number: ${vin}`);
  if (v.get === 'collect') lines.push("I'll collect them from the shop.");
  if (v.get === 'deliver') lines.push('Please deliver them.');
  return lines.join('\n');
}

export interface EnquiryExtras {
  name: string;
  /** Only when the save worked: a short reference the shop can quote (never an internal link). */
  ref?: string;
  /** Photos chosen on the page: how many, and how many reached the shop's storage. */
  photos?: { tried: number; stored: number };
}

/**
 * Adds what the shop needs from a saved enquiry to a form's WhatsApp message (contract 13.6).
 * The photo line is always honest: the shop never sees photos that were not stored.
 *   Name: Amit
 *   Photos: 2 sent on the website
 *   Ref: 1E8A40C2
 */
export function withEnquiry(base: string, x: EnquiryExtras): string {
  const lines = [base];
  if (x.name.trim()) lines.push(`Name: ${x.name.trim()}`);
  const p = x.photos;
  if (p && p.tried > 0) {
    if (p.stored >= p.tried) lines.push(`Photos: ${p.stored} sent on the website`);
    else if (p.stored > 0) lines.push(`Photos: ${p.stored} of ${p.tried} sent on the website. I'll attach the rest here.`);
    else lines.push("Photos: I'll attach them here.");
  }
  if (x.ref) lines.push(`Ref: ${x.ref}`);
  return lines.join('\n');
}
