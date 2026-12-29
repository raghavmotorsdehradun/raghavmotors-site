/**
 * Request a part: live WhatsApp preview and link, models list follows the make, and the send
 * step: check the details, shrink and upload the photos, save the enquiry, open WhatsApp.
 * Without JS the page is a GET form with a ready link (nothing is saved, no photos).
 * WhatsApp opens even when the save fails; only missing part / name / mobile stop the send.
 */
import { track } from './analytics';
import { requestMessage, withEnquiry } from '../components/enquiry/message';
import { waHref } from '../lib/whatsapp';
import { bindDetails, sendEnquiry, takeOverTap } from './enquiry';
import { initPhotoPicker } from './enquiry-photos';
import { bindModelField } from './model-field';

const form = document.querySelector<HTMLFormElement>('[data-request-form]');
if (form) {
  form.noValidate = true; // our own messages, in the page's voice
  const $ = <T extends HTMLElement>(s: string) => form.querySelector<T>(s)!;
  const make = $<HTMLSelectElement>('#make');
  const year = $<HTMLInputElement>('#year');
  const part = $<HTMLTextAreaElement>('#part');
  const pn = $<HTMLInputElement>('#pn');
  const kind = form.dataset.kind === 'order' ? 'order' : 'request';
  const vin = form.querySelector<HTMLInputElement>('#vin');
  const getWay = () => (form.querySelector<HTMLInputElement>('input[name="get"]:checked')?.value ?? '') as '' | 'collect' | 'deliver';
  const preview = $<HTMLElement>('[data-preview]');
  const send = $<HTMLAnchorElement>('[data-send]');
  const label = $<HTMLElement>('[data-send-label]');
  const status = $<HTMLElement>('[data-send-status]');
  const err = $<HTMLElement>('#part-err');
  const wa = form.dataset.wa || '';
  const details = bindDetails($<HTMLElement>('[data-enq-fields]'));
  const picker = initPhotoPicker($<HTMLElement>('[data-photo-picker]'));
  const tap = takeOverTap(send);
  const idleLabel = label.textContent || 'Send on WhatsApp';
  const nameField = $<HTMLInputElement>('[data-enq-name]');

  const modelValue = bindModelField(form, () => update());
  const fields = () => ({ make: make.value, model: modelValue(), year: year.value, part: part.value.trim(), pn: pn.value, vin: vin?.value.trim() ?? '', get: getWay() });
  const baseMessage = () => requestMessage(fields(), kind);

  const update = () => {
    const part_ = part.value.trim();
    if (part_) { err.hidden = true; part.removeAttribute('aria-invalid'); }
    if (!part_) {
      preview.textContent = '';
      if (preview.parentElement) preview.parentElement.hidden = true;
      send.setAttribute('aria-disabled', 'true');
      send.setAttribute('href', '#part');
      send.removeAttribute('target');
      return;
    }
    const msg = withEnquiry(baseMessage(), { name: nameField.value });
    preview.textContent = msg;
    if (preview.parentElement) preview.parentElement.hidden = false;
    send.setAttribute('href', waHref(wa, msg));
    send.removeAttribute('aria-disabled');
  };

  const busy = (on: boolean, text = '') => {
    if (on) send.setAttribute('aria-busy', 'true'); else send.removeAttribute('aria-busy');
    label.textContent = on ? 'Please wait' : idleLabel;
    status.textContent = text;
  };

  let sending = false;
  async function go() {
    if (sending) return;
    // All problems show in one tap; the first one in page order gets the focus.
    const noPart = !part.value.trim();
    err.hidden = !noPart;
    if (noPart) part.setAttribute('aria-invalid', 'true'); else part.removeAttribute('aria-invalid');
    const d = details.validate(true, !noPart);
    if (noPart) { part.focus(); track('form_error', { form: 'request', fields: ['part'] }); }
    if (noPart || !d.ok) return;
    sending = true;
    busy(true, 'Getting your photos ready');
    try {
      await picker.whenIdle();
      const f = fields();
      await sendEnquiry({
        wa,
        baseMessage: baseMessage(),
        tap,
        onStatus: (t) => busy(true, t),
        photos: picker.photos(),
        enquiry: {
          type: 'part_request',
          source: 'part_request_form',
          name: d.values.name,
          phone: d.values.phone,
          email: d.values.email,
          message: [f.pn.trim() ? `${f.part} (part no. ${f.pn.trim()})` : f.part, f.vin ? `Chassis number: ${f.vin}` : '', f.get ? `Wants: ${f.get}` : ''].filter(Boolean).join('\n'),
          car_make: /^other$/i.test(f.make) ? '' : f.make,
          car_model: f.model,
          car_year: f.year,
        },
      });
    } finally {
      // Normally the page is already leaving; this runs if the tab stays (or on Back).
      setTimeout(() => { sending = false; busy(false); }, 1500);
    }
  }

  year.addEventListener('input', () => { year.value = year.value.replace(/\D/g, '').slice(0, 4); });
  vin?.addEventListener('input', () => { vin.value = vin.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20); });
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => { e.preventDefault(); void go(); }); // Enter / Go key sends too
  send.addEventListener('click', (e) => {
    e.preventDefault(); // the link is only the no-JS fallback
    void go();
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) { sending = false; busy(false); } });
  update();
}
