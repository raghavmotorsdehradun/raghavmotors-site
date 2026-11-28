/**
 * Option 3 scroll: the wheel's parts spread further along the axle and the assembly turns toward
 * the viewer; labels counter-rotate so they always face you. The base gap is read from CSS once
 * (and on resize), never while scrolling. Transform / opacity writes only.
 */
import { f1, f3, prog, runScroll } from './engine';

const hero = document.querySelector<HTMLElement>('.h3x');
const rig = hero?.querySelector<HTMLElement>('[data-rig]');
const shadow = hero?.querySelector<HTMLElement>('[data-shadow]');
const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
const layers = [...(hero?.querySelectorAll<HTMLElement>('[data-ly]') ?? [])].map((el) => ({
  el, z: Number(el.dataset.z) || 0, lab: el.querySelector<HTMLElement>('[data-lab]'), down: false, dy: 0,
}));
for (const l of layers) { l.down = l.lab?.dataset.down === '1'; l.dy = Number(l.lab?.dataset.dy) || 0; }
const RY = -62, RX = 8;
let gap = 34;
const readGap = () => { if (hero) gap = parseFloat(getComputedStyle(hero).getPropertyValue('--gap')) || gap; };
readGap();
addEventListener('resize', readGap, { passive: true });

runScroll(hero ?? null, (y, vh) => {
  const p = prog(y, 0, vh * 0.7);
  const e = p * (2 - p); // ease out
  const g = gap * (1 + e * 1.1);
  const ry = RY + e * 22;
  const rx = RX - e * 4;
  const labFade = f3(1 - prog(y, vh * 0.16, vh * 0.3));
  if (rig) rig.style.transform = `translate3d(0,${f1(y * -0.12)}px,0) rotateX(${f1(rx)}deg) rotateY(${f1(ry)}deg)`;
  for (const l of layers) {
    l.el.style.transform = `translateZ(${f1(l.z * g)}px)`;
    if (l.lab) l.lab.style.opacity = labFade;
    if (l.lab) l.lab.style.transform = `translate(-50%,calc(${l.down ? 100 : -100}% + ${l.dy}px)) rotateY(${f1(-ry)}deg) rotateX(${f1(-rx)}deg)`;
  }
  if (shadow) { shadow.style.transform = `translate3d(0,${f1(y * -0.12)}px,0) scaleX(${f3(1 + e * 0.25)})`; shadow.style.opacity = f3(1 - e * 0.4); }
  if (copy) {
    copy.style.transform = `translate3d(0,${f1(y * -0.18)}px,0)`;
    copy.style.opacity = f3(Math.max(0, 1 - y / (vh * 0.55)));
  }
});
