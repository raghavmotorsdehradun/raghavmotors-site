/**
 * Shared scroll motion, one IntersectionObserver for the whole site:
 *  - blocks that start BELOW the fold (sections, [data-reveal], product cards and rows) get .rv
 *    (hidden, 16px down) and then .is-in as they scroll into view, with a stagger of at most 3 steps.
 *    Anything already on screen is never hidden, so first paint and LCP are untouched.
 *  - lazy images that are still loading fade in when they arrive.
 *  - inside each revealed block, its items (category bins, product cards and rows, children of
 *    [data-stagger]) cascade in one after another (.rv-kid, --si = index, capped), its section
 *    title rises out of a mask and a lime full stop (.accent) lands last. CSS: motion.css.
 *  - .sec-head hairlines draw in from the left (.hl-in when already on screen, else with their block).
 *  (The page entrance on non-home pages is pure CSS in motion.css, keyed off html.js and [data-enter].)
 * Content is fully visible without JS (the hidden state only exists once this runs). CSS: motion.css.
 */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- images: fade in once decoded (lazy ones that are not complete yet) ----
if (!reduce) {
  document.querySelectorAll<HTMLImageElement>('main img[loading="lazy"], .site-footer img[loading="lazy"]').forEach((img) => {
    if (img.complete) return;
    img.classList.add('img-wait');
    const done = () => img.classList.remove('img-wait');
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  });
}

// ---- blocks ----
const vh = window.innerHeight;
const seen = new Set<Element>();
const pick: HTMLElement[] = [];
const add = (el: HTMLElement) => {
  if (seen.has(el)) return;
  // do not nest: a block inside an already chosen block moves with it
  for (const p of pick) if (p.contains(el)) return;
  seen.add(el);
  pick.push(el);
};
document
  .querySelectorAll<HTMLElement>('main [data-reveal], main section, main a.card, main a.row, main li.bin')
  .forEach((el) => {
    if (el.closest('[data-hero], [data-df], [data-band], [data-feat], dialog, [data-no-reveal]')) return;
    if (el.getBoundingClientRect().top < vh * 0.92) return; // already in view: leave it alone
    add(el);
  });

// ---- section-head hairlines: heads already on screen draw in now; heads in a revealed block draw with it (CSS) ----
if (!reduce) {
  document.querySelectorAll<HTMLElement>('main .sec-head').forEach((h) => {
    if (pick.some((p) => p.contains(h))) return;
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('hl-in')));
  });
}

if (pick.length) {
  if (!('IntersectionObserver' in window) || reduce) {
    /* nothing hidden, nothing to do */
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        let n = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          el.style.transitionDelay = `${Math.min(n++, 3) * 70}ms`;
          el.classList.add('is-in');
          setTimeout(() => { el.style.transitionDelay = ''; }, 900);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    );
    const KIDS = 'li.bin, a.card, a.row, [data-stagger] > *';
    for (const el of pick) {
      let i = 0;
      el.querySelectorAll<HTMLElement>(KIDS).forEach((k) => {
        if (k.parentElement?.closest(KIDS)) return; // only the outermost item moves
        k.classList.add('rv-kid');
        k.style.setProperty('--si', String(Math.min(i++, 8)));
      });
      el.classList.add('rv');
      io.observe(el);
    }
  }
}
