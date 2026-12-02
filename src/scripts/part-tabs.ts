/**
 * Product page tabs (components/product/PartDetails.astro): click or arrow keys switch panels; a
 * "Fits" maker chip, a #fits link, or find-in-page landing in a closed panel opens the right one.
 */
export {};
const root = document.querySelector<HTMLElement>('[data-part-tabs]');
if (root) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panel = (id: string) => root.querySelector<HTMLElement>(`[data-panel="${id}"]`);

  const strip = root.querySelector<HTMLElement>('.tabs');
  const ink = root.querySelector<HTMLElement>('[data-ink]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // The sliding underline: geometry is read here only (start, click, resize), never while scrolling.
  const place = () => {
    const on = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    if (!strip || !ink || !on || !on.offsetWidth) return;
    strip.style.setProperty('--ix', `${on.offsetLeft}px`);
    strip.style.setProperty('--iw', String(on.offsetWidth / 100));
    strip.classList.add('has-ink');
  };
  const show = (id: string, focus = false) => {
    const was = tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.dataset.tab;
    for (const t of tabs) {
      const on = t.dataset.tab === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      const pnl = panel(t.dataset.tab!);
      if (pnl) { if (on) pnl.removeAttribute('hidden'); else pnl.setAttribute('hidden', 'until-found'); }
      if (on && focus) t.focus();
    }
    place();
    if (was !== id && !calm.matches) {
      const pnl = panel(id);
      if (pnl) {
        pnl.classList.remove('pn-in');
        void pnl.offsetWidth; // restart the fade
        pnl.classList.add('pn-in');
        pnl.addEventListener('animationend', () => pnl.classList.remove('pn-in'), { once: true });
      }
    }
  };
  place();
  requestAnimationFrame(() => requestAnimationFrame(() => strip?.classList.add('ink-go')));
  addEventListener('resize', place, { passive: true });
  document.fonts?.ready.then(place);

  // Bring the tab bar into view if the user tapped a tab while it was stuck under the header.
  const keepInView = () => {
    const top = root.getBoundingClientRect().top;
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('scroll-padding-top')) || 0;
    if (top < head - 2) root.scrollIntoView({ block: 'start' });
  };

  root.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<HTMLButtonElement>('[role="tab"]');
    if (!t) return;
    show(t.dataset.tab!);
    keepInView();
  });
  root.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -2;
    if (next === -2) return;
    e.preventDefault();
    const t = tabs[(next + tabs.length) % tabs.length];
    if (t) show(t.dataset.tab!, true);
  });
  // Find-in-page (Chrome) opens a hidden="until-found" panel by itself: keep the tabs in step.
  root.addEventListener('beforematch', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-panel]')?.dataset.panel;
    if (id) show(id);
  });

  // A maker in the "Fits" line under the name: open Fits cars, open that maker, scroll to it.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href="#fits"]');
    if (!a || !panel('fits')) return;
    e.preventDefault();
    show('fits');
    const make = a.dataset.openMake;
    const d = make ? root.querySelector<HTMLDetailsElement>(`details[data-make="${make}"]`) : null;
    if (d) d.open = true;
    root.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  if (location.hash === '#fits' && panel('fits')) show('fits');
}
