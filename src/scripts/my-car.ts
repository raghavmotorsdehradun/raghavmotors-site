/**
 * "My car" everywhere: fills the strips (components/car/MyCar.astro), opens the picker
 * (components/car/CarDialog.astro) from any [data-car-change], and removes the car from any
 * [data-car-remove]. After a change the page follows the car:
 *   - /cars/<make>/<model>: goes to the new car's page (or back to Shop by car on remove);
 *   - a listing ([data-car-listing]) or any URL with ?model=: same URL with the new ?model= (or none);
 *   - anything else (categories, a product): reloads, so links and fit notes pick up the car.
 */
import { track } from './analytics';
import { carKey, carLabel, fitsCar, getCar, markCarRemoved, setCar, type CarContext, type FitRow } from './car-context';
import { loadMakes, type Make } from './cars-list';
import type { PickList } from './pick-list';
import { routes } from '../lib/routes';

/* ---------- strips ---------- */
function fillStrips() {
  const car = getCar();
  document.querySelectorAll<HTMLElement>('[data-my-car]').forEach((el) => {
    const has = el.querySelector<HTMLElement>('[data-mc-has]');
    const none = el.querySelector<HTMLElement>('[data-mc-none]');
    const acts = el.querySelector<HTMLElement>('[data-mc-acts]');
    if (has) has.hidden = !car;
    if (acts) acts.hidden = !car;
    if (none) none.hidden = !!car;
    const name = el.querySelector<HTMLElement>('[data-mc-name]');
    if (name && car) name.textContent = carLabel(car);
    // the accessible name starts with the words on the button (WCAG 2.5.3 label in name)
    if (car) has?.setAttribute('aria-label', `My car ${carLabel(car)}. Change`);
    // product page: the label says whether the part is listed for the car ("Fits" / "Not listed for")
    const k = el.querySelector<HTMLElement>('[data-mc-k]');
    const box = document.querySelector<HTMLElement>('[data-wa-car]');
    if (k && car && el.dataset.fit === '1' && box && box.dataset.universal !== '1') {
      let rows: FitRow[] = [];
      try { rows = JSON.parse(box.dataset.fits || '[]'); } catch { /* ignore */ }
      const ok = fitsCar(car, rows);
      k.textContent = ok ? 'Fits' : 'Not listed for';
      k.classList.toggle('no', !ok);
      k.classList.add('fitk');
      // the fit word takes room on the line, so the name is the model only ("Fits Swift")
      if (name) name.textContent = carLabel(car, true);
      has?.setAttribute('aria-label', ok ? `Fits ${carLabel(car, true)}, my car. Change` : `Not listed for ${carLabel(car, true)}, my car. Ask us to check. Change`);
    }
    // listings: one tap shows the parts for the remembered car (unless the page is already for it)
    const show = el.querySelector<HTMLAnchorElement>('[data-mc-show]');
    if (show) {
      const u = new URL(location.href);
      const key = car ? carKey(car) : '';
      const already = !car || !key || u.searchParams.get('model') === key || /^\/cars\//.test(u.pathname);
      show.hidden = already;
      if (!already && car) {
        u.searchParams.set('model', key);
        u.searchParams.delete('page');
        u.hash = '';
        show.href = u.pathname + u.search;
        show.textContent = `Show parts for my ${car.modelName ?? car.makeName}`;
      }
    }
    el.hidden = false;
  });
}

/* ---------- where the page goes after a change ---------- */
function follow(car: CarContext | null) {
  const path = location.pathname;
  if (/^\/cars\/[^/]+\/[^/]+$/.test(path)) {
    location.assign(car ? `/cars/${car.makeSlug}/${car.modelSlug}` : '/cars');
    return;
  }
  const u = new URL(location.href);
  if (document.querySelector('[data-car-listing]') || u.searchParams.has('model')) {
    if (car) u.searchParams.set('model', carKey(car));
    else u.searchParams.delete('model');
    u.searchParams.delete('page');
    u.hash = '';
    const next = u.pathname + u.search;
    if (next === path + location.search) location.reload();
    else location.assign(next);
    return;
  }
  location.reload();
}

function remove() {
  setCar(null);
  markCarRemoved(true);
  follow(null);
}

/* ---------- picker ---------- */
const dlg = document.querySelector<HTMLDialogElement>('[data-car-dialog]');
if (dlg && typeof dlg.showModal === 'function') {
  const form = dlg.querySelector<HTMLFormElement>('[data-car-form]')!;
  const makeSel = dlg.querySelector<HTMLSelectElement>('[data-car-make]')!;
  const modelSel = dlg.querySelector<HTMLSelectElement>('[data-car-model]')!;
  const err = dlg.querySelector<HTMLElement>('[data-car-err]')!;
  const rmBtn = dlg.querySelector<HTMLButtonElement>('[data-car-remove]')!;
  let list: Make[] = [];
  let opener: HTMLElement | null = null;
  // The site's own dropdown, loaded when the picker first opens: this script is on every page. If it cannot
  // load, the plain selects stay and work the same.
  let lists: { make: PickList; model: PickList } | null = null;
  const dress = async () => {
    if (lists) return;
    try {
      const { pickList } = await import('./pick-list');
      const none = { text: "Can't find your car?", link: 'Ask us', href: routes.request };
      lists ??= {
        make: pickList(makeSel, { label: 'Car make', search: 'Search car makes', none, host: makeSel.parentElement! }),
        model: pickList(modelSel, { label: 'Model', search: 'Search models', none, host: modelSel.parentElement! }),
      };
    } catch { /* plain selects */ }
  };
  const syncLists = () => { lists?.make.sync(); lists?.model.sync(); };
  const focusOn = (w: 'make' | 'model') => (lists ? lists[w].focus() : (w === 'make' ? makeSel : modelSel).focus());

  const fillModels = (slug: string, keep = '') => {
    const m = list.find((x) => x.slug === slug);
    modelSel.replaceChildren(new Option('Choose model', ''), ...(m?.models ?? []).map(([key, , name, years]) => {
      const x = new Option(name, key);
      if (years) x.dataset.meta = years;
      return x;
    }));
    modelSel.disabled = !m;
    modelSel.value = keep && m?.models.some(([k]) => k === keep) ? keep : '';
    syncLists();
  };
  makeSel.addEventListener('change', () => { fillModels(makeSel.value); if (makeSel.value) focusOn('model'); });

  const open = async (from: HTMLElement | null) => {
    opener = from;
    const car = getCar();
    rmBtn.hidden = !car;
    err.hidden = true;
    if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('sheet-open'); }
    try {
      if (!list.length) {
        makeSel.replaceChildren(new Option('Loading cars…', ''));
        [list] = await Promise.all([loadMakes(), dress()]);
        makeSel.replaceChildren(new Option('Choose make', ''), ...list.map((m) => {
          const x = new Option(m.name, m.slug);
          if (m.logo) x.dataset.logo = m.logo;
          return x;
        }));
      }
      makeSel.value = car && list.some((m) => m.slug === car.makeSlug) ? car.makeSlug : '';
      fillModels(makeSel.value, car ? carKey(car) : '');
      focusOn('make');
    } catch {
      makeSel.replaceChildren(new Option('Choose make', ''));
      syncLists();
      err.hidden = false;
    }
  };
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('sheet-open');
    opener?.focus();
  });
  dlg.querySelector('[data-car-close]')?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = list.find((x) => x.slug === makeSel.value);
    const md = m?.models.find(([k]) => k === modelSel.value);
    if (!m || !md) { const w = m ? 'model' : 'make'; if (lists) lists[w].open(); else focusOn(w); return; }
    const prev = getCar();
    const same = prev && prev.makeSlug === m.slug && prev.modelSlug === md[1];
    const car: CarContext = { makeSlug: m.slug, makeName: m.name, modelSlug: md[1], modelName: md[2], year: same ? prev.year : null, modelKey: md[0] };
    setCar(car);
    markCarRemoved(false);
    track('car_selected', { car_make: car.makeSlug, car_model: car.modelSlug, source: 'car_dialog' });
    opener = null;
    dlg.close();
    follow(car);
  });

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const chg = t.closest<HTMLElement>('[data-car-change]');
    if (chg) { e.preventDefault(); void open(chg); return; }
    const rm = t.closest<HTMLElement>('[data-car-remove]');
    if (rm) { e.preventDefault(); opener = null; if (dlg.open) dlg.close(); remove(); }
  });
}

fillStrips();
