/** Request a part: live WhatsApp preview and link, models list follows the make. */
import { requestMessage } from '../components/enquiry/message';
import { waHref } from '../lib/whatsapp';

const form = document.querySelector<HTMLFormElement>('[data-request-form]');
if (form) {
  const $ = <T extends HTMLElement>(s: string) => form.querySelector<T>(s)!;
  const make = $<HTMLSelectElement>('#make');
  const model = $<HTMLInputElement>('#model');
  const year = $<HTMLInputElement>('#year');
  const part = $<HTMLTextAreaElement>('#part');
  const pn = $<HTMLInputElement>('#pn');
  const list = $<HTMLDataListElement>('#models');
  const preview = $<HTMLElement>('[data-preview]');
  const send = $<HTMLAnchorElement>('[data-send]');
  const err = $<HTMLElement>('#part-err');
  const models: Record<string, string[]> = JSON.parse(form.dataset.models || '{}');
  const wa = form.dataset.wa || '';

  const update = () => {
    const part_ = part.value.trim();
    if (part_) err.hidden = true;
    if (!part_) {
      preview.textContent = 'Type the part you need and your message appears here.';
      send.setAttribute('aria-disabled', 'true');
      send.setAttribute('href', '#part');
      send.removeAttribute('target');
      send.removeAttribute('data-tap'); // an empty request is not an enquiry
      return;
    }
    const msg = requestMessage({ make: make.value, model: model.value, year: year.value, part: part_, pn: pn.value });
    preview.textContent = `"${msg}"`;
    send.setAttribute('href', waHref(wa, msg));
    send.setAttribute('target', '_blank');
    send.removeAttribute('aria-disabled');
    send.dataset.tap = 'whatsapp';
  };

  make.addEventListener('change', () => {
    list.replaceChildren(...(models[make.value] ?? []).map((n) => Object.assign(document.createElement('option'), { value: n })));
    update();
  });
  year.addEventListener('input', () => { year.value = year.value.replace(/\D/g, '').slice(0, 4); });
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault()); // Enter in a field must not reload; the link does the work
  send.addEventListener('click', (e) => {
    if (send.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      err.hidden = false;
      part.focus();
    }
  });
  update();
}
