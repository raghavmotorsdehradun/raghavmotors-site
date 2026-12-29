/**
 * Listing filters.
 *  - Every filter form (phone sheet, desktop rail): the model list follows the chosen make (Model stays
 *    disabled until a make is chosen), and the
 *    chosen car is remembered on submit.
 *  - Sheet: opens the <dialog> with showModal() (focus trap, Escape closes, focus returns); its
 *    button says "No parts match" when the ticks match nothing (never a number: garv, 23 Dec 2026).
 *  - Rail: applies each change straight away (a GET submit, so the URL stays the source of truth).
 * Without this script both are plain GET forms (see FilterSheet.astro and FilterRail.astro).
 */
import { track } from './analytics';
import { getCar, setCar, type CarContext } from './car-context';

/** Returns a function that puts the page's own car back (a sheet closed without applying). */
function wireCar(form: HTMLFormElement, onChange: () => void): () => void {
  const makeSel = form.querySelector<HTMLSelectElement>('[data-make]');
  const modelSel = form.querySelector<HTMLSelectElement>('[data-model]');
  const yearIn = form.querySelector<HTMLInputElement>('[data-year]');
  if (!makeSel || !modelSel) return () => {};
  // model options by make (rebuilt so iOS Safari, which ignores hidden <option>, is fine)
  const groups = new Map<string, HTMLOptionElement[]>();
  modelSel.querySelectorAll<HTMLOptionElement>('option[data-make]').forEach((o) => {
    const k = o.dataset.make!;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(o);
  });
  const fillModels = (make: string, keep: string) => {
    modelSel.replaceChildren(new Option('Any model', ''));
    // no make yet: no models to scroll through; the model list opens once a make is chosen
    modelSel.disabled = !make;
    for (const m of make ? [make] : []) {
      for (const o of groups.get(m) ?? []) {
        const c = new Option(o.dataset.name!, o.value);
        c.dataset.make = o.dataset.make; c.dataset.name = o.dataset.name; c.dataset.makeName = o.dataset.makeName;
        modelSel.append(c);
      }
    }
    modelSel.value = [...modelSel.options].some((o) => o.value === keep) ? keep : '';
  };
  const start = { make: makeSel.value, model: modelSel.value };
  fillModels(start.make, start.model);
  const isRail = form.hasAttribute('data-filter-rail');
  makeSel.addEventListener('change', () => {
    const had = modelSel.value;
    fillModels(makeSel.value, modelSel.value);
    if (!isRail) { onChange(); return; }
    // rail: a make alone does not filter (parts are linked to models); clearing the model does
    if (had && !modelSel.value) onChange();
    else if (makeSel.value) modelSel.focus();
  });
  modelSel.addEventListener('change', () => {
    const o = modelSel.selectedOptions[0];
    if (o?.dataset.make && makeSel.value !== o.dataset.make) { makeSel.value = o.dataset.make; fillModels(o.dataset.make, modelSel.value); }
    onChange();
  });

  // remembered year, for the label only
  if (yearIn) {
    const c = getCar(); if (c?.year && modelSel.selectedOptions[0]?.dataset.name === c.modelName) yearIn.value = yearIn.defaultValue = String(c.year);
  }

  form.addEventListener('submit', () => {
    const o = modelSel.selectedOptions[0];
    if (!modelSel.value || !o?.dataset.make) { setCar(null); return; }
    const y = yearIn ? Number.parseInt(yearIn.value, 10) : NaN;
    // the rail submits on every tick: only a change of car counts as choosing one
    if (getCar()?.modelKey !== modelSel.value) {
      track('car_selected', { car_make: o.dataset.make, car_model: modelSel.value.split('~').pop(), source: 'listing_filter' });
    }
    setCar({
      makeSlug: o.dataset.make, makeName: o.dataset.makeName ?? '', modelSlug: modelSel.value.split('~').pop()!,
      modelName: o.dataset.name ?? '', year: y >= 1980 && y <= 2100 ? y : null, modelKey: modelSel.value,
    } as CarContext);
  });
  return () => { makeSel.value = start.make; fillModels(start.make, start.model); };
}

/* ---------- desktop rail: apply on change ---------- */
const rail = document.querySelector<HTMLFormElement>('[data-filter-rail]');
if (rail) {
  const go = () => { rail.requestSubmit ? rail.requestSubmit() : rail.submit(); };
  wireCar(rail, go);
  // arrow keys pick a radio on every press: wait until the visitor stops, so the page does not reload mid-way
  let keyed = false; let wait = 0;
  rail.addEventListener('keydown', (e) => { keyed = e.key.startsWith('Arrow'); });
  rail.addEventListener('pointerdown', () => { keyed = false; });
  rail.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLInputElement && (t.type === 'checkbox' || t.type === 'radio')) {
      clearTimeout(wait);
      if (t.type === 'radio' && keyed) wait = window.setTimeout(go, 900); else go();
    }
  });
}

/* ---------- phone sheet ---------- */
const dlg = document.querySelector<HTMLDialogElement>('[data-filter-sheet]');
if (dlg && typeof dlg.showModal === 'function') {
  const form = dlg.querySelector<HTMLFormElement>('form')!;
  const showBtn = dlg.querySelector<HTMLButtonElement>('[data-show]')!;
  const status = dlg.querySelector<HTMLElement>('[data-count-status]')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let opener: HTMLElement | null = null;
  let timer = 0; let ctl: AbortController | null = null;

  const resetCar = wireCar(form, () => scheduleCount());

  const open = (from: HTMLElement | null) => {
    opener = from;
    if (dlg.open) return;
    dlg.classList.remove('is-closing');
    dlg.showModal();
    document.documentElement.classList.add('sheet-open');
    (from?.dataset.focus === 'car' ? dlg.querySelector<HTMLElement>('[data-make]') : dlg.querySelector<HTMLElement>('[data-sheet-close]'))?.focus();
  };
  const close = () => {
    if (!dlg.open) return;
    if (reduce.matches) { dlg.close(); return; }
    dlg.classList.add('is-closing');
    let done = false;
    const fin = () => { if (done) return; done = true; dlg.classList.remove('is-closing'); dlg.close(); };
    dlg.addEventListener('animationend', fin, { once: true });
    setTimeout(fin, 300);
  };
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-filter-open]');
    if (t) { e.preventDefault(); open(t); }
  });
  dlg.querySelector('[data-sheet-close]')?.addEventListener('click', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('sheet-open');
    // closed without "Show parts": the ticks go back to what the page shows
    clearTimeout(timer); ctl?.abort(); form.reset(); resetCar(); showBtn.textContent = 'Show parts'; status.textContent = '';
    if (location.hash === '#filters') history.replaceState(null, '', location.pathname + location.search);
    (opener ?? document.querySelector<HTMLElement>('[data-filter-open]'))?.focus();
  });
  if (location.hash === '#filters') open(null);

  // live count
  const topCat = dlg.dataset.countCategory ?? '';
  function scheduleCount() { clearTimeout(timer); timer = window.setTimeout(count, 250); }
  async function count() {
    const sp = new URLSearchParams({ count: '1' });
    const fd = new FormData(form);
    let cat = topCat;
    for (const [k, v] of fd) {
      if (typeof v !== 'string' || !v) continue;
      if (k === 'sub' || k === 'category') cat = v;
      else if (k === 'q' || k === 'model' || k === 'brand' || k === 'size') sp.append(k, v);
    }
    if (cat) sp.set('category', cat);
    if (dlg!.dataset.countModel && !sp.has('model')) sp.set('model', dlg!.dataset.countModel);
    ctl?.abort(); ctl = new AbortController();
    try {
      const r = await fetch('/api/search?' + sp, { signal: ctl.signal });
      if (!r.ok) return;
      const j = (await r.json()) as { count: number; more: boolean };
      showBtn.textContent = j.count > 0 ? 'Show parts' : 'No parts match';
      status.textContent = j.count > 0 ? 'Parts match' : 'No parts match';
    } catch { /* aborted or offline: keep the label */ }
  }
  form.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLInputElement && (t.type === 'radio' || t.type === 'checkbox')) scheduleCount();
  });
}
