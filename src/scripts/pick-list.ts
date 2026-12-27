/**
 * The site's own dropdown over a plain <select> (styles/pick-list.css). The select stays in the page as the
 * value: scripts read and set it as usual, forms submit it, and choosing here fires its `change`. Call
 * `sync()` after changing its options, value or disabled state from a script. Without JS the select itself shows.
 *
 * Options may carry `data-logo` (a picture URL) and `data-meta` (small text on the right). An empty value is
 * the placeholder. Lists over 8 get a search box, which takes focus only with a mouse: on phones that would
 * open the keyboard over the list.
 */
export interface PickList { sync(): void; open(): void; focus(): void }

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

export function pickList(select: HTMLSelectElement, o: { label: string; search: string; none: { text: string; link: string; href: string } }): PickList {
  const id = `pl-${++count}`;
  const host = select.closest<HTMLElement>('form') ?? select.parentElement!;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'input pl-btn';
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', `${id}-list`);
  select.after(btn);
  select.classList.add('pl-src');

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
  const a = document.createElement('a');
  a.href = o.none.href; a.textContent = o.none.link;
  none.append(`${o.none.text} `, a);
  panel.append(find, list, none);
  host.append(panel);

  let rows: HTMLLIElement[] = [];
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
      if (top < list.scrollTop + 8) list.scrollTop = top - 8;
      else if (top + r.offsetHeight > list.scrollTop + list.clientHeight - 8) list.scrollTop = top + r.offsetHeight - list.clientHeight + 8;
    }
  };

  const build = () => {
    rows = [...select.options].filter((x) => x.value).map((x, i) => {
      const li = document.createElement('li');
      li.className = 'pl-opt'; li.id = `${id}-${i}`; li.dataset.v = x.value;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(x.value === select.value));
      const l = logo(x.dataset.logo);
      const n = document.createElement('span');
      n.className = 'pl-n'; n.textContent = x.text;
      if (l) li.append(l);
      li.append(n);
      if (x.dataset.meta) { const m = document.createElement('span'); m.className = 'pl-m'; m.textContent = x.dataset.meta; li.append(m); }
      return li;
    });
    list.replaceChildren(...rows);
    find.hidden = rows.length <= 8;
    find.style.display = find.hidden ? 'none' : '';
  };

  const filter = () => {
    const q = plain(input.value);
    // names that start with the words first in view: the list keeps its order, only the highlight moves
    rows.forEach((r) => { r.hidden = !!q && !plain(r.querySelector('.pl-n')!.textContent!).includes(q); r.style.display = r.hidden ? 'none' : ''; });
    const v = shown();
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
    none.hidden = true;
    panel.style.setProperty('--pl-x', `${btn.offsetLeft}px`);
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
    const css = getComputedStyle(document.documentElement);
    const room = (n: string) => { const p = document.createElement('i'); p.style.cssText = `position:absolute;visibility:hidden;height:${css.getPropertyValue(n) || '0px'}`; document.body.append(p); const h = p.offsetHeight; p.remove(); return h; };
    const over = panel.getBoundingClientRect().bottom + 12 - (innerHeight - room('--bar-h'));
    const free = btn.getBoundingClientRect().top - room('--header-h') - 12;
    if (over > 0 && free > 0) scrollBy({ top: Math.min(over, free), behavior: calm ? 'auto' : 'smooth' });
  };

  const choose = (r: HTMLLIElement | undefined) => {
    if (!r) return;
    select.value = r.dataset.v!;
    sync();
    close(true);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const sync = () => {
    const x = select.selectedOptions[0] ?? select.options[0];
    const val = document.createElement('span');
    val.className = 'pl-val'; val.textContent = x?.text ?? '';
    const l = select.value ? logo(x?.dataset.logo) : null;
    btn.replaceChildren(...(l ? [l] : []), val);
    btn.insertAdjacentHTML('beforeend', CHEV);
    btn.setAttribute('aria-label', select.value ? `${o.label}: ${x!.text}` : o.label);
    btn.disabled = select.disabled;
    if (isOpen()) close(false);
  };

  btn.addEventListener('click', () => (isOpen() ? close(true) : open()));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  input.addEventListener('input', filter);
  list.addEventListener('click', (e) => choose((e.target as Element).closest<HTMLLIElement>('.pl-opt') ?? undefined));
  list.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = (e.target as Element).closest<HTMLLIElement>('.pl-opt'); if (r && rows.indexOf(r) !== on) light(r, false); });
  panel.addEventListener('keydown', (e) => {
    const v = shown();
    const i = v.indexOf(rows[on]!);
    if (e.key === 'ArrowDown') light(v[Math.min(v.length - 1, i + 1)]);
    else if (e.key === 'ArrowUp') light(v[Math.max(0, i - 1)]);
    else if (e.key === 'Home' && e.target === list) light(v[0]);
    else if (e.key === 'End' && e.target === list) light(v[v.length - 1]);
    else if (e.key === 'Enter' && e.target !== a) choose(rows[on]);
    else if (e.key === 'Escape') close(true);
    else if (e.target === list && find.hidden && e.key.length === 1 && !e.metaKey && !e.ctrlKey) light(v.find((r) => plain(r.textContent!).startsWith(e.key.toLowerCase())));
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // Tab out of the panel closes it
  panel.addEventListener('focusout', (e) => { const t = e.relatedTarget as Node | null; if (t && !panel.contains(t) && t !== btn) close(false); });

  sync();
  return { sync, open, focus: () => btn.focus({ preventScroll: true }) };
}
