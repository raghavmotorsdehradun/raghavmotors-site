#!/usr/bin/env node
// Upload fixed site images to the R2 bucket behind PUBLIC_IMG_BASE and record them in src/lib/cdn/uploaded.json.
// Only new or changed files are sent. Commit uploaded.json afterwards: the site switches a file to the CDN
// only once its hash is in that record (see docs/cdn.md).
//
//   CLOUDFLARE_API_TOKEN=... node scripts/cdn-upload.mjs            upload what is missing or changed
//   ... node scripts/cdn-upload.mjs --dry                          list what would go, send nothing
//   ... node scripts/cdn-upload.mjs --extra <dir> --prefix masters/ also upload every image in <dir> under that prefix (not recorded)
//
// Env: CLOUDFLARE_API_TOKEN (Workers R2 Storage: Edit), CF_ACCOUNT_ID (default: the shop's account), R2_BUCKET (default rm-photos).
// Behind an HTTPS proxy on Node 22, run with NODE_USE_ENV_PROXY=1.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { UPLOADED_FILE, cdnKey, hashOf, listImages, readUploaded } from './cdn-lib.mjs';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const DRY = flag('--dry');
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const ACCOUNT = process.env.CF_ACCOUNT_ID || 'e2781fc0cf411d03febfcb3a99583afe';
const BUCKET = process.env.R2_BUCKET || 'rm-photos';
const JOBS = Number(opt('--jobs') || 12);
if (!TOKEN && !DRY) { console.error('CLOUDFLARE_API_TOKEN is not set'); process.exit(1); }

const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.gif': 'image/gif' };
const CACHE = 'public, max-age=31536000, immutable';

// The Cloudflare API allows 1,200 calls per 5 minutes per user: stay under 4 a second.
let nextSlot = 0;
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 260;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

async function put(key, file) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/r2/buckets/${BUCKET}/objects/${key.split('/').map(encodeURIComponent).join('/')}`;
  for (let attempt = 1; ; attempt++) {
    try {
      await slot();
      const res = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': CACHE },
        body: readFileSync(file),
      });
      if (res.ok) return;
      const text = await res.text();
      if (res.status < 500 && res.status !== 429) throw Object.assign(new Error(`${res.status} ${text.slice(0, 300)}`), { fatal: true });
      throw new Error(`${res.status}`);
    } catch (e) {
      if (e.fatal || attempt >= 8) throw e;
      await new Promise((r) => setTimeout(r, e.message === '429' ? 30000 * attempt : 500 * 2 ** attempt));
    }
  }
}

async function pool(items, fn) {
  let i = 0, done = 0;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(JOBS, items.length) }, async () => {
    while (i < items.length) {
      const it = items[i++];
      await fn(it);
      if (++done % 250 === 0) console.log(`  ${done}/${items.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
  }));
}

const uploaded = readUploaded();
const save = () => {
  const sorted = Object.fromEntries(Object.entries(uploaded).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(dirname(UPLOADED_FILE), { recursive: true });
  writeFileSync(UPLOADED_FILE, JSON.stringify(sorted, null, 0).replace(/,"/g, ',\n"') + '\n');
};

const todo = [];
for (const [path, file] of listImages()) {
  const h = hashOf(file);
  if (uploaded[path] !== h) todo.push({ path, file, h, key: cdnKey(path, h) });
}
console.log(`${todo.length} site images to upload to ${BUCKET}${DRY ? ' (dry run)' : ''}`);
if (DRY) for (const t of todo.slice(0, 20)) console.log(`  ${t.path} -> ${t.key}`);
else {
  let n = 0;
  await pool(todo, async (t) => {
    await put(t.key, t.file);
    uploaded[t.path] = t.h;
    if (++n % 500 === 0) save(); // keep progress if the run stops
  });
  save();
  console.log(`uploaded ${todo.length}; record: ${UPLOADED_FILE}`);
}

const extra = opt('--extra');
if (extra) {
  const prefix = opt('--prefix') ?? '';
  const files = readdirSync(extra).filter((f) => /\.(webp|png|jpe?g)$/i.test(f) && statSync(join(extra, f)).isFile());
  console.log(`${files.length} extra files to ${prefix}`);
  if (!DRY) await pool(files, (f) => put(prefix + f, join(extra, f)));
}
