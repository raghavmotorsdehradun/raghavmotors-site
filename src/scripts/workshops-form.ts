/**
 * Workshops: name and mobile are required, then the enquiry is saved and WhatsApp opens with the
 * parts-list message ("Hi Raghav Motors, this is <name>. Parts list for my workshop / my fleet:"). WhatsApp opens even if the save fails. Without JS the green link works as is.
 */
import { bindDetails, sendEnquiry, takeOverTap } from './enquiry';

const form = document.querySelector<HTMLFormElement>('[data-workshop-form]');
if (form) {
  const send = form.querySelector<HTMLAnchorElement>('[data-send]')!;
  const label = form.querySelector<HTMLElement>('[data-send-label]')!;
  const status = form.querySelector<HTMLElement>('[data-send-status]')!;
  const details = bindDetails(form.querySelector<HTMLElement>('[data-enq-fields]')!);
  const tap = takeOverTap(send);
  const wa = form.dataset.wa || '';
  const intro = form.dataset.intro || '';
  const tail = form.dataset.tail || 'Sending my parts list:';
  const fallback = form.dataset.message || '';
  const idle = label.textContent || '';
  let sending = false;

  const busy = (on: boolean, text = '') => {
    if (on) send.setAttribute('aria-busy', 'true'); else send.removeAttribute('aria-busy');
    label.textContent = on ? 'Please wait' : idle;
    status.textContent = text;
  };
  async function go() {
    if (sending) return;
    const d = details.validate(true);
    if (!d.ok) return;
    sending = true;
    // "Hi Raghav Motors, this is Amit. Parts list for my workshop / my fleet:"
    const base = intro ? `${intro}, this is ${d.values.name}. ${tail}` : fallback;
    busy(true, 'Saving your details');
    try {
      await sendEnquiry({
        wa,
        baseMessage: base,
        tap,
        onStatus: (t) => busy(true, t),
        enquiry: { type: 'workshop', source: 'workshops_form', name: d.values.name, phone: d.values.phone, email: d.values.email, message: base },
      });
    } finally {
      setTimeout(() => { sending = false; busy(false); }, 1500);
    }
  }
  send.addEventListener('click', (e) => { e.preventDefault(); void go(); });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); void go(); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); void go(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) { sending = false; busy(false); } });
}
