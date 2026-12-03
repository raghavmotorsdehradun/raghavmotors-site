/**
 * "My car" for the catalogue. Pages are edge-cached, so the server only knows ?model=.
 * Here we: remember the car from the URL / the cars pages / a search that names a car, add the year
 * to the pill, offer a one-tap "show parts for my car" when a car is remembered but the page is
 * unfiltered, and add ?model= to catalogue links so the car sticks as the visitor browses.
 * Change and Remove are handled by my-car.ts.
 */
import { carKey, carLabel, carRemovedThisVisit, getCar, markCarRemoved, setCar } from './car-context';

// 1. Set the car from the page (cars/<make>/<model>, a filtered list, or a search like "swift brake pads").
const setter = document.querySelector<HTMLElement>('[data-set-car]');
const pill = document.querySelector<HTMLAnchorElement>('[data-car-pill]');
const fromEl = setter ?? (pill?.dataset.car ? pill : null);
const raw = fromEl?.dataset.setCar || fromEl?.dataset.car;
// A search only suggests the car: it does not bring back a car the visitor removed this visit.
const soft = !!fromEl?.hasAttribute('data-soft');
if (raw && !(soft && carRemovedThisVisit())) {
  try {
    const d = JSON.parse(raw);
    if (d.modelSlug) {
      const cur = getCar();
      const same = !!cur && cur.modelSlug === d.modelSlug && cur.makeSlug === d.makeSlug;
      if (!same) setCar({ makeSlug: d.makeSlug, makeName: d.makeName, modelSlug: d.modelSlug, modelName: d.modelName, year: null, modelKey: d.modelKey });
      if (!soft) markCarRemoved(false);
    }
  } catch { /* ignore */ }
}
const car = getCar();

// 2. Pill label and behaviour.
if (pill && car && (pill.dataset.car || carKey(car))) {
  if (pill.dataset.car) {
    // filtered by the car: add the year to the label
    const b = pill.querySelector('[data-car-label]');
    if (b && car.year) b.textContent = carLabel(car, true);
  } else {
    // a car is remembered but this list is not filtered: one tap shows the parts that fit it
    const txt = pill.querySelector('[data-car-empty]');
    const u = new URL(location.href);
    u.searchParams.set('model', carKey(car));
    u.searchParams.delete('page');
    const label = car.modelName ?? carLabel(car, true); // the model only (no year): it always fits next to "Only for my"
    if (txt) {
      // the words sit in their own span so they, not the car's name, give way on narrow phones
      const w = document.createElement('span'); w.className = 'w'; w.textContent = 'Only for my';
      const b = document.createElement('b'); b.textContent = label;
      txt.replaceChildren(w, b);
    }
    pill.href = u.pathname + u.search;
    pill.removeAttribute('data-car-change');
    pill.setAttribute('aria-label', `Only for my ${label}: show only parts that fit my car`);
  }
}

// 3. Carry the car through catalogue links (a make-only car has no ?model= value: nothing to carry).
const key = car ? carKey(car) : '';
if (car && key) {
  document.querySelectorAll<HTMLAnchorElement>('a[href^="/category/"], a[href="/search"], a[href^="/search?"]').forEach((a) => {
    if (a.hasAttribute('data-car-remove') || a.hasAttribute('data-keep')) return;
    const u = new URL(a.getAttribute('href')!, location.origin);
    if (!u.searchParams.has('model')) {
      u.searchParams.set('model', key);
      a.setAttribute('href', u.pathname + u.search);
    }
  });
}
