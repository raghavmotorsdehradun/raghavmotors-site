/**
 * Free-plan guard, run after `astro build` (npm run build). Checked against Cloudflare's published
 * Workers Free limits (developers.cloudflare.com/workers/platform/limits, read 7 Dec 2026):
 *  - static assets: 20,000 files per Worker version, 25 MiB per file;
 *  - Worker code: 64 MiB uncompressed (there is no compressed limit any more);
 *  - Worker startup: the global scope must run within 1 s. Ours is mostly building the bundled
 *    catalogue index (src/worker.ts), which grows with the catalogue.
 * Going over a hard limit makes the deploy fail with a less clear message, so this stops the build
 * first and says which limit was hit. Warns at 90%.
 *
 * Also warns about any top-level folder in public/ that has no Cache-Control rule in public/_headers:
 * such files are revalidated by phones on every page view (they default to max-age=0), which is a
 * wasted round trip on each visit (found 7 Dec 2026 for /cat-art, /makes, /instagram).
 *
 * Product photos are the files that grow (two WebP per photo in public/catalogue-img); when the count
 * gets close, move them to R2 (go-live plan: img.<domain>) instead of raising anything here.
 */
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'dist';
const WORKER = join(DIST, '_worker.js');
const MAX_FILES = 20_000;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_WORKER = 64 * 1024 * 1024;
// Measured here in Node (same V8 as workerd). Cloudflare's machines are slower than a laptop and the
// 1 s limit covers the whole global scope, so warn well before it. 7 Dec 2026: ~160 ms locally.
const STARTUP_WARN_MS = 450;

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const all = walk(DIST);
const worker = all.filter((p) => p.startsWith(WORKER + '/') || p === WORKER);
// .assetsignore keeps the Worker's own code out of the static assets
const assets = all.filter((p) => !worker.includes(p) && !p.endsWith('.assetsignore'));
const big = assets.filter((p) => statSync(p).size > MAX_FILE);
const workerBytes = worker.filter((p) => /\.(m?js|wasm|json)$/.test(p)).reduce((s, p) => s + statSync(p).size, 0);
const photos = assets.filter((p) => p.startsWith(join(DIST, 'catalogue-img'))).length;

// Startup: time loading the catalogue chunk (the bulk of the Worker's global scope).
let startupMs = null;
const chunks = join(WORKER, 'chunks');
const cat = existsSync(chunks) ? readdirSync(chunks).find((f) => /^catalogue_[\w-]+\.mjs$/.test(f)) : null;
if (cat) {
  try {
    const t = performance.now();
    await import(pathToFileURL(resolve(chunks, cat)).href);
    startupMs = Math.round(performance.now() - t);
  } catch (e) {
    console.warn(`[free-plan] could not time the catalogue load (${e instanceof Error ? e.message : e}); skipped.`);
  }
}

// public/ folders without a Cache-Control rule in public/_headers
const headers = existsSync('public/_headers') ? readFileSync('public/_headers', 'utf8') : '';
const ruled = new Set();
let path = null;
for (const line of headers.split('\n')) {
  if (/^\/\S*/.test(line)) path = line.trim();
  else if (path && /^\s+Cache-Control:/i.test(line)) ruled.add(path);
}
const uncached = readdirSync('public', { withFileTypes: true })
  .filter((e) => !e.name.startsWith('_') && !e.name.startsWith('.'))
  .map((e) => (e.isDirectory() ? `/${e.name}/*` : `/${e.name}`))
  .filter((p) => !ruled.has(p) && !(p.endsWith('/*') && [...ruled].some((r) => r.startsWith(p.slice(0, -1)))) && !/\.(txt|webmanifest)$/.test(p) && p !== '/admin/*');

const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';
console.log(`[free-plan] static files ${assets.length.toLocaleString('en-IN')} of ${MAX_FILES.toLocaleString('en-IN')} (product photos ${photos.toLocaleString('en-IN')}); Worker ${mb(workerBytes)} of 64 MiB; catalogue load ${startupMs ?? '?'} ms (startup limit 1 s on Cloudflare, warn at ${STARTUP_WARN_MS} ms here)`);

const errors = [];
if (assets.length > MAX_FILES) errors.push(`${assets.length} static files: over the free plan's ${MAX_FILES} per deploy. Move product photos to R2 (img.<domain>) or drop unused files.`);
for (const p of big) errors.push(`${p} is ${mb(statSync(p).size)}: over the 25 MiB per-file limit.`);
if (workerBytes > MAX_WORKER) errors.push(`Worker is ${mb(workerBytes)}: over the 64 MiB limit.`);
if (errors.length) {
  for (const e of errors) console.error('[free-plan] ' + e);
  process.exit(1);
}
if (assets.length > MAX_FILES * 0.9) console.warn(`[free-plan] WARNING: ${assets.length} static files, over 90% of ${MAX_FILES}. Plan the move of product photos to R2.`);
if (workerBytes > MAX_WORKER * 0.9) console.warn(`[free-plan] WARNING: Worker over 90% of 64 MiB.`);
if (startupMs !== null && startupMs > STARTUP_WARN_MS) console.warn(`[free-plan] WARNING: loading the catalogue took ${startupMs} ms here. Cloudflare rejects a deploy whose startup passes 1 s: trim the catalogue index (src/lib/data/catalogue.ts) before it grows further.`);
if (uncached.length) console.warn(`[free-plan] WARNING: no Cache-Control rule in public/_headers for ${uncached.join(', ')}: phones re-check these files on every page view.`);
