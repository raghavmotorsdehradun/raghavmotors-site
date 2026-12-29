/**
 * Home "Find parts for your car" (components/home/FindByCar.astro). Three ways in, one state (the make):
 *  - Make / Model dropdowns (scripts/pick-list.ts over the plain selects). Picking a make fills the models
 *    (from /api/cars, scripts/cars-list.ts) and opens the Model list. Show parts goes to
 *    /cars/<make>/<model>, or /cars/<make> when no model is picked.
 *  - A brand tile (garv, 27 Dec 2026): the brands leave and that brand's cars take the row, best known first.
 *    No list opens. A car tile goes straight to its parts.
 *  - A remembered car pre-fills both dropdowns (owner, 3 Dec 2026: no separate "Parts for my car" link).
 * Choosing a car either way remembers it as "My car" (same shape as scripts/my-car.ts).
 * The row of cars is one history step: Back returns to the brands, and coming back from a car's page shows
 * its brand's cars again. If the car list cannot load, the tiles are plain links to the maker's page and the
 * form is its plain GET (/cars/go). The hero's "Find parts for your car" (href="#find-car") scrolls here.
 */
import { track as trackEvent } from './analytics';
import { getCar, markCarRemoved, setCar } from './car-context';
import { loadMakes, type Make } from './cars-list';
import { pickList } from './pick-list';
import { routes } from '../lib/routes';

const root = document.querySelector<HTMLElement>('[data-find-car]');
if (root) {
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const form = q<HTMLFormElement>('[data-fbc-form]');
  const makeSel = q<HTMLSelectElement>('[data-fbc-make]');
  const modelSel = q<HTMLSelectElement>('[data-fbc-model]');
  const view = q('.rail-view');
  const cars = q('[data-fbc-cars]');
  const back = q<HTMLButtonElement>('[data-fbc-back]');
  const track = q<HTMLUListElement>('[data-fbc-list]');
  const live = q('[data-fbc-live]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';
  let list: Make[] = [];

  const none = { text: "Can't find your car?", link: 'Ask us', href: routes.request };
  const makeList = pickList(makeSel, { label: 'Make', search: 'Search car makes', none });
  const modelList = pickList(modelSel, { label: 'Model', search: 'Search models', none });

  const fillModels = (slug: string, keep = '') => {
    const m = list.find((x) => x.slug === slug);
    modelSel.replaceChildren(new Option('Model', ''), ...(m?.models ?? []).map(([key, , name, years]) => {
      const x = new Option(name, key);
      if (years) x.dataset.meta = years;
      return x;
    }));
    modelSel.disabled = !m;
    modelSel.value = keep && m?.models.some(([k]) => k === keep) ? keep : '';
    modelList.sync();
  };
  const ready = async () => {
    if (!list.length) list = await loadMakes();
  };
  const setMake = (slug: string, keep = '') => { makeSel.value = slug; makeList.sync(); fillModels(slug, keep); };
  const remember = (m: Make, md: Make['models'][number]) => {
    const prev = getCar();
    const same = prev && prev.makeSlug === m.slug && prev.modelSlug === md[1];
    setCar({ makeSlug: m.slug, makeName: m.name, modelSlug: md[1], modelName: md[2], year: same ? prev.year : null, modelKey: md[0] });
    markCarRemoved(false);
    trackEvent('car_selected', { car_make: m.slug, car_model: md[1], source: 'home_find_by_car' });
  };

  /* ---------- the row: brands, or one brand's cars ---------- */
  const tiles = [...root.querySelectorAll<HTMLAnchorElement>('[data-fbc-pick]')];
  const brandItems = [...root.querySelectorAll<HTMLElement>('.rail-track > li')].filter((li) => !cars.contains(li));
  const allLinks = [...root.querySelectorAll<HTMLAnchorElement>('.rail-all, .rail-all-m')].map((a) => ({ a, href: a.href, text: a.firstChild! as Text, was: a.firstChild!.textContent! }));
  let shown: string | null = null; // the make whose cars are in the row
  let moving: Animation[] = [];
  const stop = () => { moving.forEach((x) => x.cancel()); moving = []; };
  const run = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => { const x = el.animate(frames, opts); moving.push(x); return x; };

  const fillCars = (m: Make, tile: HTMLAnchorElement | undefined) => {
    const order = m.top?.length === m.models.length ? m.top : m.models.map((_, i) => i);
    track.replaceChildren(...order.map((i) => {
      const md = m.models[i]!;
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'car glass-card glass-press';
      a.href = routes.model(m.slug, md[1]);
      const n = document.createElement('b'); n.textContent = md[2];
      a.append(n);
      if (md[3]) { const y = document.createElement('span'); y.textContent = md[3]; a.append(y); }
      a.addEventListener('click', () => remember(m, md));
      li.append(a);
      return li;
    }));
    track.classList.toggle('few', order.length <= 3); // one line of taller boxes
    // the brand's own tile becomes the way back; a make without a logo shows its name only
    const src = tile?.querySelector('img');
    const stage = back.querySelector<HTMLElement>('.mk-stage')!;
    const img = q<HTMLImageElement>('[data-fbc-logo]');
    stage.style.display = src ? '' : 'none';
    if (src) { stage.style.cssText = src.parentElement!.style.cssText; img.src = src.currentSrc || src.src; }
    q('[data-fbc-name]').textContent = m.name;
    back.setAttribute('aria-label', `${m.name}. Back to all brands`);
    track.setAttribute('aria-label', `${m.name} cars`);
  };

  const near = (tile: Element | undefined, li: Element) => {
    const w = li.getBoundingClientRect().width || 1;
    const from = (tile ?? view).getBoundingClientRect().left;
    return Math.min(7, Math.abs(Math.round((li.getBoundingClientRect().left - from) / w)));
  };

  const showCars = (slug: string, animate = true) => {
    const m = list.find((x) => x.slug === slug);
    if (!m || shown === slug) return;
    const swap = shown !== null; // another make from the dropdown while cars are showing
    const tile = tiles.find((t) => t.dataset.fbcPick === slug);
    stop();
    shown = slug;
    fillCars(m, tile);
    cars.hidden = false;
    track.scrollLeft = 0;
    track.dispatchEvent(new Event('scroll')); // the arrows (scripts/rail.ts) follow the new length
    allLinks.forEach((l) => { l.a.href = routes.make(slug); l.text.textContent = `All ${m.name} cars `; });
    live.textContent = `${m.name} cars. Choose yours.`;
    if (!animate || calm.matches) { view.classList.add('is-cars'); return; }
    if (swap) view.classList.add('is-cars');
    else {
      const t = tile?.getBoundingClientRect();
      const b = back.getBoundingClientRect();
      const vis = t && t.right > 0 && t.left < innerWidth;
      brandItems.forEach((li) => {
        if (vis && li.contains(tile!)) { run(li, [{ opacity: 0 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }); return; }
        run(li, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px) scale(0.94)' }], { duration: 170, delay: near(tile, li) * 14, easing: 'ease-in', fill: 'forwards' });
      });
      setTimeout(() => { if (shown) view.classList.add('is-cars'); }, 270);
      if (vis) run(back, [{ transform: `translateX(${t.left + t.width / 2 - b.left - b.width / 2}px)` }, { transform: 'none' }], { duration: 520, easing: EXPO, fill: 'backwards' });
      else run(back, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: 'backwards' });
      run(back.querySelector('.back-t')!, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 220, fill: 'backwards' });
    }
    [...track.children].slice(0, 24).forEach((li, i) => {
      run(li, [{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: (swap ? 0 : 150) + Math.floor(i / 2) * 45 + (i % 2) * 20, easing: EXPO, fill: 'backwards' });
    });
  };

  const showBrands = () => {
    if (!shown) return;
    const tile = tiles.find((t) => t.dataset.fbcPick === shown);
    const b = back.getBoundingClientRect();
    stop();
    shown = null;
    cars.hidden = true;
    view.classList.remove('is-cars');
    allLinks.forEach((l) => { l.a.href = l.href; l.text.textContent = l.was; });
    live.textContent = '';
    if (calm.matches) return;
    brandItems.forEach((li) => {
      if (tile && li.contains(tile)) {
        const t = tile.getBoundingClientRect();
        run(li, [{ transform: `translateX(${b.left + b.width / 2 - t.left - t.width / 2}px)`, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration: 480, easing: EXPO });
      } else run(li, [{ opacity: 0, transform: 'translateY(6px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 60 + near(tile, li) * 35, easing: EXPO, fill: 'backwards' });
    });
  };

  const inHistory = () => (history.state as { fbc?: string } | null)?.fbc ?? null;
  const toCars = (slug: string, animate = true) => {
    if (inHistory()) history.replaceState({ ...history.state, fbc: slug }, '');
    else history.pushState({ layer: 1, fbc: slug }, '');
    showCars(slug, animate);
  };
  const toBrands = () => { if (inHistory()) history.back(); else showBrands(); };
  addEventListener('popstate', () => {
    const slug = inHistory();
    if (!slug) showBrands();
    else ready().then(() => { setMake(slug, modelSel.value); showCars(slug); }).catch(() => { /* the brands stay */ });
  });

  back.addEventListener('click', () => {
    const tile = tiles.find((t) => t.dataset.fbcPick === shown);
    const keys = back.matches(':focus-visible');
    toBrands();
    if (keys && tile) setTimeout(() => tile.focus({ preventScroll: true }), 60);
  });

  // Modified clicks (new tab) and a car list that will not load keep the plain link to the maker's page.
  tiles.forEach((t) => t.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const slug = t.dataset.fbcPick!;
    const keys = t.matches(':focus-visible');
    ready().then(() => {
      if (!list.some((m) => m.slug === slug)) { location.assign(t.href); return; }
      setMake(slug);
      toCars(slug);
      if (keys) track.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    }).catch(() => location.assign(t.href));
  }));

  /* ---------- the dropdowns ---------- */
  makeSel.addEventListener('change', async () => {
    const slug = makeSel.value;
    try { await ready(); } catch { return; }
    fillModels(slug);
    // straight on to the Model list (owner, 3 Dec 2026); it covers the row, which changes under it unseen
    if (shown !== slug) toCars(slug, false);
    modelList.open();
  });

  // load the car list early (cached per site version), so a tap answers at once
  const warm = () => { ready().catch(() => { /* picking still works */ }); };
  if ('requestIdleCallback' in window) (window as Window & { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(warm);
  else setTimeout(warm, 1500);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!makeSel.value) { makeList.open(); return; }
    try { await ready(); } catch { form.submit(); return; } // list not available: the plain GET (/cars/go)
    const m = list.find((x) => x.slug === makeSel.value);
    if (!m) { makeList.open(); return; }
    const md = m.models.find(([k]) => k === modelSel.value);
    if (!md) {
      trackEvent('car_selected', { car_make: m.slug, source: 'home_find_by_car' });
      location.assign(routes.make(m.slug));
      return;
    }
    remember(m, md);
    location.assign(routes.model(m.slug, md[1]));
  });

  // back from a car's page: that brand's cars again. Else a remembered car fills both dropdowns in
  // (Show parts then goes straight to it); the row stays on the brands.
  const again = inHistory();
  const car = getCar();
  const has = (slug: string) => [...makeSel.options].some((x) => x.value === slug);
  const keep = car?.modelSlug && has(car.makeSlug) ? car : null;
  if (again && has(again)) {
    ready().then(() => { setMake(again, keep?.makeSlug === again ? keep.modelKey ?? keep.modelSlug ?? '' : ''); showCars(again, false); }).catch(() => { /* the brands stay */ });
  } else if (keep) {
    makeSel.value = keep.makeSlug;
    makeList.sync();
    ready().then(() => fillModels(keep.makeSlug, keep.modelKey ?? keep.modelSlug ?? '')).catch(() => { /* picking still works */ });
  }

  // hero "Find parts for your car": scroll here (CSS handles the header offset) and focus the make field
  document.querySelectorAll<HTMLAnchorElement>('a[href="#find-car"]').forEach((a) => {
    a.addEventListener('click', () => { setTimeout(() => makeList.focus(), calm.matches ? 0 : 450); });
  });
}
