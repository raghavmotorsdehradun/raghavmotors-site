/**
 * Home page scroll motion, through the shared scroll engine (one passive listener, one rAF write
 * per frame, each effect only while its section is near the screen, transform / opacity only, no
 * layout reads while scrolling). prefers-reduced-motion: nothing is attached.
 *
 * HERO (src/components/home/Hero.astro). Timings come from the measured top of the call-out
 * labels, so the call-outs are gone before they could reach the header on any screen:
 *   stage    drifts down at 0.18x (the car stays a little longer than the page)
 *   scan     lime line crosses the drawing over [0, 55%] of the release point, lighting call-outs
 *   release  call-outs fade and lift over [62%, 100%] of the release point, the blueprint lines
 *            over [55%, 85%]
 *   drive    from 70% of the release point the car accelerates forward (ease-in) and is out of
 *            frame before its roof could reach the header
 *   floor    three hairlines stream left at 0.9x / 1.6x / 2.6x the scroll
 *   (no grid: removed with the option A refresh)
 *   band     the category band (Marquee) fades out in the last 90px before the header
 *   words    lift at -0.18x and are faded out by the time the headline would reach the header
 * RANGE (DiscFeature.astro): a 3D brake assembly. Exploded parts close up along the axle as the
 *   block reaches the middle of the screen (disc spinning), then the pads clamp, the friction ring
 *   glows and the spin slows; part tags follow their parts while apart.
 * WORKSHOP BAND: the headline slides in from the right and settles on the left edge (64px / 180px).
 * FEATURED: the photo drifts +-20px against the scroll.
 */
import { docTop, f1, f3, onScroll, prog } from './scroll-engine';
import { TAGS, layerZ, project, tilt, type LayerName } from '../components/home/brake-geometry';

const q = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s) as T | null;

/* ---------- hero ---------- */
const hero = q('[data-hero]');
if (hero) {
  const stage = q('[data-stage]', hero);
  const grid = q('[data-grid]', hero);
  const bp = q<SVGElement>('[data-bp]', hero);
  const car = q('[data-car]', hero);
  const scan = q('[data-scan]', hero);
  const labelsEl = q('[data-labels]', hero);
  const copy = q('[data-hero-copy]', hero);
  const header = q('.site-header');
  const fls = [...hero.querySelectorAll<HTMLElement>('[data-fl]')].map((el) => ({ el, v: Number(el.dataset.fl) || 1 }));
  const labs = [...hero.querySelectorAll<HTMLElement>('[data-lab]')].map((el) => ({
    el,
    lead: hero.querySelector<SVGGElement>(`[data-lead="${el.dataset.lab}"]`),
    x: Number(el.dataset.x),
    on: false,
  }));
  const K = 0.18;
  const h1 = q('h1', hero);
  const bandEl = q('.hero-band', hero);
  let bandOut = 1e9; // scroll y at which the band reaches the header
  let release = 300; // scroll y by which the call-outs are gone
  let gone = 600;    // scroll y by which the car has left (before its roof reaches the header)
  let words = 300;   // scroll y by which the words have faded (headline clear of the header)

  onScroll(hero, (y, _vh, vw) => {
    const scanP = prog(y, 4, release * 0.55);
    const rel = prog(y, release * 0.62, release);
    const bpOut = prog(y, release * 0.55, release * 0.85);
    const drive = prog(y, release * 0.7, gone);
    const fade = f3(1 - rel);
    if (stage) stage.style.transform = `translate3d(0,${f1(y * K)}px,0)`;
    if (grid) { grid.style.transform = `translate3d(0,${f1(y * 0.3)}px,0)`; grid.style.opacity = f3(1 - rel * 0.65); }
    if (scan) {
      scan.style.transform = `translate3d(${f3(scanP * 100)}%,0,0)`;
      scan.style.opacity = f3(scanP > 0 && scanP < 1 ? Math.min(1, scanP * 8, (1 - scanP) * 8) : 0);
    }
    for (const l of labs) {
      const on = scanP >= l.x;
      if (on !== l.on) { l.on = on; l.el.classList.toggle('lit', on); l.lead?.classList.toggle('lit', on); }
    }
    if (labelsEl) { labelsEl.style.opacity = fade; labelsEl.style.transform = `translate3d(0,${f1(rel * -12)}px,0)`; }
    if (bp) bp.style.opacity = f3(1 - bpOut);
    if (bandEl) bandEl.style.opacity = f3(1 - prog(y, bandOut - 90, bandOut));
    if (car) car.style.transform = `translate3d(${f1(drive * drive * vw * 1.05)}px,0,0)`;
    for (const f of fls) f.el.style.transform = `translate3d(${f1(-((y * f.v) % 120))}px,0,0)`;
    if (copy) {
      copy.style.transform = `translate3d(0,${f1(y * -0.18)}px,0)`;
      copy.style.opacity = f3(1 - prog(y, words * 0.15, words));
    }
  }, () => {
    // highest visible label (viewport-independent: measured with the page at its current scroll)
    let top = Infinity;
    for (const l of labs) {
      const r = l.el.getBoundingClientRect();
      if (r.height > 0) top = Math.min(top, r.top + window.scrollY);
    }
    const head = header?.offsetHeight ?? 60;
    // stage moves down at K, so a label's screen top is top - y(1 - K): it reaches the header at
    // (top - head - gap) / (1 - K). Measured against the resting layout (undo the current shift).
    const shift = window.scrollY * K;
    release = Number.isFinite(top) ? Math.max(140, (top - shift - head - 56) / (1 - K)) : Math.max(140, window.innerHeight * 0.35);
    const cr = car?.getBoundingClientRect();
    // the car's roof (drawing y 28) sits 53% down the plate box (y -60..106)
    const roof = cr ? cr.top + window.scrollY - shift + cr.height * 0.53 : top + 120;
    gone = Math.max(release * 1.2, (roof - head) / (1 - K));
    // copy moves up at 0.18x: its headline's last line clears the header at (bottom - head) / 1.18
    const hb = h1 ? h1.getBoundingClientRect().bottom + window.scrollY * 1.18 : 0;
    words = Math.max(160, (hb - head) / 1.18);
    // the band scrolls with the page: gone by the time it reaches the header
    bandOut = bandEl ? bandEl.getBoundingClientRect().top + window.scrollY - head : 1e9;
  });
}

/* ---------- range: the brake assembly ---------- */
// Exploded parts slide together along the axle as the block rises to the middle of the screen,
// the disc spinning; then the pads clamp, the friction ring glows and the spin slows. Geometry is
// shared with the static frame (brake-geometry.ts); here lengths are px (fractions x d).
const df = q('[data-df]');
if (df) {
  const persp = q('[data-df-persp]', df);
  const stage = q('[data-df-stage]', df);
  const glow = q('[data-df-glow]', df);
  const heat = q('[data-df-heat]', df);
  const layers = [...df.querySelectorAll<HTMLElement>('[data-ly]')].map((el) => ({
    el, n: el.dataset.ly as LayerName, spin: el.hasAttribute('data-spin'),
  }));
  const tags = [...df.querySelectorAll<HTMLElement>('[data-tag]')].map((el) => ({
    el, t: TAGS.find((t) => t.id === el.dataset.tag)!,
  }));
  let mid = 0;
  let half = 1;
  let d = 236;
  let A = 0.08;   // clamp starts (rel); a little earlier on wide screens, where the art sits beside the text
  let B = 0.4;    // clamp complete
  const SLOW = 0.12; // spin speed left once clamped
  // spin angle = integral of speed over scroll: 1 until A, easing linearly to SLOW at B
  const travel = (rel: number) => {
    if (rel <= A) return rel - A;
    const t = Math.min(rel, B) - A;
    let v = t - ((1 - SLOW) * t * t) / (2 * (B - A));
    if (rel > B) v += (rel - B) * SLOW;
    return v;
  };
  onScroll(df, (y, vh) => {
    const span = vh / 2 + half;
    // -1 (art below the screen) .. 0 (centred) .. 1 (above)
    const rel = Math.max(-1, Math.min(1, (y + vh / 2 - mid) / span));
    const a = prog(rel, -0.5, A);
    const e = 1 - a * a * (3 - 2 * a);
    const cl = prog(rel, A, B);
    const c = 1 - (1 - cl) * (1 - cl);
    const hot = 0.85 * c * (1 - prog(rel, 0.6, 0.95));
    const ang = travel(rel) * span * 0.5;
    const tl = tilt(e);
    const ry = tl.ry + rel * 6;
    if (persp) persp.style.transform = `translate3d(0,${f1(rel * -22)}px,0)`;
    if (stage) stage.style.transform = `rotateX(${f3(tl.rx)}deg) rotateY(${f3(ry)}deg)`;
    for (const l of layers) {
      const zz = layerZ(l.n, e, c) * d;
      l.el.style.transform = l.spin ? `translateZ(${f1(zz)}px) rotate(${f1(ang)}deg)` : `translateZ(${f1(zz)}px)`;
    }
    if (heat) heat.style.opacity = f3(hot);
    const tagOp = f3(prog(e, 0.12, 0.55));
    for (const g of tags) {
      const p = project(g.t.x, g.t.y, layerZ(g.t.layer, e, c), tl.rx, ry);
      g.el.style.translate = `${f1(p.x * d)}px ${f1(p.y * d)}px`;
      g.el.style.opacity = tagOp;
    }
    if (glow) glow.style.opacity = f3(0.45 + (1 - Math.abs(rel)) * 0.35 + hot * 0.2);
  }, () => {
    const art = df.querySelector('.art') ?? df;
    const r = art.getBoundingClientRect();
    mid = r.top + window.scrollY + r.height / 2;
    half = r.height / 2;
    d = persp?.offsetWidth || d;
    const wide = window.innerWidth >= 768;
    A = wide ? -0.04 : 0.08;
    B = wide ? 0.3 : 0.4;
  });
}

/* ---------- workshop band headline ---------- */
// The headline slides in from the right and settles on the page's left edge as the band rises
// into view, so it is never cut off at either side once it is readable.
const band = q('[data-band]');
const bandText = q('[data-band-text]');
if (band && bandText) {
  let top = 0;
  let dist = 160;
  onScroll(band, (y, vh) => {
    // 0 when the band's top meets the bottom of the screen, 1 when it is 45% up the screen
    const p = Math.min(1, Math.max(0, (y + vh - top) / (vh * 0.55)));
    const e = 1 - (1 - p) * (1 - p) * (1 - p);
    bandText.style.transform = `translate3d(${f1((1 - e) * dist)}px,0,0)`;
  }, () => {
    top = docTop(band);
    dist = window.innerWidth < 768 ? 64 : 180;
  });
}

/* ---------- featured photo ---------- */
const feat = q('[data-feat]');
const featImg = q('[data-feat-img]');
if (feat && featImg) {
  let mid = 0;
  let half = 1;
  onScroll(feat, (y, vh) => {
    const rel = Math.max(-1, Math.min(1, (mid - (y + vh / 2)) / (vh / 2 + half)));
    featImg.style.transform = `translate3d(0,${f1(rel * 20)}px,0) scale(1.14)`;
  }, () => {
    const r = feat.getBoundingClientRect();
    mid = r.top + window.scrollY + r.height / 2;
    half = r.height / 2;
  });
}

export {};
