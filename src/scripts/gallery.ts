/** Product gallery: counter, line indicators, keyboard arrows. Swipe is plain CSS scroll-snap. */
export {}; // module scope: keeps `reduce` out of the global namespace
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll<HTMLElement>('[data-gallery]').forEach((g) => {
  const track = g.querySelector<HTMLElement>('[data-track]');
  const dots = [...g.querySelectorAll<HTMLElement>('[data-dot]')];
  const now = g.querySelector<HTMLElement>('[data-now]');
  if (!track || dots.length < 2) return;
  const n = dots.length;
  let cur = 0;
  let raf = 0;

  const show = (i: number) => {
    if (i === cur) return;
    cur = i;
    dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    if (now) now.textContent = String(i + 1);
  };
  const go = (i: number) => {
    const k = Math.max(0, Math.min(n - 1, i));
    track.scrollTo({ left: k * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  };

  track.addEventListener(
    'scroll',
    () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => show(Math.round(track.scrollLeft / (track.clientWidth || 1))));
    },
    { passive: true },
  );
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(n - 1); }
  });
});
