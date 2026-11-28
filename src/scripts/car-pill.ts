/**
 * "Your car" for the catalogue. Pages are edge-cached, so the server only knows ?model=.
 * Here we: remember the car from the URL / the cars pages, add the year to the pill, clear it on the
 * close icon, offer a one-tap "show parts that fit" when a car is remembered but the page is unfiltered,
 * and add ?model= to catalogue links so the car sticks as the visitor browses.
 */
import { carLabel, getCar, setCar, type CarContext } from './car-context';

type Stored = CarContext & { modelKey?: string };
const keyOf = (c: Stored) => c.modelKey ?? c.modelSlug ?? '';

// 1. Set the car from the page (cars/<make>/<model> or a filtered list).
const setter = document.querySelector<HTMLElement>('[data-set-car]');
const pill = document.querySelector<HTMLAnchorElement>('[data-car-pill]');
const fromEl = setter ?? (pill?.dataset.car ? pill : null);
if (fromEl?.dataset.car || fromEl?.dataset.setCar) {
  try {
    const d = JSON.parse(fromEl.dataset.car || fromEl.dataset.setCar || '{}');
    if (d.modelSlug) {
      const cur = getCar() as Stored | null;
      const year = cur && cur.modelSlug === d.modelSlug && cur.makeSlug === d.makeSlug ? cur.year : null;
      setCar({ makeSlug: d.makeSlug, makeName: d.makeName, modelSlug: d.modelSlug, modelName: d.modelName, year, modelKey: d.modelKey } as Stored);
    }
  } catch { /* ignore */ }
}
const car = getCar() as Stored | null;

// 2. Pill label and behaviour.
if (pill) {
  if (pill.hasAttribute('data-clear-car')) {
    const b = pill.querySelector('[data-car-label]');
    if (b && car?.year) b.textContent = carLabel(car, true);
    pill.addEventListener('click', () => setCar(null));
  } else if (car) {
    const txt = pill.querySelector('[data-car-empty]');
    const u = new URL(location.href);
    u.searchParams.set('model', keyOf(car));
    u.searchParams.delete('page');
    if (txt) txt.innerHTML = '';
    const label = carLabel(car, true);
    txt?.append('Your car: ');
    const b = document.createElement('b'); b.textContent = label; txt?.append(b);
    pill.href = u.pathname + u.search;
    pill.removeAttribute('data-filter-open');
    pill.setAttribute('aria-label', `Your car: ${label}. Show only parts that fit`);
  }
}

// 3. Carry the car through catalogue links.
if (car) {
  const key = keyOf(car);
  document.querySelectorAll<HTMLAnchorElement>('a[href^="/category/"], a[href="/search"], a[href^="/search?"]').forEach((a) => {
    if (a.hasAttribute('data-clear-car') || a.hasAttribute('data-keep')) return;
    const u = new URL(a.getAttribute('href')!, location.origin);
    if (!u.searchParams.has('model')) {
      u.searchParams.set('model', key);
      a.setAttribute('href', u.pathname + u.search);
    }
  });
}
