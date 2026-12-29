/**
 * Search type-ahead: an ARIA combobox over /api/search (debounced 250 ms, max 6).
 * The page works without this: the form submits GET /search.
 */
import { track } from './analytics';
import { routes } from '../lib/routes';

interface Item { name: string; slug: string; meta: string; thumb: string | null }

const input = document.querySelector<HTMLInputElement>('[data-search-input]');
const list = document.querySelector<HTMLUListElement>('[data-search-list]');
const status = document.querySelector<HTMLElement>('[data-search-status]');
if (input && list) {
  const form = input.form!;
  let items: Item[] = [];
  let active = -1;
  let timer = 0;
  let ctl: AbortController | null = null;
  // answers already fetched on this page (query string -> response), oldest dropped at 50
  const cache = new Map<string, { items: Item[]; more: boolean }>();

  const setOpen = (o: boolean) => { list.hidden = !o; input.setAttribute('aria-expanded', String(o)); if (!o) { active = -1; input.removeAttribute('aria-activedescendant'); } };
  const mark = (i: number) => {
    active = i;
    // role=option sits on the link (the <li> is presentational): no focusable element inside an option
    [...list.children].forEach((li, n) => { li.classList.toggle('is-active', n === i); li.firstElementChild?.setAttribute('aria-selected', String(n === i)); });
    if (i >= 0) { input.setAttribute('aria-activedescendant', list.children[i]!.firstElementChild!.id); list.children[i]!.scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };

  const render = (q: string, more: boolean) => {
    list.replaceChildren();
    active = -1; input.removeAttribute('aria-activedescendant'); // a new list: nothing highlighted yet
    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      const a = document.createElement('a');
      a.id = `sg-${i}`; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
      a.href = routes.product(it.slug); a.tabIndex = -1;
      const n = document.createElement('span'); n.className = 'sg-name'; n.textContent = it.name;
      const m = document.createElement('span'); m.className = 'sg-meta'; m.textContent = it.meta;
      a.append(n, m); li.append(a); list.append(li);
    });
    const all = document.createElement('li');
    all.setAttribute('role', 'none');
    const a = document.createElement('a'); a.href = routes.search(q); a.tabIndex = -1; a.className = 'sg-all';
    a.id = 'sg-all'; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
    a.textContent = more ? `See all results for “${q}”` : `Search for “${q}”`;
    all.append(a); list.append(all);
    setOpen(true);
    // screen readers hear that suggestions arrived (same words as the header search overlay)
    if (status) status.textContent = items.length
      ? `${items.length} suggestion${items.length === 1 ? '' : 's'}. Use the up and down arrow keys.`
      : `No suggestions for ${q}. Press Enter to search.`;
  };

  const run = async () => {
    const q = input.value.trim();
    if (q.length < 2) { setOpen(false); if (status) status.textContent = ''; return; }
    ctl?.abort(); ctl = new AbortController();
    const sp = new URLSearchParams({ q });
    const model = new FormData(form).get('model');
    if (typeof model === 'string' && model) sp.set('model', model);
    try {
      const key = sp.toString();
      let j = cache.get(key);
      if (!j) {
        const r = await fetch('/api/search?' + key, { signal: ctl.signal });
        if (!r.ok) return;
        const d = (await r.json()) as { items: Item[]; more: boolean; error?: boolean };
        if (d.error) return;
        j = d;
        cache.set(key, j);
        if (cache.size > 50) cache.delete(cache.keys().next().value!);
      }
      if (input.value.trim() !== q) return; // typed on meanwhile: keep the list that matches the box
      items = j.items;
      render(q, j.more || j.items.length > 0);
    } catch { /* aborted or offline: the plain form still works */ }
  };

  input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(run, 250); });
  input.addEventListener('keydown', (e) => {
    const n = list.children.length;
    if (e.key === 'ArrowDown' && list.hidden && n && input.value.trim().length >= 2) { e.preventDefault(); setOpen(true); mark(0); }
    else if (e.key === 'ArrowDown' && !list.hidden && n) { e.preventDefault(); mark((active + 1) % n); }
    else if (e.key === 'ArrowUp' && !list.hidden && n) { e.preventDefault(); mark(active <= 0 ? n - 1 : active - 1); }
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); setOpen(false); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); (list.children[active]!.querySelector('a') as HTMLAnchorElement).click(); }
  });
  // Enter on a highlighted row clicks its link, so this counts keyboard picks too
  list.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[role="option"]:not(.sg-all)');
    if (a) track('search_suggestion_selected', { product_slug: a.pathname.split('/').filter(Boolean).pop(), position: Number(a.id.split('-')[1]) + 1, surface: 'search_page' });
  });
  document.addEventListener('click', (e) => { if (!form.contains(e.target as Node)) setOpen(false); });
  input.addEventListener('focus', () => { if (items.length && input.value.trim().length >= 2) setOpen(true); });
}
