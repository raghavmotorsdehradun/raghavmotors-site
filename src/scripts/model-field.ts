/**
 * Model field on the enquiry forms (see ModelField.astro): refill the models when the make
 * changes, and swap to a text box for "Other model" or make "Other". Returns the current model.
 */
export function bindModelField(form: HTMLFormElement, onChange: () => void): () => string {
  const box = form.querySelector<HTMLElement>('[data-model-field]');
  const make = form.querySelector<HTMLSelectElement>('#make');
  if (!box || !make) return () => '';
  const select = box.querySelector<HTMLSelectElement>('[data-model-select]')!;
  const text = box.querySelector<HTMLInputElement>('[data-model-text]')!;
  const models: Record<string, string[]> = JSON.parse(box.dataset.models || '{}');
  const opt = (value: string, label = value) => Object.assign(document.createElement('option'), { value, textContent: label });

  const typing = (on: boolean) => {
    select.hidden = select.disabled = on;
    text.hidden = text.disabled = !on;
  };

  make.addEventListener('change', () => {
    const m = make.value;
    if (m === 'Other') {
      typing(true);
      text.value = '';
    } else {
      select.replaceChildren(opt('', 'Choose'), ...(models[m] ?? []).map((n) => opt(n)), ...(m ? [opt('__other', 'Other model')] : []));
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
  return () => (text.disabled ? select.value : text.value.trim());
}
