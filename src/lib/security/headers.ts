/**
 * Security response headers for everything the Worker renders (pages, APIs, redirects, 404s).
 * Called from src/middleware.ts. Files served straight from dist/ (the prerendered /admin pages,
 * /_astro, fonts, photos) never reach the Worker: public/_headers gives them the same policy, so
 * when this list changes, change the "/*" block there too. Two differences on purpose: the
 * visitor counter and PostHog below are allowed on public pages only, never in the admin.
 *
 * CSP notes
 *  - script-src keeps 'unsafe-inline': Astro inlines small module scripts into every page and the
 *    pages are cached at the edge, so per-request nonces are not possible and build hashes would
 *    need Astro's CSP feature. Everything else is locked down: no foreign script hosts except
 *    Turnstile and the visitor counter, no plugins, no <base> tricks, no framing, forms post only to this site, and
 *    fetch/XHR may reach only this site, Supabase, Turnstile and PostHog (stolen data has nowhere else to go).
 *  - PostHog (garv, 30 Dec 2026; src/scripts/analytics.ts): our own bundled copy, so no script host is added;
 *    it may only send to its ingestion hosts, and only from public pages.
 *  - Visitor counter (garv, 28 Dec 2026): Cloudflare Web Analytics adds its script to every page at the
 *    edge. Only that script's own folder is allowed; it reports to this site's /cdn-cgi/rum ('self').
 *  - 'wasm-unsafe-eval' lets the admin's photo tools (WebP encoder, cut-out model) compile WASM.
 *    It allows WebAssembly only, not eval().
 *  - Supabase: *.supabase.co covers the project URL (REST, Auth, Storage). A custom Supabase
 *    domain set in PUBLIC_SUPABASE_URL is added automatically here (add it to _headers by hand).
 */
import { SUPABASE_URL } from '../config';
import { IMG_BASE } from '../img';

const TURNSTILE = 'https://challenges.cloudflare.com';
const SUPABASE = 'https://*.supabase.co';
const VISITOR_COUNTER = 'https://static.cloudflareinsights.com/beacon.min.js/';

function extraSupabaseOrigin(): string {
  try {
    const u = new URL(SUPABASE_URL);
    return u.protocol === 'https:' && !u.hostname.endsWith('.supabase.co') ? ` ${u.origin}` : '';
  } catch {
    return '';
  }
}
const SUPA = SUPABASE + extraSupabaseOrigin();

/** The image CDN (PUBLIC_IMG_BASE, src/lib/img.ts). public/_headers lists the same origin. */
function imgOrigin(): string {
  try { return IMG_BASE ? ` ${new URL(IMG_BASE).origin}` : ''; } catch { return ''; }
}

/** PostHog's event host and its config host (us.i.posthog.com -> us-assets.i.posthog.com). */
function posthogOrigins(): string {
  try {
    const u = new URL(import.meta.env.PUBLIC_POSTHOG_HOST || '');
    return ` ${u.origin} ${u.origin.replace(/\/\/(us|eu)\.i\./, '//$1-assets.i.')}`;
  } catch { return ''; }
}

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${TURNSTILE} ${VISITOR_COUNTER}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPA}${imgOrigin()}`,
  "font-src 'self'",
  `connect-src 'self' data: blob: ${SUPA} wss://*.supabase.co ${TURNSTILE}${posthogOrigins()}`,
  `frame-src ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Browser features the site never uses are switched off; location is for the jump-start form. */
export const PERMISSIONS_POLICY = [
  'camera=()', 'microphone=()', 'geolocation=(self)', 'payment=()', 'usb=()', 'serial=()', 'hid=()',
  'midi=()', 'magnetometer=()', 'gyroscope=()', 'accelerometer=()', 'display-capture=()',
  'browsing-topics=()',
].join(', ');

/** Header name -> value, in one place so the static _headers file can be checked against it. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': PERMISSIONS_POLICY,
  'Cross-Origin-Opener-Policy': 'same-origin',
  // One year, this host only (no includeSubDomains / preload: those are a decision for the real
  // domain once every subdomain is HTTPS). Browsers ignore it on plain http (localhost).
  'Strict-Transport-Security': 'max-age=31536000',
};

/**
 * Adds the security headers. A response that already carries its own CSP (for example /img
 * serving an SVG with a sandbox policy) keeps it.
 */
export function securityHeaders(h: Headers): void {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (k === 'Content-Security-Policy' && h.has(k)) continue;
    h.set(k, v);
  }
}
