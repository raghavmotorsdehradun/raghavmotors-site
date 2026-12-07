/**
 * Free-plan guard, run after `astro build` (npm run build). Cloudflare Workers static assets allow
 * 20,000 files per version and 25 MiB per file on the free plan, and the Worker itself 3 MB gzipped.
 * Going over any of them makes the deploy fail with a less clear message, so this stops the build
 * first and says which limit was hit. Warns at 90%.
 * Product photos are the files that grow (two WebP per photo in public/catalogue-img); when the count
 * gets close, move them to R2 (go-live plan: img.<domain>) instead of raising anything here.
 */
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const WORKER = join(DIST, '_worker.js');
const MAX_FILES = 20_000;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_WORKER_GZ = 3 * 1024 * 1024;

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
const workerGz = worker.filter((p) => /\.(m?js|wasm|json)$/.test(p)).reduce((s, p) => s + gzipSync(readFileSync(p)).length, 0);
const photos = assets.filter((p) => p.startsWith(join(DIST, 'catalogue-img'))).length;

const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';
console.log(`[free-plan] static files ${assets.length.toLocaleString('en-IN')} of ${MAX_FILES.toLocaleString('en-IN')} (product photos ${photos.toLocaleString('en-IN')}); Worker ~${mb(workerGz)} gzipped of 3 MB`);

const errors = [];
if (assets.length > MAX_FILES) errors.push(`${assets.length} static files: over the free plan's ${MAX_FILES} per deploy. Move product photos to R2 (img.<domain>) or drop unused files.`);
for (const p of big) errors.push(`${p} is ${mb(statSync(p).size)}: over the 25 MiB per-file limit.`);
if (workerGz > MAX_WORKER_GZ) errors.push(`Worker is ~${mb(workerGz)} gzipped: over the free plan's 3 MB.`);
if (errors.length) {
  for (const e of errors) console.error('[free-plan] ' + e);
  process.exit(1);
}
if (assets.length > MAX_FILES * 0.9) console.warn(`[free-plan] WARNING: ${assets.length} static files, over 90% of ${MAX_FILES}. Plan the move of product photos to R2.`);
if (workerGz > MAX_WORKER_GZ * 0.9) console.warn(`[free-plan] WARNING: Worker over 90% of 3 MB gzipped.`);
