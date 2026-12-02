/**
 * Cloudflare Turnstile, browser side (docs/spam-protection.md).
 *
 *   warmTurnstile()              call when a form gets focus or the lead sheet opens: loads the script
 *                                (never on page load) and starts ONE invisible check in the background.
 *   takeTurnstileToken()         the finished token right now, or null. Synchronous, so a keepalive
 *                                save can start in the very tap that opens WhatsApp.
 *   getTurnstileToken(ms=2500)   the token, waiting at most ms for it; null when the site key is not set,
 *                                the script is blocked, the check failed or it was too slow.
 *
 * Tokens are single use: taking one starts a fresh check for the next save. The widget uses
 * appearance "interaction-only", so normally nothing is ever shown; if Cloudflare really needs a
 * tick it appears in the bottom-right corner. NOTHING here can stop or delay WhatsApp: every path
 * ends in a token or null, and callers go on either way.
 */
const SITE_KEY: string = (import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined) || '';
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Tokens live 300 s at Cloudflare; drop ours a minute early. */
const MAX_AGE_MS = 240_000;

interface TurnstileApi {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  reset(id?: string): void;
  remove(id?: string): void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let scriptState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
let widgetId: string | null = null;
let token: { value: string; at: number } | null = null;
let waiters: Array<(t: string | null) => void> = [];

export const turnstileConfigured = (): boolean => SITE_KEY.length > 0;

const fresh = () => (token && Date.now() - token.at < MAX_AGE_MS ? token.value : null);

function settle(t: string | null) {
  const w = waiters;
  waiters = [];
  for (const f of w) f(t);
}

function container(): HTMLElement {
  let el = document.getElementById('rm-turnstile');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rm-turnstile';
    // Collapsed in interaction-only mode; if a tick is needed it shows here, clear of the page content.
    el.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483000;max-width:calc(100vw - 24px)';
    document.body.appendChild(el);
  }
  return el;
}

function render() {
  if (!window.turnstile || widgetId !== null) return;
  try {
    widgetId = window.turnstile.render(container(), {
      sitekey: SITE_KEY,
      appearance: 'interaction-only',
      size: 'flexible',
      retry: 'auto',
      'refresh-expired': 'auto',
      callback: (t: string) => {
        token = { value: t, at: Date.now() };
        settle(t);
      },
      'expired-callback': () => { token = null; },
      'error-callback': () => {
        token = null;
        settle(null);
        return true; // handled: no console error spam
      },
    });
  } catch {
    scriptState = 'failed';
    settle(null);
  }
}

/** Load the script (once) and start a check. Safe to call many times. */
export function warmTurnstile(): void {
  if (!SITE_KEY || typeof document === 'undefined') return;
  if (scriptState === 'failed' || fresh()) return;
  if (scriptState === 'ready') {
    // A second check only when none is running (the last token was used or expired).
    if (widgetId !== null && !token) {
      try { window.turnstile?.reset(widgetId); } catch { /* ignore */ }
    }
    return;
  }
  if (scriptState === 'loading') return;
  scriptState = 'loading';
  const s = document.createElement('script');
  s.src = SRC;
  s.async = true;
  s.defer = true;
  s.onload = () => { scriptState = 'ready'; render(); };
  s.onerror = () => { scriptState = 'failed'; settle(null); };
  document.head.appendChild(s);
}

/** Use the finished token now (single use), or null. Starts the next check. */
export function takeTurnstileToken(): string | null {
  const t = fresh();
  if (!t) return null;
  token = null;
  if (widgetId !== null) {
    try { window.turnstile?.reset(widgetId); } catch { /* ignore */ }
  }
  return t;
}

export async function getTurnstileToken(timeoutMs = 2500): Promise<string | null> {
  if (!SITE_KEY || typeof document === 'undefined') return null;
  const ready = takeTurnstileToken();
  if (ready) return ready;
  if (scriptState === 'failed') return null;
  warmTurnstile();
  const got = await new Promise<string | null>((resolve) => {
    const timer = setTimeout(() => {
      waiters = waiters.filter((w) => w !== done);
      resolve(null);
    }, timeoutMs);
    const done = (t: string | null) => { clearTimeout(timer); resolve(t); };
    waiters.push(done);
  });
  return got ? takeTurnstileToken() ?? got : null;
}
