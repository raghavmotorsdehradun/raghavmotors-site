/**
 * Google reviews ticker: the review cards glide sideways in a seamless loop, all the time,
 * on every page that shows them (home band and contact page).
 *
 * How it moves: the list is translated with transform only (GPU, subpixel smooth on iPhone
 * Safari and low-end Android), driven by one requestAnimationFrame loop that runs only while
 * the row is on screen and the tab is visible. The cards are cloned (aria-hidden copies) so the
 * loop never jumps.
 *
 * The person is always in charge:
 * - it keeps moving under a hovering mouse and while the page is scrolled past it (owner);
 * - a deliberate tap or click on a card stops it; another tap starts it again;
 *   an open "Read more" card and keyboard focus also hold it;
 * - a finger or mouse drag moves it by hand (with a short glide), then it carries on;
 * - arrow keys step one card when the row has focus.
 * prefers-reduced-motion: no ticker, no clones; it stays a plain swipeable row.
 */
const SPEED = 55; // px per second
const RESUME_MS = 600; // after a drag or key step
const DRAG_SLOP = 6; // px before a press counts as a drag (so taps on "Read more" still work)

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
      c.querySelectorAll('button').forEach((b) => { b.tabIndex = -1; });
      list.appendChild(c);
    }
  };
  row.classList.add('is-ticker');
  row.scrollLeft = 0;
  addSet();

  // one loop = distance from the first card to its first clone
  let L = 0;
  const measure = () => {
    L = (list.children[originals.length] as HTMLElement).offsetLeft - originals[0]!.offsetLeft;
  };
  measure();
  // few reviews on a wide screen: add sets until a full loop plus the visible width is covered
  for (let i = 0; i < 6 && list.scrollWidth < L + row.clientWidth + 40; i++) addSet();

  let pos = 0; // px travelled, kept in [0, L)
  const wrap = () => {
    if (L <= 0) return;
    pos %= L;
    if (pos < 0) pos += L;
  };
  const paint = () => { list.style.transform = `translate3d(${-pos}px,0,0)`; };

  let visible = false;
  let held = false; // stopped by a deliberate tap
  let manual = false; // stopped with the Pause button
  let focus = false;
  let dragging = false;
  let holdUntil = 0;
  let velocity = 0; // px/ms, the glide after a drag
  let raf = 0;
  let last = 0;

  const openCard = () => !!list.querySelector('.grv-card.is-open');
  const paused = () => manual || held || focus || dragging || openCard();

  const frame = (t: number) => {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = last ? Math.min(64, t - last) : 16;
    last = t;
    if (!dragging) {
      if (Math.abs(velocity) > 0.01) {
        pos -= velocity * dt;
        velocity *= Math.pow(0.94, dt / 16);
      } else if (!paused() && t >= holdUntil) {
        pos += (SPEED * dt) / 1000;
      }
      wrap();
      paint();
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (raf || !visible) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const halt = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };


  // drag by finger or mouse; vertical page scrolling stays native (touch-action: pan-y)
  let startX = 0;
  let startY = 0;
  let startPos = 0;
  let lastX = 0;
  let lastT = 0;
  let pressed = false;
  let moved = false;
  let pid = -1;
  row.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pressed = true;
    moved = false;
    pid = e.pointerId;
    startX = lastX = e.clientX;
    startY = e.clientY;
    startPos = pos;
    lastT = e.timeStamp;
    velocity = 0;
    holdUntil = Number.POSITIVE_INFINITY; // hold still only while pressed, so a tap lands where aimed
  });
  row.addEventListener('pointermove', (e) => {
    if (!pressed || e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < DRAG_SLOP) return;
      if (Math.abs(e.clientY - startY) > Math.abs(dx)) { pressed = false; holdUntil = 0; return; }
      moved = true;
      dragging = true;
      row.classList.add('is-dragging');
      try { row.setPointerCapture(pid); } catch { /* ignore */ }
    }
    const dt = Math.max(1, e.timeStamp - lastT);
    velocity = velocity * 0.6 + ((e.clientX - lastX) / dt) * 0.4;
    lastX = e.clientX;
    lastT = e.timeStamp;
    pos = startPos - dx;
    wrap();
    paint();
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pressed = false;
    if (dragging) {
      dragging = false;
      row.classList.remove('is-dragging');
      velocity = Math.max(-3, Math.min(3, velocity));
      if (e.type === 'pointercancel' || e.timeStamp - lastT > 80) velocity = 0;
    }
    holdUntil = moved ? performance.now() + RESUME_MS : 0;
  };
  row.addEventListener('pointerup', release);
  row.addEventListener('pointercancel', release);
  // a drag must not also count as a tap on "Read more"
  row.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  // a deliberate tap on a card (not on its buttons or links) stops it; tap again to restart
  row.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('button, a') || !t.closest('.grv-card')) return;
    held = !held;
    row.classList.toggle('is-held', held);
  });

  // keyboard: focus pauses; a focused "Read more" is brought into view; arrows step a card
  row.addEventListener('focusin', (e) => {
    // keyboard focus only (a tap or click also focuses; that must not stop it or move it)
    const el = e.target as HTMLElement;
    if (!el.matches(':focus-visible')) return;
    focus = true;
    const card = el.closest<HTMLElement>('.grv-card');
    const r = card?.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    if (card && r && !card.dataset.clone && (r.left < box.left || r.right > box.right)) {
      pos = card.offsetLeft - originals[0]!.offsetLeft;
      wrap();
      paint();
    }
  });
  row.addEventListener('focusout', (e) => { if (!row.contains(e.relatedTarget as Node)) focus = false; });
  row.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const step = (originals[1]?.offsetLeft ?? 0) - originals[0]!.offsetLeft || 300;
    pos += e.key === 'ArrowRight' ? step : -step;
    wrap();
    paint();
    holdUntil = performance.now() + RESUME_MS;
  });

  // visible Pause / Play button (WCAG 2.2.2): only exists while the row is moving
  const pauseBtn = row.closest('.grv')?.querySelector<HTMLButtonElement>('[data-grv-pause]');
  if (pauseBtn) {
    pauseBtn.hidden = false;
    pauseBtn.addEventListener('click', () => {
      manual = !manual;
      velocity = 0;
      pauseBtn.toggleAttribute('data-paused', manual);
      pauseBtn.setAttribute('aria-label', manual ? 'Play reviews' : 'Pause reviews');
    });
  }

  // re-measure when the layout changes (rotation, font swap, an opened card)
  let rz = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => { measure(); wrap(); paint(); });
  }).observe(list);

  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false;
    if (visible) run();
    else halt();
  }, { rootMargin: '100px 0px' }).observe(row);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else run(); });
}

/** Long reviews are clamped; show "Read more" only on cards that are cut. */
function initMore(row: HTMLElement) {
  if (row.dataset.grvMore) return;
  row.dataset.grvMore = '1';
  row.querySelectorAll<HTMLElement>('.grv-card').forEach((card) => {
    const p = card.querySelector<HTMLElement>('[data-clamp] p');
    const btn = card.querySelector<HTMLButtonElement>('[data-more]');
    if (!p || !btn) return;
    if (p.scrollHeight - p.clientHeight > 2) btn.hidden = false;
  });
  row.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-more]');
    if (!btn) return;
    const card = btn.closest('.grv-card');
    const open = !card?.classList.contains('is-open');
    card?.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Show less' : 'Read more';
    btn.setAttribute('aria-label', `${open ? 'Show less of' : 'Read more of'} ${btn.dataset.name ?? 'this'}'s review`);
  });
}

/**
 * Set a row up only when it comes within 200 px of the viewport: the clones and the
 * "Read more" measuring are a long task on a cheap phone (about 115 ms at 4x CPU throttle on the
 * home page), and the reviews sit far below the first screen. Without IntersectionObserver: now.
 */
let near: IntersectionObserver | null = null;
function setUp(row: HTMLElement) {
  initMore(row);
  init(row);
}
function boot() {
  const rows = document.querySelectorAll<HTMLElement>('[data-grv]');
  if (!('IntersectionObserver' in window)) { rows.forEach(setUp); return; }
  near ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near?.unobserve(e.target);
      setUp(e.target as HTMLElement);
    }
  }, { rootMargin: '0px 0px 200px 0px' });
  rows.forEach((row) => { if (!row.dataset.grvReady) near!.observe(row); });
}
boot();
document.addEventListener('astro:page-load', boot);
