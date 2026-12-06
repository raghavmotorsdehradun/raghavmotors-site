export {};
/**
 * Home shelves (components/home/Rail.astro): previous / next buttons for the scroll-snap rows on wide
 * screens. The buttons show only when the row overflows, and each one goes dark at its end. Phones
 * just swipe. Nothing scrolls by itself.
 */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll<HTMLElement>('[data-rail]').forEach((rail) => {
  const track = rail.querySelector<HTMLElement>('[data-rail-track]');
  const btns = rail.querySelector<HTMLElement>('[data-rail-btns]');
  const prev = rail.querySelector<HTMLButtonElement>('[data-rail-prev]');
  const next = rail.querySelector<HTMLButtonElement>('[data-rail-next]');
  if (!track || !btns || !prev || !next) return;

  let raf = 0;
  const update = () => {
    raf = 0;
    const max = track.scrollWidth - track.clientWidth;
    btns.hidden = max <= 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max - 2;
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };

  const step = (dir: 1 | -1) => {
    const first = track.querySelector<HTMLElement>(':scope > li');
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const tile = first ? first.getBoundingClientRect().width + gap : track.clientWidth;
    // whole tiles only, so the row always stops on a tile edge
    const n = Math.max(1, Math.floor((track.clientWidth + gap) / tile) - 1);
    track.scrollBy({ left: dir * n * tile, behavior: reduce.matches ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', queue, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(queue).observe(track);
  else addEventListener('resize', queue);
  update();
});
