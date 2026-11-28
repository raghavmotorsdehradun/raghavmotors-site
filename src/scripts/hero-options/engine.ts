/**
 * Shared scroll engine for the hero prototypes (dev pages only).
 * One passive scroll listener, one rAF write per frame, the effect runs only while the hero is
 * near the viewport (IntersectionObserver). Transform / opacity writes only, no layout reads
 * while scrolling. prefers-reduced-motion: nothing is attached; the composed static frame stays.
 */
export type Frame = (y: number, vh: number) => void;

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function runScroll(hero: HTMLElement | null, frame: Frame): void {
  if (!hero || reduced) return;
  let y = window.scrollY;
  let vh = window.innerHeight;
  let on = true;
  let queued = false;
  const tick = () => { queued = false; if (on) frame(y, vh); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
  addEventListener('scroll', () => { y = window.scrollY; schedule(); }, { passive: true });
  addEventListener('resize', () => { vh = window.innerHeight; schedule(); }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { on = !!e?.isIntersecting; if (on) schedule(); }, { rootMargin: '120px 0px' }).observe(hero);
  }
  schedule();
}

/** 0..1 progress of y over [a, b], clamped. */
export const prog = (y: number, a: number, b: number) => Math.min(1, Math.max(0, (y - a) / (b - a)));
export const f1 = (n: number) => n.toFixed(1);
export const f3 = (n: number) => n.toFixed(3);
