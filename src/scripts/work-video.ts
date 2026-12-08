/**
 * "See us at work" looped video (components/home/Instagram.astro, only when WORK_VIDEO is set).
 * Plays the muted loop only while at least 40% of it is on screen and pauses it when it leaves. Not started by
 * itself under prefers-reduced-motion or Save-Data (poster plus a play button; a tap on the button plays it, and it
 * still pauses off screen). The button toggles play and pause; a pause by the visitor stays until they press play.
 * No third-party player. Does nothing on pages without the video.
 */
(() => {
  const root = document.querySelector<HTMLElement>('[data-wk]');
  const video = root?.querySelector<HTMLVideoElement>('[data-wk-video]');
  const btn = root?.querySelector<HTMLButtonElement>('[data-wk-toggle]');
  if (root && video && btn) {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!conn?.saveData;
    let wanted = !calm;      // the visitor (or the default) wants it playing while visible
    let visible = false;
    const sync = () => {
      const playing = !video.paused;
      root.dataset.state = playing ? 'playing' : 'paused';
      btn.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    };
    const update = () => {
      if (wanted && visible) { video.preload = 'auto'; void video.play().catch(() => { /* blocked: the button stays */ }); }
      else if (!video.paused) video.pause();
    };
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    btn.addEventListener('click', () => { wanted = video.paused; if (wanted) visible = true; update(); sync(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { if (!e) return; visible = e.isIntersecting; update(); }, { threshold: 0.4 }).observe(root);
    }
    sync();
  }
})();
