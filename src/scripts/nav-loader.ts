/**
 * Navigation loader. The page transition itself is native CSS (motion.css, cross-document View
 * Transitions). This only covers slow navigations: after 150 ms of waiting it shows a thin lime
 * progress line at the top and a dim veil with the logo spanner tightening a nut. Fast loads never
 * show it. It never traps the user (pointer-events none) and always lets go: on pageshow / pagehide
 * (bfcache), pageswap (the new page is ready), Escape, a new click, and a hard timeout.
 * Ignored: same-page anchors, new-tab / modified clicks, downloads, other origins (tel:, wa.me, ...),
 * non-page URLs, and forms or clicks that a script already handled.
 */
const root = document.documentElement;
const DELAY = 150;
const MAX = 8000;
let showT = 0;
let maxT = 0;
let built = false;
let live: HTMLElement | null = null;

// The spanner is the lime part of the Raghav Motors mark; the nut sits in its ring head (the pivot).
const SPANNER_PATH =
  'M-16.59 14.48C-18.03 18.57-21.92 21.5-26.5 21.5C-29.9 21.5-32.93 19.88-34.84 17.37L-25.56 15.4C-23.13 14.88-21.58 12.5-22.1 10.06C-22.62 7.63-25 6.08-27.44 6.6L-36.72 8.57C-35.62 3.94-31.46 0.5-26.5 0.5C-21.92 0.5-18.03 3.43-16.59 7.52Q0.23 8.59 17.05 7.49C18.47 3.65 22.17 0.92 26.5 0.92C32.07 0.92 36.58 5.43 36.58 11C36.58 16.57 32.07 21.08 26.5 21.08C22.17 21.08 18.47 18.35 17.05 14.51Q0.23 13.41-16.59 14.48ZM32.38 11 31.59 9.64V8.06L30.23 7.27L29.44 5.91H27.86L26.5 5.12L25.14 5.91H23.56L22.77 7.27L21.41 8.06V9.64L20.62 11L21.41 12.36V13.94L22.77 14.73L23.56 16.09H25.14L26.5 16.88L27.86 16.09H29.44L30.23 14.73L31.59 13.94V12.36Z';

function build() {
  if (built) return;
  built = true;
  const bar = document.createElement('div');
  bar.className = 'nav-progress';
  bar.setAttribute('aria-hidden', 'true');
  const box = document.createElement('div');
  box.className = 'nav-loader';
  box.setAttribute('role', 'status');
  box.innerHTML =
    '<svg class="nl-mark" viewBox="0 0 80 72" aria-hidden="true" focusable="false"><g transform="translate(66 36)">' +
    '<path class="nl-track" d="M-45.6 30.8A55 55 0 0 1-45.6-30.8"/>' +
    `<g class="nl-arm"><path transform="translate(-26.5 -11)" d="${SPANNER_PATH}"/></g>` +
    '<path class="nl-nut" d="M5.6 0 2.8 4.85-2.8 4.85-5.6 0-2.8-4.85 2.8-4.85Z"/>' +
    '<circle class="nl-nut-hole" r="1.5"/></g></svg><span class="sr-only"></span>';
  live = box.querySelector('.sr-only');
  document.body.append(bar, box);
}
function show() {
  build();
  root.classList.add('is-navigating');
  if (live) live.textContent = 'Loading page';
}
function hide() {
  clearTimeout(showT);
  clearTimeout(maxT);
  if (root.classList.contains('is-navigating')) root.classList.remove('is-navigating');
  if (live) live.textContent = '';
}
function start() {
  hide();
  showT = window.setTimeout(show, DELAY);
  maxT = window.setTimeout(hide, MAX);
}

const NOT_PAGE = /^\/(admin|api|img)(\/|$)|\.(xml|txt|pdf|csv|json|png|jpe?g|webp|svg|zip)$/i;
function isPageNav(u: URL): boolean {
  if (u.origin !== location.origin || NOT_PAGE.test(u.pathname)) return false;
  return u.pathname !== location.pathname || u.search !== location.search; // hash-only = same page
}

document.addEventListener('click', (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-tap') || a.hasAttribute('data-no-loader')) return;
  let u: URL;
  try { u = new URL(a.href, location.href); } catch { return; }
  if (!isPageNav(u)) return;
  // let every other handler run first: a script that took over the click cancels it
  setTimeout(() => { if (!e.defaultPrevented) start(); }, 0);
});

document.addEventListener('submit', (e) => {
  const f = e.target as HTMLFormElement;
  const sub = (e as SubmitEvent).submitter as HTMLButtonElement | null;
  if (!(f instanceof HTMLFormElement) || (sub?.formTarget || f.target) === '_blank') return;
  let u: URL;
  try { u = new URL(sub?.formAction || f.action, location.href); } catch { return; }
  if (u.origin !== location.origin || NOT_PAGE.test(u.pathname)) return;
  setTimeout(() => { if (!e.defaultPrevented) start(); }, 0);
});

// Let go of everything the moment the old page is about to be replaced, or restored from the bfcache.
addEventListener('pageswap', () => {
  hide();
  // an open menu or search overlay must not be frozen into the outgoing snapshot
  const menu = document.querySelector<HTMLDetailsElement>('[data-menu]');
  if (menu?.open) menu.open = false;
  const dlg = document.querySelector<HTMLDialogElement>('[data-search-dialog]');
  if (dlg?.open) dlg.close();
});
addEventListener('pageshow', hide);
addEventListener('pagehide', hide);
addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); }); // Esc stops a load in the browser
