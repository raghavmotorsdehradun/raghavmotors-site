/**
 * Google reviews row: a native horizontal scroller that drifts slowly while it is on screen.
 * The list is cloned (aria-hidden copies) so the drift loops without a jump.
 * Any touch, hover, wheel, key or focus stops the drift for good, so the person is in charge.
 * prefers-reduced-motion: no drift, no clone; it is just a swipeable row.
 */
const SPEED = 28; // px per second

function init(row: HTMLElement) {
  if (row.dataset.grvReady) return;
  row.dataset.grvReady = '1';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const list = row.querySelector<HTMLElement>('.grv-list');
  if (!list || list.children.length < 2) return;

  const originals = Array.from(list.children) as HTMLElement[];
  const addSet = () => {
    for (const li of originals) {
      const c = li.cloneNode(true) as HTMLElement;
      c.setAttribute('aria-hidden', 'true');
      c.dataset.clone = '1';
      list.appendChild(c);
    }
  };
  addSet();
  // distance from the first original card to its clone = one full loop
  const first = originals[0] as HTMLElement;
  const loop = () => (list.children[originals.length] as HTMLElement).offsetLeft - first.offsetLeft;

  // with few reviews on a wide screen, add sets until a full loop fits past the visible width
  for (let i = 0; i < 6 && list.scrollWidth < loop() + row.clientWidth + 40; i++) addSet();

  let visible = false;
  let stopped = false;
  let raf = 0;
  let last = 0;
  let pos = row.scrollLeft;

  const frame = (t: number) => {
    raf = 0;
    if (stopped || !visible) return;
    const dt = last ? Math.min(64, t - last) : 16;
    last = t;
    pos += (SPEED * dt) / 1000;
    const L = loop();
    if (L > 0 && pos >= L) pos -= L;
    row.scrollLeft = pos;
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (stopped || raf) return;
    row.classList.add('is-drifting');
    last = 0;
    pos = row.scrollLeft;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    row.classList.remove('is-drifting');
  };

  for (const ev of ['pointerdown', 'pointerenter', 'wheel', 'keydown', 'focusin', 'touchstart']) {
    row.addEventListener(ev, stop, { passive: true, once: true });
  }
  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false;
    if (visible) start();
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }, { threshold: 0.2 }).observe(row);
}

function boot() {
  document.querySelectorAll<HTMLElement>('[data-grv]').forEach(init);
}
boot();
document.addEventListener('astro:page-load', boot);
