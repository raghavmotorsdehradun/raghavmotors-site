/**
 * Scroll link for moving-text bands (src/components/Marquee.astro): each band slides sideways by
 * `data-mq-rate` px per px scrolled, counted from the moment it enters the screen, wrapped at
 * one set width so it never runs out. Transform only, through the shared scroll engine.
 */
import { docTop, f1, onScroll } from './scroll-engine';

for (const el of document.querySelectorAll<HTMLElement>('[data-mq]')) {
  const rate = Number(el.dataset.mqRate) || 0;
  const shift = el.querySelector<HTMLElement>('[data-mq-shift]');
  const set = el.querySelector<HTMLElement>('[data-mq-set]');
  if (!rate || !shift || !set) continue;
  const dir = el.classList.contains('mq-rev') ? 1 : -1;
  let top = 0;
  let w = 1;
  onScroll(el, (y, vh) => {
    const d = Math.max(0, y + vh - top) * rate;
    // keep the sum of drift and shift within two sets: the track holds three
    const x = dir < 0 ? -(d % w) : (d % w) - w;
    shift.style.transform = `translate3d(${f1(x)}px,0,0)`;
  }, () => { top = docTop(el); w = set.offsetWidth || 1; });
}
