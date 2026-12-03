/**
 * Home "Find parts for your car" (components/home/FindByCar.astro). Picking a make fills the models
 * (from /api/cars, scripts/cars-list.ts); Show parts remembers the car as "My car" (same shape as
 * scripts/my-car.ts) and goes to /cars/<make>/<model>, or /cars/<make> when no model is picked.
 * A remembered car pre-fills both fields (owner, 3 Dec 2026: no separate "Parts for my car" link, Show parts does it). If the car list
 * cannot load, the form falls back to its plain GET (/cars/go). The hero's "Shop by car" link
 * (href="#find-car") scrolls here and focuses the make field.
 */
import { getCar, markCarRemoved, setCar, type CarContext } from './car-context';
import { loadMakes, type Make } from './cars-list';
import { routes } from '../lib/routes';

const root = document.querySelector<HTMLElement>('[data-find-car]');
if (root) {
  const form = root.querySelector<HTMLFormElement>('[data-fbc-form]')!;
  const makeSel = root.querySelector<HTMLSelectElement>('[data-fbc-make]')!;
  const modelSel = root.querySelector<HTMLSelectElement>('[data-fbc-model]')!;
  const picks = [...root.querySelectorAll<HTMLAnchorElement>('[data-fbc-pick]')];
  const markPick = () => picks.forEach((a) => a.classList.toggle('is-on', a.dataset.fbcPick === makeSel.value));
  let list: Make[] = [];

  const fillModels = (slug: string, keep = '') => {
    const m = list.find((x) => x.slug === slug);
    modelSel.replaceChildren(new Option('Choose model', ''), ...(m?.models ?? []).map(([key, , name]) => new Option(name, key)));
    modelSel.disabled = !m;
    modelSel.value = keep && m?.models.some(([k]) => k === keep) ? keep : '';
  };
  const ready = async () => {
    if (!list.length) list = await loadMakes();
  };

  // popular maker badges: pick that make in the form (plain link to the make page without JS)
  picks.forEach((a) => a.addEventListener('click', async (e) => {
    e.preventDefault();
    makeSel.value = a.dataset.fbcPick ?? '';
    makeSel.dispatchEvent(new Event('change'));
  }));

  // "All cars": open the Make list right here (focus it on browsers without showPicker)
  root.querySelector<HTMLAnchorElement>('[data-fbc-all]')?.addEventListener('click', (e) => {
    e.preventDefault();
    makeSel.focus();
    try { (makeSel as HTMLSelectElement & { showPicker?: () => void }).showPicker?.(); } catch { /* focus is enough */ }
  });

  makeSel.addEventListener('change', async () => {
    markPick();
    if (!makeSel.value) { fillModels(''); return; }
    try { await ready(); } catch { return; }
    fillModels(makeSel.value);
    // straight on to the Model list (owner, 3 Dec 2026); focus alone where showPicker is missing
    modelSel.focus({ preventScroll: !matchMedia('(max-width: 767px)').matches });
    try { (modelSel as HTMLSelectElement & { showPicker?: () => void }).showPicker?.(); } catch { /* focus is enough */ }
  });

  // load the car list early (cached per site version), so the Model list can open within the tap
  const warm = () => { ready().catch(() => { /* picking still works */ }); };
  if ('requestIdleCallback' in window) (window as Window & { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(warm);
  else setTimeout(warm, 1500);

  form.addEventListener('submit', async (e) => {
    if (!makeSel.value) { e.preventDefault(); makeSel.focus(); return; }
    e.preventDefault();
    try { await ready(); } catch { form.submit(); return; } // list not available: the plain GET (/cars/go)
    const m = list.find((x) => x.slug === makeSel.value);
    if (!m) { makeSel.focus(); return; }
    const md = m.models.find(([k]) => k === modelSel.value);
    if (!md) { location.assign(routes.make(m.slug)); return; }
    const prev = getCar();
    const same = prev && prev.makeSlug === m.slug && prev.modelSlug === md[1];
    const car: CarContext = { makeSlug: m.slug, makeName: m.name, modelSlug: md[1], modelName: md[2], year: same ? prev.year : null, modelKey: md[0] };
    setCar(car);
    markCarRemoved(false);
    location.assign(routes.model(m.slug, md[1]));
  });

  // a remembered car: both fields filled in (Show parts then goes straight to it)
  const car = getCar();
  if (car && car.modelSlug && [...makeSel.options].some((o) => o.value === car.makeSlug)) {
    makeSel.value = car.makeSlug;
    markPick();
    ready().then(() => fillModels(car.makeSlug, car.modelKey ?? car.modelSlug ?? '')).catch(() => { /* picking still works */ });
  }

  // hero "Shop by car": scroll here (CSS handles the header offset) and focus the make field
  document.querySelectorAll<HTMLAnchorElement>('a[href="#find-car"]').forEach((a) => {
    a.addEventListener('click', () => {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => makeSel.focus({ preventScroll: true }), calm ? 0 : 450);
    });
  });
}
