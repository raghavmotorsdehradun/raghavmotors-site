/**
 * PostHog: how visitors use the public site, up to the moment they contact the shop (docs/analytics.md).
 *
 *   track('contact_opened', { channel: 'whatsapp', source: 'product' })
 *
 *  - Runs on the live hosts only. Anywhere else (localhost, workers.dev) it is off, unless the tab was opened
 *    with ?phtest=1: those events carry environment "test" and must be filtered out of every report.
 *  - ?notrack=1 switches it off for good on this browser (the shop's own phones, or a visitor who asks);
 *    ?notrack=0 switches it back on.
 *  - No cookies (localStorage), nobody is ever identified, no names, phones, emails, messages or locations.
 *    Every input is masked in replays, links lose everything but a few known parameters, and anything that
 *    looks like a phone number or an email is blanked in search words and on-screen text.
 *  - The library is our own bundled copy, fetched when the page is idle: no outside script runs on the site.
 *    Events that happen before it arrives wait in a queue. Nothing here may ever break or delay a page.
 *  - Never import this from src/admin.
 */
import { ARTICLES_HOST, SITE_HOST, isPreviewHost } from '../lib/config';

type Props = Record<string, unknown>;
type Client = { capture(event: string, props?: Props, opts?: { timestamp?: Date }): unknown };

const TOKEN = import.meta.env.PUBLIC_POSTHOG_PROJECT_TOKEN || '';
const HOST = import.meta.env.PUBLIC_POSTHOG_HOST || '';

function mode(): 'live' | 'test' | 'off' {
  if (!TOKEN || !HOST) return 'off';
  const sp = new URLSearchParams(location.search);
  try {
    if (sp.has('notrack')) {
      if (sp.get('notrack') === '0') localStorage.removeItem('rm-notrack');
      else localStorage.setItem('rm-notrack', '1');
    }
    if (localStorage.getItem('rm-notrack')) return 'off';
    if (sp.get('phtest') === '1') sessionStorage.setItem('rm-phtest', '1');
  } catch { return 'off'; } // no storage: a visitor could not be told apart from page to page
  const h = location.hostname.toLowerCase();
  if ((h === SITE_HOST || h === ARTICLES_HOST) && !isPreviewHost(h)) return 'live';
  return sessionStorage.getItem('rm-phtest') ? 'test' : 'off';
}
const MODE = mode();

/* ---------------- what may leave the page ---------------- */

/** The shop's own numbers may be shown in replays; any other phone number or email is blanked. */
const SHOP = /^(?:91)?(?:9719191710|7536013474|9368646889)$/;
export const redact = (s: string): string => s
  .replace(/[^\s@"'<>=&?]+@[^\s@"'<>&]+\.[^\s@"'<>&]{2,}/g, '[email]')
  .replace(/(?<![\dA-Za-z])(?:\+?91[\s-]?|0)?[6-9]\d(?:[\s-]?\d){8}(?![\dA-Za-z])/g, (m) => (SHOP.test(m.replace(/\D/g, '')) ? m : '[phone]'));

const KEEP = /^(q|page|sort|make|model|brand|fuel|cat|type|stock|utm_[a-z]+)$/;
/** Our own pages keep a few known parameters; other sites (wa.me message text, maps) lose theirs. */
export function cleanUrl(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.host !== location.host) return u.origin + u.pathname;
    const out = new URLSearchParams();
    u.searchParams.forEach((v, k) => { if (KEEP.test(k)) out.append(k, redact(v)); });
    const qs = out.toString();
    return u.origin + u.pathname + (qs ? `?${qs}` : '');
  } catch { return ''; }
}
/** Replays copy the page's own tags: links and labels there can repeat a search or a WhatsApp message. */
function cleanAttribute(name: string, value: string): string {
  if (typeof value !== 'string' || !/^(href|action|content|title|alt|value|placeholder|aria-label|data-.+)$/.test(name)) return value;
  return /^https?:/i.test(value) ? cleanUrl(value) : redact(value);
}

/** Every link is cleaned; words are redacted only where people's text can turn up (ids and part numbers must stay whole). */
function cleanProps(p: Props | undefined): void {
  if (!p) return;
  for (const [k, v] of Object.entries(p)) {
    if (typeof v === 'string') {
      if (/^https?:/i.test(v)) p[k] = cleanUrl(v);
      else if (/title|text|elements|keyword|search/i.test(k)) p[k] = redact(v);
    }
    else if (v && typeof v === 'object' && !Array.isArray(v)) cleanProps(v as Props);
  }
}

/* ---------------- page kinds and events ---------------- */

const path = () => location.pathname.replace(/\/+$/, '') || '/';
export const productRef = (): string | undefined => /^\/part\/([a-z0-9-]{1,120})$/.exec(path())?.[1];

function pageType(): string {
  const p = path();
  if (p === '/') return 'home';
  if (productRef()) return document.getElementById('pname') ? 'product' : 'not_found';
  if (/^\/(search|categories|category|cars|brands|car-battery)(\/|$)/.test(p)) return 'listing';
  if (/^\/(request|jump-start|workshops)$/.test(p)) return 'form';
  if (/^\/articles(\/|$)/.test(p) || location.hostname === ARTICLES_HOST) return 'guide';
  return 'other';
}

let client: Client | null = null;
const queue: [string, Props | undefined, Date][] = [];

export function track(event: string, props?: Props, at?: Date): void {
  if (MODE === 'off') return;
  try {
    if (client) client.capture(event, props, at ? { timestamp: at } : undefined);
    else if (queue.length < 50) queue.push([event, props, at ?? new Date()]);
  } catch { /* never let tracking break the page */ }
}

/** One page view, then the funnel step it stands for (in this order: a funnel reads them in time order). */
function pageViewed(): void {
  const at = Date.now();
  track('$pageview', undefined, new Date(at));
  const t = pageType();
  if (t === 'listing') track('listing_viewed', undefined, new Date(at + 1));
  if (t === 'product') track('product_viewed', { product_ref: productRef() }, new Date(at + 1));
}

async function load(): Promise<void> {
  const [{ default: posthog }] = await Promise.all([
    import('posthog-js/dist/module.no-external'),
    // side-effect file: puts the replay recorder where posthog-js looks for it
    import('posthog-js/dist/posthog-recorder'),
  ]);
  posthog.init(TOKEN, {
    api_host: HOST,
    defaults: '2026-08-30',
    disable_external_dependency_loading: true,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    respect_dnt: true,
    capture_pageview: false, // sent by pageViewed()
    capture_pageleave: true,
    capture_exceptions: false,
    capture_dead_clicks: false,
    disable_surveys: true,
    // No flags or experiments yet: drop these two with the first A/B test, and clean the first-visit URL the /flags
    // request carries. Never use advanced_disable_flags here: it also stops the project settings, so replay never starts.
    advanced_disable_feature_flags: true,
    advanced_disable_feature_flags_on_first_load: true,
    mask_all_element_attributes: true, // links can carry the visitor's message
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      maskTextFn: (text: string) => redact(text),
      maskAttributeFn: (name: string, value: string) => cleanAttribute(name, value),
      recordHeaders: false,
      recordBody: false,
      recordCrossOriginIframes: false,
      maskCapturedNetworkRequestFn: (r) => { if (r.name) r.name = cleanUrl(r.name); return r; },
    },
    before_send: (ev) => {
      if (!ev) return ev;
      if (ev.event !== '$snapshot') {
        cleanProps(ev.properties);
        cleanProps(ev.$set as Props | undefined);
        cleanProps(ev.$set_once as Props | undefined);
        ev.properties.page_type = pageType();
      }
      ev.properties.environment = MODE;
      return ev;
    },
  });
  client = posthog as unknown as Client;
  for (const [event, props, timestamp] of queue.splice(0)) client.capture(event, props, { timestamp });
}

if (MODE !== 'off') {
  pageViewed();
  addEventListener('pageshow', (e) => { if (e.persisted) pageViewed(); }); // Back to a page the browser kept
  const go = () => { load().catch(() => {}); };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2000 });
  else setTimeout(go, 300);
}
