/**
 * Scroll-linked imagery, depth and pointer light (CSS: src/styles/scroll-fx.css).
 *
 *  1. Image unveil: [data-img-reveal] (a few large photos) and [data-fx-panel] (the workshop band)
 *     that start below the fold are armed (.fx-arm) and released once (.fx-in) as they scroll in.
 *     Anything already on screen is left alone, so first paint and LCP are untouched.
 *  2. Echo type: [data-fx-echo] sections get a decorative, aria-hidden, outlined copy of their own
 *     title that drifts sideways with the scroll (wide screens), through the shared scroll engine.
 *  3. Pointer light: ONE delegated pointermove for every [data-light] tile, tappable .glass-card and the header's
 *     glass (mouse only). Writes
 *     --mx / --my once per frame; the lime highlight itself is CSS (::before, opacity fade).
 *  4. Grids: tiles of [data-fx-grid] below the fold rise in by COLUMN (stagger = index modulo
 *     column count, capped at 6) so a long grid does not ripple row after row.
 * prefers-reduced-motion: nothing here runs. No new scroll listener: only onScroll().
 */
import { f1, onScroll, prog, reduced } from './scroll-engine';

if (!reduced) {
  const vh = window.innerHeight;
  const below = (el: Element) => el.getBoundingClientRect().top > vh * 0.9;

  /* ---- 1. unveil ---- */
  const unveil = [...document.querySelectorAll<HTMLElement>('[data-img-reveal]:not([data-img-reveal="load"]), [data-fx-panel]')].filter(below);
  if (unveil.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        el.style.setProperty('--fx-i', String(Math.min(n++, 3)));
        el.classList.add('fx-in');
        setTimeout(() => { el.classList.remove('fx-arm'); }, 2000);
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    for (const el of unveil) { el.classList.add('fx-arm'); io.observe(el); }
  }

  /* ---- 4. column cascade for listing grids ---- */
  const cols = (ul: HTMLElement) => {
    const t = getComputedStyle(ul).gridTemplateColumns;
    return t && t !== 'none' ? Math.max(1, t.split(' ').length) : 1;
  };
  const grids = [...document.querySelectorAll<HTMLElement>('[data-fx-grid]')];
  const gridIo = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          gridIo!.unobserve(e.target);
          e.target.classList.add('fx-in');
        }
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 })
    : null;
  const stagger = () => {
    for (const ul of grids) {
      const n = cols(ul);
      [...ul.children].forEach((li, i) => (li as HTMLElement).style.setProperty('--si', String(Math.min(i % n, 5))));
    }
  };
  if (grids.length) {
    stagger();
    addEventListener('resize', stagger, { passive: true });
    if (gridIo) {
      for (const ul of grids) {
        for (const li of ul.children) {
          // a tile inside a block that the page-wide reveal already animates moves with it
          if (li.closest('.rv') || below(li) === false) continue;
          li.classList.add('fx-t');
          gridIo.observe(li);
        }
      }
    }
  }

  /* ---- 2. echo type ---- */
  if (matchMedia('(min-width: 900px)').matches) {
    document.querySelectorAll<HTMLElement>('[data-fx-echo]').forEach((host) => {
      const h = host.querySelector('h2');
      const words = h?.textContent?.replace(/[.\s]+$/, '').trim();
      if (!words) return;
      const box = document.createElement('div');
      box.className = 'fx-echo';
      box.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = words;
      box.appendChild(text);
      host.prepend(box);
      const rtl = host.dataset.fxEcho === 'rtl';
      let mid = 0;
      let half = 1;
      let range = 400;
      onScroll(host, (y, vhNow) => {
        // 0 as the section enters at the bottom of the screen .. 1 as it leaves at the top
        const p = prog(y + vhNow / 2 - mid, -(vhNow / 2 + half), vhNow / 2 + half);
        const x = rtl ? -range * (1 - p) : -range * p;
        text.style.transform = `translate3d(${f1(x)}px,0,0)`;
      }, () => {
        const r = host.getBoundingClientRect();
        mid = r.top + window.scrollY + r.height / 2;
        half = r.height / 2;
        range = Math.max(360, text.offsetWidth - box.offsetWidth + 160);
      });
    });
  }

  /* ---- 3. pointer light ---- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let target: HTMLElement | null = null;
    let px = 0;
    let py = 0;
    let queued = false;
    const paint = () => {
      queued = false;
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${f1(px - r.left)}px`);
      target.style.setProperty('--my', `${f1(py - r.top)}px`);
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = e.target as Element;
      // tiles light up under the pointer; over the header it is the rim of its glass (styles/liquid.css)
      const t = el.closest<HTMLElement>('[data-light], a.glass-card, button.glass-card')
        ?? el.closest('.site-header, .ag-header')?.querySelector<HTMLElement>(':scope > span.glass');
      if (!t) return;
      target = t;
      px = e.clientX;
      py = e.clientY;
      if (!queued) { queued = true; requestAnimationFrame(paint); }
    }, { passive: true });
  }
}
