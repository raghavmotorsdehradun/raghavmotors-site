/**
 * Sections rise in when they enter the viewport (handoff: opacity 0->1, translateY 24->0,
 * 600ms cubic-bezier(.2,.7,.2,1)). CSS in base.css; this only adds .is-in.
 * Reduced motion: CSS shows everything immediately; we still mark them so nothing stays hidden.
 */
const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
if (els.length) {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    els.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    );
    els.forEach((el) => io.observe(el));
  }
}
