/**
 * Header search overlay type-ahead: an ARIA combobox over /api/search (same endpoint and the same
 * 250 ms debounce / 2-letter minimum / 6 results as the /search page, src/scripts/search.ts).
 * Suggestions show the part name and the makes it fits only: never part numbers or shop codes.
 * No results: "No parts found" with links to the car or category the words name, and "Ask us". While an
 * answer is slow it says "Searching…", and it says so when the search cannot be reached. The plain form still works without any of this
 * (Enter with no suggestion highlighted submits GET /search).
 * Keyboard: Arrow Down / Up move through the suggestions, Enter opens the highlighted one.
 * Escape is handled by the dialog owner (Header.astro): one press closes the overlay.
 */
import { track } from './analytics';
import { routes } from '../lib/routes';

interface Item { name: string; slug: string; meta: string }
interface Help { label: string; href: string }
interface Answer { items: Item[]; more: boolean; help?: Help[] }

export function initSearchOverlay(dlg: HTMLDialogElement) {
  const input = dlg.querySelector<HTMLInputElement>('[data-sd-input]')!;
  const list = dlg.querySelector<HTMLUListElement>('[data-sd-list]')!;
  const none = dlg.querySelector<HTMLElement>('[data-sd-none]')!;
  const helpList = dlg.querySelector<HTMLUListElement>('[data-sd-help]')!;
  const wait = dlg.querySelector<HTMLElement>('[data-sd-wait]')!;
  const noneQ = dlg.querySelector<HTMLElement>('[data-sd-q]')!;
  const status = dlg.querySelector<HTMLElement>('[data-sd-status]')!;
  const hint = dlg.querySelector<HTMLElement>('[data-sd-hint]');
  let active = -1;
  let timer = 0;
  let ctl: AbortController | null = null;
  // answers already fetched on this page (query string -> response), oldest dropped at 50
  const cache = new Map<string, Answer>();
  // one search_no_results per dead end, not one per keystroke
  let deadEnd = false;

  const setOpen = (o: boolean) => {
    list.hidden = !o;
    input.setAttribute('aria-expanded', String(o));
    if (!o) { active = -1; input.removeAttribute('aria-activedescendant'); }
    if (hint) hint.hidden = o || !none.hidden;
  };
  const say = (t: string) => { wait.textContent = t; wait.hidden = !t; };
  const showNone = (q: string | null, help: Help[] = []) => {
    none.hidden = q === null;
    helpList.replaceChildren(...help.map((h) => {
      const li = document.createElement('li');
      const a = document.createElement('a'); a.href = h.href; a.textContent = h.label;
      li.append(a);
      return li;
    }));
    helpList.hidden = !help.length;
    if (q !== null) noneQ.textContent = `“${q}”`;
    if (hint) hint.hidden = q !== null || !list.hidden;
  };
  const mark = (i: number) => {
    active = i;
    // the option is the link itself (role=option on the <a>, the <li> is presentational), so no
    // focusable element sits inside an option (axe nested-interactive); the row style follows .is-active
    [...list.children].forEach((li, n) => { li.classList.toggle('is-active', n === i); li.firstElementChild?.setAttribute('aria-selected', String(n === i)); });
    if (i >= 0) {
      input.setAttribute('aria-activedescendant', list.children[i]!.firstElementChild!.id);
      list.children[i]!.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  const render = (q: string, { items, more, help }: Answer) => {
    list.replaceChildren();
    active = -1; input.removeAttribute('aria-activedescendant'); // a new list: nothing highlighted yet
    say('');
    if (!items.length) {
      setOpen(false);
      showNone(q, help);
      status.textContent = `No parts found for ${q}.`;
      if (!deadEnd) track('search_no_results', { query_length: q.length, surface: 'header_search' });
      deadEnd = true;
      return;
    }
    deadEnd = false;
    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      const a = document.createElement('a');
      a.id = `sd-${i}`; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
      a.href = routes.product(it.slug); a.tabIndex = -1;
      const n = document.createElement('span'); n.className = 'sg-name'; n.textContent = it.name;
      a.append(n);
      if (it.meta) { const m = document.createElement('span'); m.className = 'sg-meta'; m.textContent = it.meta; a.append(m); }
      li.append(a); list.append(li);
    });
    const all = document.createElement('li');
    all.setAttribute('role', 'none');
    const a = document.createElement('a'); a.href = routes.search(q); a.tabIndex = -1; a.className = 'sg-all';
    a.id = 'sd-all'; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
    a.textContent = more ? `See all results for “${q}”` : `Search for “${q}”`;
    all.append(a); list.append(all);
    showNone(null);
    setOpen(true);
    status.textContent = `${items.length} suggestion${items.length === 1 ? '' : 's'}. Use the up and down arrow keys.`;
  };

  const run = async () => {
    const q = input.value.trim();
    if (q.length < 2) { ctl?.abort(); setOpen(false); showNone(null); say(''); status.textContent = ''; return; }
    ctl?.abort();
    const mine = ctl = new AbortController();
    // a quick answer never flashes "Searching…"
    const slow = window.setTimeout(() => { if (!mine.signal.aborted) { setOpen(false); showNone(null); say('Searching…'); } }, 400);
    const failed = () => { setOpen(false); showNone(null); say('Search is not loading. Check your connection and try again.'); status.textContent = wait.textContent; };
    try {
      const key = new URLSearchParams({ q }).toString();
      let j = cache.get(key);
      if (!j) {
        const r = await fetch('/api/search?' + key, { signal: mine.signal });
        if (!r.ok) { failed(); return; } // server trouble is not "no parts"
        const d = (await r.json()) as Answer & { error?: boolean };
        if (d.error) { failed(); return; }
        j = d;
        cache.set(key, j);
        if (cache.size > 50) cache.delete(cache.keys().next().value!);
      }
      if (input.value.trim() !== q) return;
      render(q, j);
    } catch {
      if (!mine.signal.aborted) failed();
    } finally { clearTimeout(slow); }
  };

  input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(run, 250); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const n = list.children.length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      if (list.hidden) setOpen(true);
      mark(list.hidden || active < 0 ? 0 : (active + 1) % n);
    } else if (e.key === 'ArrowUp' && n && !list.hidden) {
      e.preventDefault();
      mark(active <= 0 ? n - 1 : active - 1);
    } else if (e.key === 'Enter' && active >= 0 && !list.hidden) {
      e.preventDefault();
      (list.children[active]!.querySelector('a') as HTMLAnchorElement).click();
    }
  });
  input.addEventListener('focus', () => { if (list.children.length && input.value.trim().length >= 2) setOpen(true); });
  // a tap on a suggestion must not first blur and rebuild anything: let the link navigate
  list.addEventListener('pointerdown', (e) => e.preventDefault());
  // Enter on a highlighted row clicks its link, so this counts keyboard picks too
  list.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[role="option"]:not(.sg-all)');
    if (a) track('search_suggestion_selected', { product_slug: a.pathname.split('/').filter(Boolean).pop(), position: Number(a.id.split('-')[1]) + 1, surface: 'header_search' });
  });

  return {
    /** Back to the empty state (called when the overlay closes). */
    reset() {
      clearTimeout(timer); ctl?.abort();
      input.value = '';
      deadEnd = false;
      list.replaceChildren();
      setOpen(false); showNone(null); say('');
      status.textContent = '';
    },
  };
}
