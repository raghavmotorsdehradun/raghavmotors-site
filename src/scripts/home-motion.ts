/**
 * Home page scroll motion. Transform and opacity only, one passive scroll listener, one
 * requestAnimationFrame write per frame, no layout reads while scrolling (geometry is measured
 * once and on resize). Each effect runs only while its section is near the viewport
 * (IntersectionObserver). Numbers come from design-handoff.md (y = scrollY):
 *   rig    translateY(y*0.45) scale(1 + min(1, y/600)*0.25)   (disc + lime caliper drop and grow)
 *   disc   rotate(y*0.25deg) inside the rig (the caliper does not spin)
 *   glow   opacity 1 - min(1, y/600)*0.6
 *   text   translateY(y*-0.15) opacity max(0, 1 - y/380)
 *   photo  drifts +-20px against the scroll
 *   band   headline slides left up to -330px (mobile) while the band crosses the screen
 * prefers-reduced-motion: nothing is attached, the page is static and fully visible.
 */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);

const heroEl = q('[data-hero]');
const rig = q('[data-rig]');
const disc = q('[data-disc]');
const glow = q('[data-glow]');
const copy = q('[data-hero-copy]');
const band = q('[data-band]');
const bandText = q('[data-band-text]');
const feat = q('[data-feat]');
const featImg = q('[data-feat-img]');

function start() {
  let y = window.scrollY;
  let vh = window.innerHeight;
  let heroOn = true;
  let bandOn = false;
  let featOn = false;
  let queued = false;
  // cached geometry (document coordinates)
  let bandTop = 0;
  let bandRange = 0;
  let featMid = 0;
  let featHalf = 0;

  const measure = () => {
    vh = window.innerHeight;
    const sy = window.scrollY;
    if (band && bandText) {
      bandTop = band.getBoundingClientRect().top + sy;
      // distance the headline overflows its section, capped at the mobile 330px
      const over = Math.max(0, bandText.scrollWidth - bandText.clientWidth);
      bandRange = window.innerWidth < 768 ? Math.min(330, over) : over;
    }
    if (feat) {
      const r = feat.getBoundingClientRect();
      featMid = r.top + sy + r.height / 2;
      featHalf = r.height / 2;
    }
  };

  const frame = () => {
    queued = false;
    if (heroOn && rig && disc && glow && copy) {
      const p = Math.min(1, y / 600);
      rig.style.transform = `translate3d(0,${(y * 0.45).toFixed(1)}px,0) scale(${(1 + p * 0.25).toFixed(3)})`;
      disc.style.transform = `rotate(calc(var(--disc-rot) + ${(y * 0.25).toFixed(1)}deg))`;
      glow.style.opacity = (1 - p * 0.6).toFixed(2);
      copy.style.transform = `translate3d(0,${(y * -0.15).toFixed(1)}px,0)`;
      copy.style.opacity = Math.max(0, 1 - y / 380).toFixed(2);
    }
    if (bandOn && bandText) {
      const x = Math.min(bandRange, Math.max(0, (y + vh - bandTop) * 0.45));
      bandText.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    }
    if (featOn && featImg) {
      const rel = Math.max(-1, Math.min(1, (featMid - (y + vh / 2)) / (vh / 2 + featHalf)));
      featImg.style.transform = `translate3d(0,${(rel * 20).toFixed(1)}px,0) scale(1.14)`;
    }
  };
  const schedule = () => {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  };
  addEventListener('scroll', () => { y = window.scrollY; schedule(); }, { passive: true });
  addEventListener('resize', () => { measure(); y = window.scrollY; schedule(); }, { passive: true });

  measure();
  if ('IntersectionObserver' in window) {
    const watch = (el: Element | null, set: (on: boolean) => void) => {
      if (!el) return;
      new IntersectionObserver((es) => { for (const e of es) set(e.isIntersecting); schedule(); }, { rootMargin: '100px 0px' }).observe(el);
    };
    watch(heroEl, (on) => (heroOn = on));
    watch(band, (on) => (bandOn = on));
    watch(feat, (on) => (featOn = on));
  } else {
    heroOn = bandOn = featOn = true;
  }
  // fonts and late layout can move the cached positions
  document.fonts?.ready.then(() => { measure(); schedule(); });
  addEventListener('load', () => { measure(); schedule(); });
  schedule();
}

if (!reduceMotion.matches) start();
export {};
