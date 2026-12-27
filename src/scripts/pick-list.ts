/**
 * The site's own dropdown over a plain <select> (styles/pick-list.css). The select stays in the page as the
 * value: scripts read and set it as usual, forms submit it, and choosing here fires its `change`. Call
 * `sync()` after changing its options, value or disabled state from a script. Without JS the select itself shows.
 *
 * Options may carry `data-logo` (a picture URL) and `data-meta` (small text on the right). An empty value is
 * the placeholder. Lists over 8 get a search box, which takes focus only with a mouse: on phones that would
 * open the keyboard over the list. An <optgroup> becomes a heading (it may carry `data-logo` too), its name
 * counts in the search ("hyundai i20") and is shown in the field before the option's.
 *
 * The panel is placed on `host`: the form by default (under the whole of it), or a positioned box inside a
 * longer form (class `pl-host`), where it opens right under the field. The search with no match offers a link,
 * or an option of the list (`value`, e.g. "Other", which lets people type their car).
 */
export interface PickList { sync(): void; open(): void; focus(): void }
export interface PickOptions {
  label: string;
  search: string;
  none: { text: string; link: string } & ({ href: string } | { value: string });
  host?: HTMLElement;
}

const SVG = (d: string, size: number, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const CHEV = SVG('<path d="M6 9l6 6 6-6"/>', 16, 'pl-chev');
const FIND = SVG('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>', 18);
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
let count = 0;

function logo(src: string | undefined): HTMLElement | null {
  if (!src) return null;
  const s = document.createElement('span');
  s.className = 'pl-logo';
  const i = new Image();
  i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = src;
  s.append(i);
  return s;
}

export function pickList(select: HTMLSelectElement, o: PickOptions): PickList {
  const id = `pl-${++count}`;
  const host = o.host ?? select.closest<HTMLElement>('form') ?? select.parentElement!;
  const dialog = select.closest('dialog');
  // a hidden field cannot show the browser's "fill this in": the form's own script opens the list instead
  select.required = false;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'input pl-btn';
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', `${id}-list`);
  select.after(btn);
  select.classList.add('pl-src');
  const tag = select.id ? document.querySelector<HTMLLabelElement>(`label[for="${select.id}"]`) : null;
  if (tag) { btn.id = `${select.id}-pick`; tag.htmlFor = btn.id; }

  const panel = document.createElement('div');
  panel.className = 'pl-panel glass-sheet';
  panel.hidden = true;
  const find = document.createElement('div');
  find.className = 'pl-find';
  find.innerHTML = FIND;
  const input = document.createElement('input');
  Object.assign(input, { type: 'text', placeholder: o.search, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  for (const [k, v] of [['role', 'combobox'], ['aria-label', o.search], ['aria-expanded', 'true'], ['aria-controls', `${id}-list`], ['aria-autocomplete', 'list'], ['autocapitalize', 'off'], ['autocorrect', 'off']]) input.setAttribute(k!, v!);
  find.append(input);
  const list = document.createElement('ul');
  list.className = 'pl-list'; list.id = `${id}-list`; list.tabIndex = -1;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', o.label);
  const none = document.createElement('p');
  none.className = 'pl-none'; none.hidden = true;
  const way = document.createElement('href' in o.none ? 'a' : 'button');
  way.textContent = o.none.link;
  if (way instanceof HTMLAnchorElement) way.href = (o.none as { href: string }).href;
  else { way.type = 'button'; way.addEventListener('click', () => pick((o.none as { value: string }).value)); }
  none.append(`${o.none.text} `, way);
  panel.append(find, list, none);
  host.append(panel);

  let rows: HTMLLIElement[] = [];
  const groupOf = (x: HTMLOptionElement | undefined) => (x?.parentElement instanceof HTMLOptGroupElement ? x.parentElement : null);
  const words = (r: HTMLLIElement) => plain(r.dataset.g ?? '') + plain(r.querySelector('.pl-n')!.textContent!);
  let on = -1; // the highlighted row, as an index into rows
  const shown = () => rows.filter((r) => !r.hidden);

  const light = (r: HTMLLIElement | undefined, scroll = true) => {
    rows[on]?.classList.remove('is-on');
    on = r ? rows.indexOf(r) : -1;
    for (const el of [input, list]) r ? el.setAttribute('aria-activedescendant', r.id) : el.removeAttribute('aria-activedescendant');
    if (!r) return;
    r.classList.add('is-on');
    // inside the list only: scrollIntoView would also move the page
    if (scroll) {
      const top = r.offsetTop - list.offsetTop;
      const head = list.querySelector<HTMLElement>('.pl-group')?.offsetHeight ?? 0; // headings stick to the top of the list
      if (top < list.scrollTop + 8 + head) list.scrollTop = top - 8 - head;
      else if (top + r.offsetHeight > list.scrollTop + list.clientHeight - 8) list.scrollTop = top + r.offsetHeight - list.clientHeight + 8;
    }
  };

  const build = () => {
    rows = [...select.options].filter((x) => x.value).map((x, i) => {
      const li = document.createElement('li');
      li.className = 'pl-opt'; li.id = `${id}-${i}`; li.dataset.v = x.value;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(x.value === select.value));
      const g = groupOf(x);
      if (g) { li.dataset.g = g.label; li.setAttribute('aria-label', `${g.label} ${x.text}`); }
      const l = logo(x.dataset.logo);
      const n = document.createElement('span');
      n.className = 'pl-n'; n.textContent = x.text;
      if (l) li.append(l);
      li.append(n);
      if (x.dataset.meta) { const m = document.createElement('span'); m.className = 'pl-m'; m.textContent = x.dataset.meta; li.append(m); }
      return li;
    });
    const items: HTMLLIElement[] = [];
    rows.forEach((r, i) => {
      if (r.dataset.g && r.dataset.g !== rows[i - 1]?.dataset.g) {
        const h = document.createElement('li');
        h.className = 'pl-group'; h.dataset.g = r.dataset.g;
        h.setAttribute('role', 'presentation');
        const l = logo(groupOf([...select.options].find((x) => x.value === r.dataset.v))?.dataset.logo);
        if (l) h.append(l);
        h.append(r.dataset.g);
        items.push(h);
      }
      items.push(r);
    });
    list.replaceChildren(...items);
    find.hidden = rows.length <= 8;
    find.style.display = find.hidden ? 'none' : '';
  };

  const filter = () => {
    const q = plain(input.value);
    // names that start with the words first in view: the list keeps its order, only the highlight moves
    const show = (el: HTMLElement, on_: boolean) => { el.hidden = !on_; el.style.display = on_ ? '' : 'none'; };
    rows.forEach((r) => show(r, !q || words(r).includes(q)));
    const v = shown();
    list.querySelectorAll<HTMLElement>('.pl-group').forEach((h) => show(h, v.some((r) => r.dataset.g === h.dataset.g)));
    none.hidden = v.length > 0;
    list.scrollTop = 0;
    light(q ? v.find((r) => plain(r.querySelector('.pl-n')!.textContent!).startsWith(q)) ?? v[0] : undefined);
  };

  const isOpen = () => !panel.hidden;
  const close = (focus: boolean) => {
    if (!isOpen()) return;
    panel.hidden = true;
    panel.classList.remove('is-in');
    btn.setAttribute('aria-expanded', 'false');
    host.classList.remove('pl-open');
    document.removeEventListener('pointerdown', outside, true);
    if (focus) btn.focus({ preventScroll: true });
  };
  function outside(e: Event) {
    const t = e.target as Node;
    if (!panel.contains(t) && !btn.contains(t)) close(false);
  }
  const open = () => {
    if (isOpen() || btn.disabled) return;
    input.value = '';
    build();
    if (!rows.length) return;
    none.hidden = true;
    panel.style.setProperty('--pl-x', `${btn.offsetLeft}px`);
    if (o.host) {
      const w = Math.max(320, btn.offsetWidth);
      panel.style.setProperty('--pl-w', `${w}px`);
      panel.style.setProperty('--pl-x', `${Math.max(0, Math.min(btn.offsetLeft, host.clientWidth - w))}px`);
      panel.style.setProperty('--pl-y', `${btn.offsetTop + btn.offsetHeight + 8}px`);
    }
    panel.hidden = false;
    panel.classList.add('is-in');
    btn.setAttribute('aria-expanded', 'true');
    host.classList.add('pl-open');
    document.addEventListener('pointerdown', outside, true);
    list.scrollTop = 0;
    light(rows.find((r) => r.dataset.v === select.value));
    (!find.hidden && matchMedia('(hover: hover) and (pointer: fine)').matches ? input : list).focus({ preventScroll: true });
    // keep the whole panel in view, clear of the header and the phone's contact bar
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (dialog) { panel.scrollIntoView({ block: 'nearest' }); return; } // the page behind does not move
    const css = getComputedStyle(document.documentElement);
    const room = (n: string) => { const p = document.createElement('i'); p.style.cssText = `position:absolute;visibility:hidden;height:${css.getPropertyValue(n) || '0px'}`; document.body.append(p); const h = p.offsetHeight; p.remove(); return h; };
    const over = panel.getBoundingClientRect().bottom + 12 - (innerHeight - room('--bar-h'));
    const free = btn.getBoundingClientRect().top - room('--header-h') - 12;
    if (over > 0 && free > 0) scrollBy({ top: Math.min(over, free), behavior: calm ? 'auto' : 'smooth' });
  };

  const pick = (v: string) => {
    select.value = v;
    close(true); // first: it gives the focus back to the field
    sync();
    // as a plain select does
    for (const t of ['input', 'change']) select.dispatchEvent(new Event(t, { bubbles: true }));
  };
  const choose = (r: HTMLLIElement | undefined) => { if (r) pick(r.dataset.v!); };

  const sync = () => {
    const x = select.selectedOptions[0] ?? select.options[0];
    const val = document.createElement('span');
    const g = select.value ? groupOf(x) : null;
    const text = `${g ? `${g.label} ` : ''}${x?.text ?? ''}`;
    val.className = 'pl-val'; val.textContent = text;
    const l = select.value ? logo(x?.dataset.logo ?? g?.dataset.logo) : null;
    btn.replaceChildren(...(l ? [l] : []), val);
    btn.insertAdjacentHTML('beforeend', CHEV);
    btn.setAttribute('aria-label', select.value ? `${o.label}: ${text}` : o.label);
    btn.disabled = select.disabled;
    btn.hidden = select.hidden;
    if (isOpen()) close(false);
  };

  btn.addEventListener('click', () => (isOpen() ? close(true) : open()));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  input.addEventListener('input', (e) => { e.stopPropagation(); filter(); }); // not a field of the form
  list.addEventListener('click', (e) => choose((e.target as Element).closest<HTMLLIElement>('.pl-opt') ?? undefined));
  list.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = (e.target as Element).closest<HTMLLIElement>('.pl-opt'); if (r && rows.indexOf(r) !== on) light(r, false); });
  panel.addEventListener('keydown', (e) => {
    const v = shown();
    const i = v.indexOf(rows[on]!);
    if (e.key === 'ArrowDown') light(v[Math.min(v.length - 1, i + 1)]);
    else if (e.key === 'ArrowUp') light(v[Math.max(0, i - 1)]);
    else if (e.key === 'Home' && e.target === list) light(v[0]);
    else if (e.key === 'End' && e.target === list) light(v[v.length - 1]);
    else if (e.key === 'Enter' && e.target !== way) choose(rows[on]);
    else if (e.key === 'Escape') close(true);
    else if (e.target === list && find.hidden && e.key.length === 1 && !e.metaKey && !e.ctrlKey) light(v.find((r) => plain(r.textContent!).startsWith(e.key.toLowerCase())));
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // Tab out of the panel closes it
  panel.addEventListener('focusout', (e) => { const t = e.relatedTarget as Node | null; if (t && !panel.contains(t) && t !== btn) close(false); });

  // Back and reload: the browser puts the old choice back in the select without an event
  addEventListener('pageshow', () => sync());

  sync();
  return { sync, open, focus: () => btn.focus({ preventScroll: true }) };
}
