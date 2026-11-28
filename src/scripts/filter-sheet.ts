/**
 * Filter sheet: opens the <dialog> with showModal() (focus trap, Escape closes, focus returns),
 * filters the model list by make, remembers the chosen car, and keeps the "Show N parts" label live.
 * Without this script the sheet is a plain GET form (see FilterSheet.astro).
 */
import { setCar, type CarContext } from './car-context';

const dlg = document.querySelector<HTMLDialogElement>('[data-filter-sheet]');
if (dlg && typeof dlg.showModal === 'function') {
  const form = dlg.querySelector<HTMLFormElement>('form')!;
  const makeSel = dlg.querySelector<HTMLSelectElement>('[data-make]')!;
  const modelSel = dlg.querySelector<HTMLSelectElement>('[data-model]')!;
  const yearIn = dlg.querySelector<HTMLInputElement>('[data-year]')!;
  const showBtn = dlg.querySelector<HTMLButtonElement>('[data-show]')!;
  const status = dlg.querySelector<HTMLElement>('[data-count-status]')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let opener: HTMLElement | null = null;

  // ---- model options by make (rebuilt so iOS Safari, which ignores hidden <option>, is fine) ----
  const groups = new Map<string, HTMLOptionElement[]>();
  modelSel.querySelectorAll<HTMLOptionElement>('option[data-make]').forEach((o) => {
    const k = o.dataset.make!;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(o);
  });
  const fillModels = (make: string, keep: string) => {
    modelSel.replaceChildren(new Option('Any model', ''));
    const makes = make ? [make] : [...groups.keys()];
    for (const m of makes) {
      for (const o of groups.get(m) ?? []) {
        const c = new Option(make ? o.dataset.name! : `${o.dataset.makeName} ${o.dataset.name}`, o.value);
        c.dataset.make = o.dataset.make; c.dataset.name = o.dataset.name; c.dataset.makeName = o.dataset.makeName;
        modelSel.append(c);
      }
    }
    modelSel.value = [...modelSel.options].some((o) => o.value === keep) ? keep : '';
  };
  fillModels(makeSel.value, modelSel.value);
  makeSel.addEventListener('change', () => { fillModels(makeSel.value, modelSel.value); scheduleCount(); });
  modelSel.addEventListener('change', () => {
    const o = modelSel.selectedOptions[0];
    if (o?.dataset.make && makeSel.value !== o.dataset.make) { makeSel.value = o.dataset.make; fillModels(o.dataset.make, modelSel.value); }
    scheduleCount();
  });

  // remembered year, for the label only
  try { const raw = sessionStorage.getItem('rm-car'); if (raw) { const c = JSON.parse(raw) as CarContext; if (c.year && modelSel.selectedOptions[0]?.dataset.name === c.modelName) yearIn.value = String(c.year); } } catch { /* ignore */ }

  // ---- open / close ----
  const open = (from: HTMLElement | null) => {
    opener = from;
    if (dlg.open) return;
    dlg.classList.remove('is-closing');
    dlg.showModal();
    document.documentElement.classList.add('sheet-open');
    (from?.dataset.focus === 'car' ? makeSel : dlg.querySelector<HTMLElement>('[data-sheet-close]'))?.focus();
  };
  const close = () => {
    if (!dlg.open) return;
    if (reduce.matches) { dlg.close(); return; }
    dlg.classList.add('is-closing');
    let done = false;
    const fin = () => { if (done) return; done = true; dlg.classList.remove('is-closing'); dlg.close(); };
    dlg.addEventListener('animationend', fin, { once: true });
    setTimeout(fin, 260);
  };
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-filter-open]');
    if (t) { e.preventDefault(); open(t); }
  });
  dlg.querySelector('[data-sheet-close]')?.addEventListener('click', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('sheet-open');
    if (location.hash === '#filters') history.replaceState(null, '', location.pathname + location.search);
    (opener ?? document.querySelector<HTMLElement>('[data-filter-open]'))?.focus();
  });
  if (location.hash === '#filters') open(null);

  // ---- remember the car on submit ----
  form.addEventListener('submit', () => {
    const o = modelSel.selectedOptions[0];
    if (!modelSel.value || !o?.dataset.make) { setCar(null); return; }
    const y = Number.parseInt(yearIn.value, 10);
    const car = {
      makeSlug: o.dataset.make, makeName: o.dataset.makeName ?? '', modelSlug: modelSel.value.split('~').pop()!,
      modelName: o.dataset.name ?? '', year: y >= 1980 && y <= 2100 ? y : null, modelKey: modelSel.value,
    };
    setCar(car as CarContext);
  });

  // ---- live count ----
  const topCat = dlg.dataset.countCategory ?? '';
  const q = dlg.dataset.countQ ?? '';
  let timer = 0; let ctl: AbortController | null = null;
  function scheduleCount() { clearTimeout(timer); timer = window.setTimeout(count, 250); }
  async function count() {
    const sp = new URLSearchParams({ count: '1' });
    if (q) sp.set('q', q);
    const type = form.querySelector<HTMLInputElement>('input[name="sub"]:checked, input[name="category"]:checked')?.value;
    const cat = type || topCat;
    if (cat) sp.set('category', cat);
    const brand = form.querySelector<HTMLInputElement>('input[name="brand"]:checked')?.value;
    if (brand) sp.set('brand', brand);
    if (modelSel.value) sp.set('model', modelSel.value);
    ctl?.abort(); ctl = new AbortController();
    try {
      const r = await fetch('/api/search?' + sp, { signal: ctl.signal });
      if (!r.ok) return;
      const j = (await r.json()) as { count: number; more: boolean };
      const n = j.more ? `${j.count}+` : String(j.count);
      showBtn.textContent = `Show ${n} ${j.count === 1 && !j.more ? 'part' : 'parts'}`;
      status.textContent = `${n} ${j.count === 1 && !j.more ? 'part matches' : 'parts match'}`;
    } catch { /* aborted or offline: keep the label */ }
  }
  form.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'radio') scheduleCount(); });
}
