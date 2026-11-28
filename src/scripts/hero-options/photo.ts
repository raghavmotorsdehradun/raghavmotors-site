/**
 * Option 4 scroll: the photo moves at 0.4x the page and eases out of its 1.1 zoom; the category
 * band slides left; the photo-slot note fades; the words lift and fade. Transform / opacity only.
 */
import { f1, f3, prog, runScroll } from './engine';

const hero = document.querySelector<HTMLElement>('.h4p');
const ph = hero?.querySelector<HTMLElement>('[data-ph]');
const band = hero?.querySelector<HTMLElement>('[data-band]');
const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
const brief = hero?.querySelector<HTMLElement>('.brief');

runScroll(hero ?? null, (y, vh) => {
  const p = prog(y, 0, vh);
  if (ph) ph.style.transform = `translate3d(0,${f1(y * 0.4)}px,0) scale(${f3(1.1 - p * 0.08)})`;
  if (band) band.style.transform = `translate3d(${f1(-60 - y * 0.6)}px,0,0)`;
  if (brief) brief.style.opacity = f3(1 - prog(y, vh * 0.1, vh * 0.3));
  if (copy) {
    copy.style.transform = `translate3d(0,${f1(y * -0.18)}px,0)`;
    copy.style.opacity = f3(Math.max(0, 1 - y / (vh * 0.55)));
  }
});
