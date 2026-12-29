/**
 * Browser glue shared by Request a part, Workshops and Jump start:
 *   bindDetails(root)  read and validate the EnquiryFields (name, mobile, optional email)
 *   sendEnquiry(...)   save, then ALWAYS open WhatsApp (never blocked by the save)
 *   takeOverTap(link)  count a WhatsApp tap only when a message really goes out
 *
 * The save itself is src/lib/data/enquiries.ts. Opening WhatsApp uses location.href after the
 * awaits: window.open after an await is blocked as a pop-up on iPhones (contract 13.3, step 4).
 */
import { track } from './analytics';
import { trackTap } from './taps';
import {
  EMAIL_ERROR, NAME_ERROR, PHONE_ERROR, isEmail, normalisePhone, saveEnquiry,
  type EnquiryInput, type EnquiryPhoto,
} from '../lib/data/enquiries';
import { withEnquiry } from '../components/enquiry/message';
import { waHref } from '../lib/whatsapp';
import type { EnquirySource } from '../lib/data/types';

export interface Details { name: string; phone: string; email: string }

export interface DetailsApi {
  /** Current values, trimmed. */
  read(): Details;
  /** Show errors and focus the first bad field. strict: name and mobile must be valid. Not strict: nothing is required, but anything typed must be valid. */
  validate(strict: boolean, focus?: boolean): { ok: boolean; values: Details };
  /** Quiet check, no messages: are name and mobile both usable? */
  usable(): boolean;
}

/** Which form this is, for analytics: request, jump_start or workshops. */
const formName = () => location.pathname.replace(/^\/|\/+$/g, '').replace(/-/g, '_');

export function bindDetails(root: HTMLElement): DetailsApi {
  (root.closest('form') ?? root).addEventListener('input', () => track('form_started', { form: formName() }), { once: true });
  const q = <T extends HTMLInputElement>(s: string) => root.querySelector<T>(s)!;
  const name = q('[data-enq-name]');
  const phone = q('[data-enq-phone]');
  // The email box is left out on some forms (jump start): a stand-in input keeps the code simple.
  const email = root.querySelector<HTMLInputElement>('[data-enq-email]') ?? document.createElement('input');
  const errOf = (el: HTMLInputElement) => (document.getElementById(el.getAttribute('aria-describedby') || '') ?? document.createElement('p')) as HTMLElement;
  const set = (el: HTMLInputElement, msg: string) => {
    const e = errOf(el);
    e.textContent = msg;
    e.hidden = !msg;
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  };
  const read = (): Details => ({ name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim() });
  for (const el of [name, phone, email]) el.addEventListener('input', () => set(el, ''));
  // A plain 10-digit number as you leave the field: +91 97191 91710 -> 9719191710.
  phone.addEventListener('blur', () => {
    const n = normalisePhone(phone.value);
    if (n) phone.value = n;
  });
  return {
    read,
    usable() {
      const v = read();
      return !!v.name && !!normalisePhone(v.phone) && (!v.email || isEmail(v.email));
    },
    validate(strict, focus = true) {
      const v = read();
      const bad: HTMLInputElement[] = [];
      const check = (el: HTMLInputElement, ok: boolean, msg: string) => { set(el, ok ? '' : msg); if (!ok) bad.push(el); };
      check(name, !strict || !!v.name, NAME_ERROR);
      check(phone, !strict && !v.phone ? true : !!normalisePhone(v.phone), PHONE_ERROR);
      check(email, !v.email || isEmail(v.email), EMAIL_ERROR);
      if (bad.length) track('form_error', { form: formName(), fields: bad.map((el) => (el === name ? 'name' : el === phone ? 'phone' : 'email')) });
      if (focus) bad[0]?.focus();
      return { ok: bad.length === 0, values: v };
    },
  };
}

/** Open WhatsApp from a tap, after any awaits. */
export function openWhatsApp(href: string): void {
  location.href = href;
}

/**
 * A WhatsApp link with data-tap would be counted on every click, even one that validation stops.
 * Take the attributes over: the tap is sent by sendEnquiry only when the message goes out.
 */
export function takeOverTap(link: HTMLElement): { fire(): void } {
  const source = (link.dataset.source || 'other') as EnquirySource;
  const product = link.dataset.product || null;
  link.removeAttribute('data-tap');
  return { fire: () => trackTap('whatsapp', source, product) };
}

export interface SendOptions {
  /** The shop's WhatsApp number (settings.whatsapp). */
  wa: string;
  /** The form's own message (what the no-JS link carries). */
  baseMessage: string;
  /** What to save. Omit to skip the save and just open WhatsApp. */
  enquiry?: EnquiryInput;
  photos?: EnquiryPhoto[];
  timeoutMs?: number;
  tap?: { fire(): void };
  /** Shown while saving: "Saving", "Sending photo 2 of 3". */
  onStatus?: (text: string) => void;
}

/** Save (if asked), build the message, open WhatsApp. Resolves only if navigation did not happen. */
export async function sendEnquiry(o: SendOptions): Promise<void> {
  let message = o.baseMessage;
  try {
    if (o.enquiry) {
      o.onStatus?.('Saving your details');
      const r = await saveEnquiry(o.enquiry, {
        photos: o.photos,
        timeoutMs: o.timeoutMs,
        onProgress: (done, total) => { if (total > 0 && done < total) o.onStatus?.(`Sending photo ${done + 1} of ${total}`); },
      });
      message = withEnquiry(o.baseMessage, {
        name: o.enquiry.name,
        ref: r.saved ? r.ref : undefined,
        photos: r.photosTried ? { tried: r.photosTried, stored: r.photosStored } : undefined,
      });
    }
  } catch {
    // saveEnquiry never throws, but nothing here may ever stop WhatsApp.
  }
  o.onStatus?.('Opening WhatsApp');
  o.tap?.fire();
  openWhatsApp(waHref(o.wa, message));
}
