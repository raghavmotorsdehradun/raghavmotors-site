/**
 * Option 1 scroll: the car drives forward (right) and slightly down into the floor, the floor
 * lines stream left at three speeds, the words lift and fade. Transform / opacity only.
 */
import { f1, f3, prog, runScroll } from './engine';

const hero = document.querySelector<HTMLElement>('.h1s');
const car = hero?.querySelector<HTMLElement>('[data-car]');
const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
const lines = [...(hero?.querySelectorAll<HTMLElement>('[data-fl]') ?? [])];
const speeds = lines.map((l) => Number(l.dataset.fl) || 1);

runScroll(hero ?? null, (y, vh) => {
  const p = prog(y, 0, vh * 0.9);
  if (car) car.style.transform = `translate3d(${f1(p * p * 0.55 * innerWidth)}px, ${f1(6 + p * 4)}%, 0)`;
  lines.forEach((l, i) => { l.style.transform = `translate3d(${f1(-((y * speeds[i]!) % 120))}px,0,0)`; });
  if (copy) {
    copy.style.transform = `translate3d(0,${f1(y * -0.18)}px,0)`;
    copy.style.opacity = f3(Math.max(0, 1 - y / (vh * 0.55)));
  }
});
