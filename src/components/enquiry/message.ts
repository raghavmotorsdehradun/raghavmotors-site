/** Request-a-part message, shared by the server render and request-form.ts. Pure. */
import { requestPartMessage } from '../../lib/whatsapp';

export interface RequestFields { make: string; model: string; year: string; part: string; pn: string }

/** "Other" make is not a car name: the visitor writes make and model in the model field. */
export function requestMessage(v: RequestFields): string {
  const make = /^other$/i.test(v.make.trim()) ? '' : v.make;
  return requestPartMessage({ make, model: v.model, year: v.year, part: v.part, partNumber: v.pn });
}
