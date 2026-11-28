/** Request-a-part message, shared by the server render and request-form.ts. Pure. */
import { requestPartMessage } from '../../lib/whatsapp';

export interface RequestFields { make: string; model: string; year: string; part: string; pn: string }

/** "Other" make is not a car name: the visitor writes make and model in the model field. */
export function requestMessage(v: RequestFields): string {
  const make = /^other$/i.test(v.make.trim()) ? '' : v.make;
  return requestPartMessage({ make, model: v.model, year: v.year, part: v.part, partNumber: v.pn });
}

export interface EnquiryExtras {
  name: string;
  /** Only when the save worked: the shop quotes it, and the admin link opens the enquiry. */
  ref?: string;
  adminLink?: string;
  /** Photos chosen on the page: how many, and how many reached the shop's storage. */
  photos?: { tried: number; stored: number };
}

/**
 * Adds what the shop needs from a saved enquiry to a form's WhatsApp message (contract 13.6).
 * The photo line is always honest: the shop never sees photos that were not stored.
 *   Name: Amit
 *   Photos: 2 sent on the website
 *   Ref: 1E8A40C2
 *   https://<site>/admin/enquiries/?id=<id>
 */
export function withEnquiry(base: string, x: EnquiryExtras): string {
  const lines = [base];
  if (x.name.trim()) lines.push(`Name: ${x.name.trim()}`);
  const p = x.photos;
  if (p && p.tried > 0) {
    if (p.stored >= p.tried) lines.push(`Photos: ${p.stored} sent on the website`);
    else if (p.stored > 0) lines.push(`Photos: ${p.stored} of ${p.tried} sent on the website. I will attach the rest here.`);
    else lines.push('Photos: I will attach them here.');
  }
  if (x.ref) lines.push(`Ref: ${x.ref}`);
  if (x.adminLink) lines.push(x.adminLink);
  return lines.join('\n');
}
