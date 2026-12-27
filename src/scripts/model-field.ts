/**
 * Model field on the enquiry forms (see ModelField.astro): refill the models when the make
 * changes, and swap to a text box for "Other model" or make "Other". Returns the current model.
 * An empty form starts with the visitor's remembered car ("My car", car-context.ts).
 * Make and Model are shown as the site's own dropdown (pick-list.ts); a car that is not listed can be typed.
 */
import { getCar } from './car-context';
import { pickList } from './pick-list';

export function bindModelField(form: HTMLFormElement, onChange: () => void): () => string {
  const box = form.querySelector<HTMLElement>('[data-model-field]');
  const make = form.querySelector<HTMLSelectElement>('#make');
  if (!box || !make) return () => '';
  const select = box.querySelector<HTMLSelectElement>('[data-model-select]')!;
  const text = box.querySelector<HTMLInputElement>('[data-model-text]')!;
  const models: Record<string, string[]> = JSON.parse(box.dataset.models || '{}');
  const opt = (value: string, label = value) => Object.assign(document.createElement('option'), { value, textContent: label });

  const host = make.closest<HTMLElement>('.pl-host') ?? undefined;
  const makeList = pickList(make, { label: 'Car make', search: 'Search car makes', none: { text: 'Not in the list?', link: 'Type your car', value: 'Other' }, host });
  const modelList = pickList(select, { label: 'Model', search: 'Search models', none: { text: 'Not in the list?', link: 'Type your model', value: '__other' }, host });

  const typing = (on: boolean) => {
    select.hidden = select.disabled = on;
    text.hidden = text.disabled = !on;
    modelList.sync();
  };

  make.addEventListener('change', () => {
    const m = make.value;
    if (m === 'Other') {
      typing(true);
      text.value = '';
      text.focus();
    } else {
      select.replaceChildren(opt('', 'Model'), ...(models[m] ?? []).map((n) => opt(n)), ...(m ? [opt('__other', 'Other model')] : []));
      typing(false);
    }
    onChange();
  });
  select.addEventListener('change', () => {
    if (select.value !== '__other') return;
    typing(true);
    text.value = '';
    text.focus();
    onChange();
  });
  // Start an empty form with the remembered car. After the caller's setup (its onChange may not exist yet).
  queueMicrotask(() => {
    const car = getCar();
    if (!car || make.value || select.value || text.value) return;
    if (![...make.options].some((o) => o.value === car.makeName)) return;
    make.value = car.makeName;
    makeList.sync();
    make.dispatchEvent(new Event('change'));
    if (car.modelName) {
      if ((models[car.makeName] ?? []).includes(car.modelName)) { select.value = car.modelName; modelList.sync(); }
      else { typing(true); text.value = car.modelName; }
    }
    const year = form.querySelector<HTMLInputElement>('input[name="year"]');
    if (year && !year.value && car.year) year.value = String(car.year);
    onChange();
  });
  return () => (text.disabled ? select.value : text.value.trim());
}
