/**
 * "Get price on WhatsApp" pop-up (product pages). Optional name, mobile and email; both buttons open
 * WhatsApp at once with the link the page button carries. WhatsApp never waits for the save.
 *
 *  - The two buttons in the sheet are real <a target=_blank> links: the tap itself navigates, so iOS
 *    Safari never blocks it. The save is a fire-and-forget keepalive fetch (saveEnquiry), started
 *    in the same tap.
 *  - A mistyped mobile or email stops "Send" with a message under the box (garv, 23 Dec 2026); empty boxes
 *    and "Just open WhatsApp" never do.
 *  - The phone's Back button closes the sheet (scripts/back-closes.ts).
 *  - Saved only when a valid mobile or a valid email was typed (a name alone saves nothing).
 *  - Remembers what was typed (localStorage, may be unavailable). Two "Skip" choices in a row switch
 *    the sheet off for 30 days: the button then opens WhatsApp directly.
 *  - Without JavaScript the page button is still a plain WhatsApp link.
 */
import { productRef, track } from './analytics';
import { trackTap } from './taps';
import { backCloses } from './back-closes';
import { EMAIL_ERROR, isEmail, isJunkPhone, normalisePhone, saveEnquiry } from '../lib/data/enquiries';
import type { EnquirySource } from '../lib/data/types';

const KEY = 'rm-lead';
const MUTE_DAYS = 30;
const SKIPS_TO_MUTE = 2;

interface Memory { name?: string; phone?: string; email?: string; skips?: number; mutedUntil?: number }

const read = (): Memory => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') as Memory; } catch { return {}; }
};
const write = (m: Memory) => {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private mode: nothing remembered */ }
};

const root = document.querySelector<HTMLElement>('[data-lead-sheet]');
const triggers = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-lead]'));

if (root && triggers.length) {
  const panel = root.querySelector<HTMLElement>('.lead-panel')!;
  const form = root.querySelector<HTMLFormElement>('[data-lead-form]')!;
  const nameEl = form.elements.namedItem('name') as HTMLInputElement;
  const phoneEl = form.elements.namedItem('phone') as HTMLInputElement;
  const emailEl = form.elements.namedItem('email') as HTMLInputElement;
  const sendA = root.querySelector<HTMLAnchorElement>('[data-lead-send]')!;
  const skipA = root.querySelector<HTMLAnchorElement>('[data-lead-skip]')!;
  let current: HTMLAnchorElement | null = null;
  let opener: HTMLElement | null = null;
  const back = backCloses(() => { gaveUp(); hide(); });

  const setErr = (el: HTMLInputElement, msg: string) => {
    const p = document.getElementById(`${el.id}-err`)!;
    p.textContent = msg;
    p.hidden = !msg;
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  };
  for (const el of [phoneEl, emailEl]) el.addEventListener('input', () => setErr(el, ''));
  /** Anything typed must be usable; the first bad box gets the focus. */
  const valid = () => {
    const typed = phoneEl.value.trim();
    const p = normalisePhone(typed);
    const mail = emailEl.value.trim();
    const okPhone = !typed || (!!p && !isJunkPhone(p));
    const okMail = !mail || isEmail(mail);
    setErr(phoneEl, okPhone ? '' : 'Enter a 10-digit mobile number, or leave it empty.');
    setErr(emailEl, okMail ? '' : EMAIL_ERROR);
    if (!okPhone) phoneEl.focus(); else if (!okMail) emailEl.focus();
    return okPhone && okMail;
  };

  // The tap is counted when WhatsApp really opens (below), not when this sheet opens.
  for (const t of triggers) t.removeAttribute('data-tap');
  const fireTap = (t: HTMLAnchorElement) => {
    const s = t.dataset.source as EnquirySource | undefined;
    // enquiry_taps.product_id is a uuid; catalogue and shop-added products have text ids, which the database refuses (400).
    const pid = t.dataset.product || '';
    trackTap('whatsapp', s ?? 'product', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pid) ? pid : null);
  };

  const productName = () => (document.getElementById('pname')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);

  function open(t: HTMLAnchorElement) {
    current = t;
    opener = t;
    const m = read();
    nameEl.value = m.name ?? '';
    phoneEl.value = m.phone ?? '';
    emailEl.value = m.email ?? '';
    setErr(phoneEl, ''); setErr(emailEl, '');
    // The page's link may have been rewritten since load (product-car.ts adds the visitor's car): read it now.
    sendA.href = skipA.href = t.href;
    root!.hidden = false;
    document.documentElement.classList.add('lead-open');
    back.opened();
    panel.focus({ preventScroll: true });
    // Phones: do not pop the keyboard over the sheet. Laptops: start typing at once.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) (nameEl.value ? phoneEl : nameEl).focus();
  }

  function hide() {
    if (root!.hidden) return;
    root!.hidden = true;
    document.documentElement.classList.remove('lead-open');
    const from = opener;
    current = opener = null;
    from?.focus?.({ preventScroll: true });
  }
  /** Closed without going on to WhatsApp. */
  function gaveUp() { if (!root!.hidden) track('price_sheet_closed', { product_ref: productRef(), typed: !!(nameEl.value || phoneEl.value || emailEl.value) }); }
  /** The X, the backdrop, Escape. */
  function close() { gaveUp(); hide(); back.closed(); }
  /** WhatsApp is opening. */
  function sent() { hide(); back.keep(); }

  /** Fire and forget. Only a usable mobile or email is sent; a name alone is not enough. */
  function save() {
    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const p = normalisePhone(phoneEl.value.trim());
    const phone = p && !isJunkPhone(p) ? p : '';
    const mail = email && isEmail(email) ? email : '';
    const m = read();
    // Remember what was typed (valid values only), so the next sheet is already filled in.
    write({ ...m, name: name || m.name, phone: phone || m.phone, email: mail || m.email, skips: phone || mail ? 0 : m.skips });
    if (!phone && !mail) return;
    void saveEnquiry({
      type: 'product', source: 'product_price', name, phone, email: mail,
      product_ref: productRef() ?? '', product_name: productName(),
    });
  }

  triggers.forEach((t) => t.addEventListener('click', (e) => {
    const m = read();
    const muted = (m.mutedUntil ?? 0) > Date.now();
    track('price_tapped', { product_ref: productRef(), sheet: !muted });
    if (muted) { fireTap(t); return; } // chose Skip twice: straight to WhatsApp
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(t);
  }));

  // Both sheet links navigate on their own (target=_blank). Handlers only do the bookkeeping.
  sendA.addEventListener('click', (e) => {
    const t = current; if (!t) return;
    if (!valid()) { e.preventDefault(); return; }
    track('price_sheet_submitted', {
      product_ref: productRef(), has_phone: !!phoneEl.value.trim(), has_email: !!emailEl.value.trim(),
    });
    fireTap(t);
    save();
    setTimeout(sent, 0);
  });
  skipA.addEventListener('click', () => {
    const t = current; if (!t) return;
    fireTap(t);
    const m = read();
    const skips = (m.skips ?? 0) + 1;
    track('price_sheet_skipped', { product_ref: productRef(), muted: skips >= SKIPS_TO_MUTE });
    write(skips >= SKIPS_TO_MUTE ? { ...m, skips: 0, mutedUntil: Date.now() + MUTE_DAYS * 86_400_000 } : { ...m, skips });
    setTimeout(sent, 0);
  });

  root.querySelectorAll('[data-lead-close]').forEach((el) => el.addEventListener('click', close));

  // Enter in a field = "Send and open WhatsApp".
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); sendA.click(); }
  });

  // Escape closes; Tab stays inside the sheet.
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('button, a[href], input')).filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0]!, last = items[items.length - 1]!;
    const a = document.activeElement;
    if (e.shiftKey && (a === first || a === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
}
