/**
 * Header that steps out of the way on a phone or tablet (below 1024px): scrolling down slides the
 * whole header (logo row + section row) up out of view, any scroll up of a few pixels brings it back.
 * Rides the shared scroll engine (no listener of its own); reads nothing but the scroll position in a
 * frame (the header height is measured on start / resize). The transform lives in Header.astro's CSS
 * (.site-header.is-away); this only toggles the class and `hdr-hidden` on <html> (sticky bars under
 * the header use it to close the gap).
 * Never hidden: in the first header-height of the page, while the menu / search / a sheet is open,
 * or while keyboard focus is inside the header. Reduced motion: never hidden.
 */
import { onScroll, reduced } from './scroll-engine';

export function initHeaderScroll(header: HTMLElement): void {
  if (reduced) return;
  const root = document.documentElement;
  const small = matchMedia('(max-width: 1023.98px)');
  let away = false;
  let last = window.scrollY;
  let acc = 0;
  let hh = 120;
  let kbd = false;

  const set = (v: boolean) => {
    if (v === away) return;
    away = v;
    header.classList.toggle('is-away', v);
    root.classList.toggle('hdr-hidden', v);
  };

  header.addEventListener('focusin', (e) => {
    kbd = (e.target as Element).matches(':focus-visible');
    if (kbd) set(false);
  });
  header.addEventListener('focusout', () => { kbd = false; });
  // menu / search / sheets: the header must be fully in place the moment they open
  new MutationObserver(() => { if (root.classList.contains('menu-open') || root.classList.contains('sheet-open')) { acc = 0; set(false); } })
    .observe(root, { attributes: true, attributeFilter: ['class'] });

  onScroll(
    document.body,
    (y) => {
      const dy = y - last;
      last = y;
      if (!small.matches || y <= hh || kbd || root.classList.contains('menu-open') || root.classList.contains('sheet-open')) {
        acc = 0;
        set(false);
        return;
      }
      if (dy > 0) { acc = acc > 0 ? acc + dy : dy; if (acc > 6) set(true); }
      else if (dy < 0) { acc = acc < 0 ? acc + dy : dy; if (acc < -8) set(false); }
    },
    () => { hh = header.offsetHeight; },
  );
}
