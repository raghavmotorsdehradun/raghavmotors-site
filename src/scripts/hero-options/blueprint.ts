/**
 * Option 2 scroll: a lime scan line crosses the drawing as the page scrolls; each call-out lights
 * when the line passes its anchor, then the call-outs fade before they reach the header. The grid
 * drifts at 0.35x, the drawing rises a little and the
 * words lift and fade. Transform / opacity writes, plus a class toggle when a call-out changes state.
 */
import { f1, f3, prog, runScroll } from './engine';

const hero = document.querySelector<HTMLElement>('.h2b');
const grid = hero?.querySelector<HTMLElement>('[data-grid]');
const stage = hero?.querySelector<HTMLElement>('[data-stage]');
const scan = hero?.querySelector<HTMLElement>('[data-scan]');
const copy = hero?.querySelector<HTMLElement>('[data-hero-copy]');
const list = hero?.querySelector<HTMLElement>('.labels');
const labs = [...(hero?.querySelectorAll<HTMLElement>('[data-lab]') ?? [])].map((el) => ({
  el,
  lead: hero!.querySelector<SVGGElement>(`[data-lead="${el.dataset.lab}"]`),
  x: Number(el.dataset.x) / 100,
  on: false,
}));

runScroll(hero ?? null, (y, vh) => {
  const p = prog(y, vh * 0.02, vh * 0.28);
  const fade = f3(1 - prog(y, vh * 0.28, vh * 0.38));
  if (grid) grid.style.transform = `translate3d(0,${f1(y * 0.35)}px,0)`;
  if (stage) stage.style.transform = `translate3d(0,${f1(y * -0.08)}px,0)`;
  if (scan) {
    scan.style.transform = `translate3d(${f3(p * 100)}%,0,0)`;
    scan.style.opacity = f3(p > 0 && p < 1 ? Math.min(1, p * 8, (1 - p) * 8) : 0);
  }
  for (const l of labs) {
    const on = p >= l.x;
    if (on !== l.on) { l.on = on; l.el.classList.toggle('lit', on); l.lead?.classList.toggle('lit', on); }
  }
  if (list) list.style.opacity = fade;
  for (const l of labs) if (l.lead) l.lead.style.opacity = fade;
  if (copy) {
    copy.style.transform = `translate3d(0,${f1(y * -0.18)}px,0)`;
    copy.style.opacity = f3(Math.max(0, 1 - y / (vh * 0.55)));
  }
});
