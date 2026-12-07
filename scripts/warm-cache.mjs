#!/usr/bin/env node
/**
 * Optional cache warm-up after a deploy: requests the most important pages once, slowly, so the first real
 * visitor to each does not pay for a cold render. Plain node 22, no packages.
 *
 *   node scripts/warm-cache.mjs https://raghavmotors.in            (150 URLs, 2 requests a second)
 *   node scripts/warm-cache.mjs http://127.0.0.1:4415 --n 40 --rps 3
 *   node scripts/warm-cache.mjs https://raghavmotors.in --dry-run   (only lists what it would request)
 *
 * Options: --n <count> (default 150), --rps <per second> (default 2, at most 3), --include-other-hosts
 * (also request sitemap URLs on another host, e.g. the car guides sub-domain; default: skipped).
 *
 * What it does: reads /sitemap.xml and the sitemaps it lists, orders the URLs by importance (home,
 * categories, cars, brands, jump-start, services, delivery first, then the rest of the "pages" sitemap, categories, car
 * makes, then models, brands, guides, parts) and requests the first N one after another with an honest
 * User-Agent. It stops at the first 403 or 429 (the bot shield or Cloudflare saying "enough") and never retries
 * or works around it. The pace stays inside the shield's 240 page requests a minute per visitor
 * (src/lib/security/shield.ts RL_PAGE): 2 a second is 120 a minute, and the script refuses more than 3 a second.
 *
 * Honest limits: Cloudflare's Cache API is per data centre. The warm-up fills the cache of the location
 * your request reaches (the one nearest to where this script runs), not the whole world. It helps visitors in
 * India only when you run it from India. Running it is optional; the site also serves a slightly older copy
 * of a page while it re-renders after an admin save (see docs/caching.md), which a deploy cannot do.
 */

const UA = 'raghavmotors-cache-warmer/1.0 (+optional post-deploy warm-up; contact the shop)';
const TIMEOUT_MS = 20_000;

function args() {
  const a = process.argv.slice(2);
  const site = a.find((x) => !x.startsWith('--') && !/^\d+(\.\d+)?$/.test(x));
  const num = (flag, dflt) => { const i = a.indexOf(flag); return i >= 0 ? Number(a[i + 1]) : dflt; };
  return { site, n: num('--n', 150), rps: num('--rps', 2), dry: a.includes('--dry-run'), other: a.includes('--include-other-hosts') };
}

const { site, n, rps, dry, other } = args();
if (!site || !/^https?:\/\//.test(site) || !(n > 0) || !(rps > 0)) {
  console.error('Usage: node scripts/warm-cache.mjs <site url> [--n 150] [--rps 2] [--dry-run] [--include-other-hosts]');
  process.exit(2);
}
if (rps > 3) { console.error('--rps above 3 is refused: the bot shield allows 240 page requests a minute per visitor.'); process.exit(2); }
const base = new URL(site);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/xml,text/xml,*/*' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 403 || res.status === 429) throw Object.assign(new Error(`${res.status} on ${url}`), { stop: true, res });
  if (!res.ok) throw new Error(`${res.status} on ${url}`);
  return res.text();
}
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));

/** Importance rank: lower is requested earlier. */
const FIRST = ['/', '/categories', '/cars', '/brands', '/jump-start', '/services', '/delivery'];
function rank(path, sitemap) {
  const i = FIRST.indexOf(path);
  if (i >= 0) return i;
  const order = { pages: 100, categories: 200, cars: 300, brands: 400, articles: 500, parts: 600 };
  let r = order[sitemap] ?? 700;
  if (sitemap === 'cars' && path.split('/').filter(Boolean).length > 2) r += 50; // makes before models
  if (sitemap === 'categories' && path.split('/').filter(Boolean).length > 2) r += 50;
  return r;
}

async function collect() {
  const index = await fetchText(new URL('/sitemap.xml', base));
  const maps = locs(index).filter((u) => /sitemap-[a-z]+\.xml/.test(u));
  const seen = new Set();
  const rows = [];
  for (const m of FIRST) { seen.add(m); rows.push({ url: new URL(m, base), r: FIRST.indexOf(m) }); }
  for (const loc of maps) {
    const name = /sitemap-([a-z]+)\.xml/.exec(loc)[1];
    await sleep(1000 / rps);
    let xml;
    try { xml = await fetchText(new URL(new URL(loc).pathname, base)); } catch (e) { if (e.stop) throw e; console.error('skipped', loc, e.message); continue; }
    for (const u of locs(xml)) {
      const abs = new URL(u);
      const sameHost = abs.host === new URL(maps[0]).host;
      if (!sameHost && !other) continue;
      // The sitemaps list the live domain; request the same path on the site we were given (a local preview, say).
      const target = sameHost ? new URL(abs.pathname + abs.search, base) : abs;
      const key = target.href;
      if (seen.has(sameHost ? abs.pathname + abs.search : key)) continue;
      seen.add(sameHost ? abs.pathname + abs.search : key);
      rows.push({ url: target, r: rank(abs.pathname, name) });
    }
  }
  return rows.map((x, i) => ({ ...x, i })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.url);
}

const pct = (arr, p) => arr.length ? [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))] : 0;

let urls;
try {
  urls = (await collect()).slice(0, n);
} catch (e) {
  console.error(e.stop ? `Stopped: ${e.message} (Retry-After: ${e.res.headers.get('retry-after') ?? 'none'}). Not retrying.` : `Could not read the sitemaps: ${e.message}`);
  process.exit(1);
}
console.log(`${urls.length} URLs from ${base.origin}, ${rps} request(s) a second${dry ? ' (dry run)' : ''}`);
if (dry) { urls.forEach((u) => console.log(u.pathname + u.search)); process.exit(0); }

const times = [];
const byState = {};
let errors = 0, consecutiveErrors = 0, stoppedAt = null;
const t0 = Date.now();
for (const [i, url] of urls.entries()) {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await res.arrayBuffer();
    const ms = Date.now() - start;
    if (res.status === 403 || res.status === 429) {
      stoppedAt = `${res.status} on ${url.pathname} after ${i} requests (Retry-After: ${res.headers.get('retry-after') ?? 'none'})`;
      console.log(`${String(res.status).padEnd(4)} ${String(ms).padStart(6)} ms  ${url.pathname}   <-- stopping`);
      break;
    }
    const st = res.headers.get('x-edge-cache') || res.headers.get('cf-cache-status') || '-';
    byState[st] = (byState[st] || 0) + 1;
    times.push(ms);
    consecutiveErrors = 0;
    console.log(`${String(res.status).padEnd(4)} ${String(ms).padStart(6)} ms  ${st.padEnd(11)} ${url.pathname}${url.search}`);
  } catch (e) {
    errors++; consecutiveErrors++;
    console.log(`ERR  ${url.pathname}  ${e.name === 'TimeoutError' ? 'timeout' : e.message}`);
    if (consecutiveErrors >= 5) { stoppedAt = `5 errors in a row at ${url.pathname}`; break; }
  }
  await sleep(Math.max(0, 1000 / rps - (Date.now() - start)));
}
console.log(`\ndone in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${times.length} answered, ${errors} errors; ms median ${pct(times, 0.5)}, p90 ${pct(times, 0.9)}, max ${Math.max(0, ...times)}`);
console.log('cache states:', Object.entries(byState).map(([k, v]) => `${k} ${v}`).join(', ') || 'none');
if (stoppedAt) { console.log('STOPPED EARLY:', stoppedAt); process.exit(1); }
