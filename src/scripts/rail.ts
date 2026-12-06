export {};
/**
 * Home shelves (components/home/Rail.astro): previous / next buttons at the ends of the scroll-snap rows.
 * Next shows while there is more to the right, back once the row has moved. Nothing scrolls by itself.
 */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll<HTMLElement>('[data-rail]').forEach((rail) => {
  const track = rail.querySelector<HTMLElement>('[data-rail-track]');
  const prev = rail.querySelector<HTMLButtonElement>('[data-rail-prev]');
  const next = rail.querySelector<HTMLButtonElement>('[data-rail-next]');
  if (!track || !prev || !next) return;

  let raf = 0;
  const update = () => {
    raf = 0;
    const max = track.scrollWidth - track.clientWidth;
    // keep focus on the row when the pressed button disappears at its end
    const hidePrev = track.scrollLeft <= 2;
    const hideNext = max <= 2 || track.scrollLeft >= max - 2;
    if (hidePrev && document.activeElement === prev && !hideNext) next.focus();
    if (hideNext && document.activeElement === next && !hidePrev) prev.focus();
    prev.hidden = hidePrev;
    next.hidden = hideNext;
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
