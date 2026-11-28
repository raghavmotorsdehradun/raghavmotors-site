/**
 * Shared scroll engine for every scroll-linked effect on public pages (home hero, home disc,
 * moving-text bands). ONE passive scroll listener and ONE requestAnimationFrame write per frame
 * for the whole page. Each effect runs only while its element is near the viewport
 * (IntersectionObserver). Effects write transform / opacity only and never read layout while
 * scrolling: geometry is measured in `measure` (on start, resize, fonts ready and load).
 * prefers-reduced-motion: nothing is attached and the composed static frame stays.
 */
export type Frame = (y: number, vh: number, vw: number) => void;
interface Effect { el: Element; frame: Frame; measure?: () => void; on: boolean }

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const effects: Effect[] = [];
let y = 0;
let vh = 0;
let vw = 0;
let queued = false;
let started = false;
let io: IntersectionObserver | null = null;
let stale = true; // geometry not measured yet: measured in the first frame, not while the
                  // scripts run, so starting the motion never delays the first paint (LCP)

const tick = () => {
  queued = false;
  if (stale) { stale = false; measureNow(); }
  for (const e of effects) if (e.on) e.frame(y, vh, vw);
};
const schedule = () => {
  if (!queued) { queued = true; requestAnimationFrame(tick); }
};
function measureNow() {
  vh = window.innerHeight;
  vw = document.documentElement.clientWidth;
  y = window.scrollY;
  for (const e of effects) e.measure?.();
}
const measureAll = () => { stale = true; schedule(); };

function boot() {
  if (started) return;
  started = true;
  addEventListener('scroll', () => { y = window.scrollY; schedule(); }, { passive: true });
  addEventListener('resize', measureAll, { passive: true });
  document.fonts?.ready.then(measureAll);
  addEventListener('load', measureAll);
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        const fx = effects.find((f) => f.el === en.target);
        if (!fx) continue;
        // sections above may have rendered since the last measure (content-visibility: auto
        // gives unrendered sections an estimated height): measure again on the way in
        if (en.isIntersecting && !fx.on) stale = true;
        fx.on = en.isIntersecting;
      }
      schedule();
    }, { rootMargin: '160px 0px' });
  }
}

/** Run `frame` on every animation frame after a scroll while `el` is near the viewport. */
export function onScroll(el: Element | null | undefined, frame: Frame, measure?: () => void): void {
  if (!el || reduced) return;
  boot();
  const fx: Effect = { el, frame, measure, on: !io };
  effects.push(fx);
  stale = true;
  if (io) io.observe(el);
  else fx.on = true;
  schedule();
}

/** 0..1 progress of v over [a, b], clamped. */
export const prog = (v: number, a: number, b: number) => (b <= a ? (v >= b ? 1 : 0) : Math.min(1, Math.max(0, (v - a) / (b - a))));
/** Document top of an element (layout read: call only from a `measure`). */
export const docTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
export const f1 = (n: number) => n.toFixed(1);
export const f3 = (n: number) => n.toFixed(3);
