/**
 * Navigation loader (markup and styles: src/components/NavLoader.astro).
 * Page-to-page transitions are separate (native View Transitions, src/styles/transitions.css).
 * This only covers slow navigations: after DELAY ms of waiting it adds html.is-navigating, which
 * shows a thin lime progress line and the logo spanner tightening a nut. Fast loads never show it.
 * It never traps the user (pointer-events none) and always lets go: on pageswap (the new page is
 * ready), pageshow / pagehide (bfcache), Escape, and a hard timeout.
 * Ignored: same-page anchors, new-tab / modified clicks, downloads, other origins (tel:, wa.me, ...),
 * non-page URLs (admin, api, img, files), and clicks or forms that a script already handled.
 */
const root = document.documentElement;
const box = document.querySelector<HTMLElement>('[data-nav-loader]');
const live = box?.querySelector<HTMLElement>('[data-nav-loader-live]') ?? null;
const DELAY = 150;
const MAX = 10000;
let showT = 0;
let maxT = 0;

function show() {
  root.classList.add('is-navigating');
  if (live) live.textContent = 'Loading page';
}
function hide() {
  clearTimeout(showT);
  clearTimeout(maxT);
  root.classList.remove('is-navigating');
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

if (box) {
  document.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-no-loader')) return;
    let u: URL;
    try { u = new URL(a.href, location.href); } catch { return; }
    if (!isPageNav(u)) return;
    // let every other handler run first: a script that took over the click cancels it
    setTimeout(() => { if (!e.defaultPrevented) start(); }, 0);
  });

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    const sub = (e as SubmitEvent).submitter as HTMLButtonElement | null;
    if ((sub?.formTarget || f.target) === '_blank' || f.method.toLowerCase() === 'dialog') return;
    let u: URL;
    try { u = new URL(sub?.formAction || f.action, location.href); } catch { return; }
    if (u.origin !== location.origin || NOT_PAGE.test(u.pathname)) return;
    setTimeout(() => { if (!e.defaultPrevented) start(); }, 0);
  });

  // Let go the moment the old page is about to be replaced, or when it comes back from the bfcache.
  addEventListener('pageswap', () => {
    hide();
    // an open menu or search overlay must not be frozen into the outgoing transition snapshot
    const menu = document.querySelector<HTMLDetailsElement>('[data-menu]');
    if (menu?.open) menu.open = false;
    const dlg = document.querySelector<HTMLDialogElement>('[data-search-dialog]');
    if (dlg?.open) dlg.close();
  });
  addEventListener('pageshow', hide);
  addEventListener('pagehide', hide);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); }); // Esc stops a load in the browser
}
