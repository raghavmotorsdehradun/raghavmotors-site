/**
 * Reusable parallax, through the shared scroll engine (one listener, one rAF write per frame,
 * only while the element is near the screen; nothing at all under prefers-reduced-motion).
 *
 *   <img data-parallax="0.12">                      drifts 0.12 px per px scrolled, measured from
 *                                                   the screen centre (positive = slower than the page)
 *   <img data-parallax="0.12" data-parallax-rotate="0.03">   also turns 0.03 deg per px
 *
 * Writes the individual `translate` / `rotate` properties, so an element's own CSS `transform`
 * (an entrance animation, a hover scale) keeps working alongside it.
 */
import { f1, f3, onScroll } from './scroll-engine';

document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
  const k = Number(el.dataset.parallax) || 0.1;
  const rot = Number(el.dataset.parallaxRotate) || 0;
  let mid = 0;
  onScroll(el, (y, vh) => {
    const d = y + vh / 2 - mid; // < 0 while the element is below the screen centre
    el.style.translate = `0 ${f1(d * k)}px`;
    if (rot) el.style.rotate = `${f3(d * rot)}deg`;
  }, () => {
    const t = el.style.translate;
    el.style.translate = '';
    const r = el.getBoundingClientRect();
    mid = r.top + window.scrollY + r.height / 2;
    el.style.translate = t;
  });
});
