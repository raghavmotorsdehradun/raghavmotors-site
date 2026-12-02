// Playwright (Chromium, headless) run of processProductPhoto over the parity photos.
//   npx vite -c src/admin/photos/test-harness/uniform/vite.config.mjs &     (serves :4416)
//   SRC=/tmp/claude-0/parity/src OUT=/tmp/claude-0/parity/browser-out node src/admin/photos/test-harness/uniform/run-uniform.cjs
// Then: python3 src/admin/photos/test-harness/uniform/analyse.py   (IoU, pixel difference, contact sheet)
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const SRC = process.env.SRC || '/tmp/claude-0/parity/src';
const OUT = process.env.OUT || '/tmp/claude-0/parity/browser-out';
const BASE = process.env.BASE || 'http://127.0.0.1:4416';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const d of ['alpha', 'full', 'thumb']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => (m.type() === 'error' ? console.log('console.error', m.text()) : null));
  await ctx.route('**/__src/**', (route) => {
    const f = path.join(SRC, decodeURIComponent(new URL(route.request().url()).pathname.replace('/__src/', '')));
    route.fulfill({ body: fs.readFileSync(f), contentType: mime[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.__u);
  const files = fs.readdirSync(SRC).filter((f) => !ONLY || ONLY.includes(path.parse(f).name)).sort();
  const rows = [];
  let modelSeen = false;
  for (const f of files) {
    const id = path.parse(f).name;
    const url = '/__src/' + encodeURIComponent(f);
    const c = await page.evaluate((u) => window.__u.cut(u), url);
    fs.writeFileSync(path.join(OUT, 'alpha', `${id}-${c.method}.u8`), Buffer.from(c.alpha, 'base64'));
    const r = await page.evaluate((u) => window.__u.run(u), url);
    fs.writeFileSync(path.join(OUT, 'full', `${id}.${r.ext}`), Buffer.from(r.full, 'base64'));
    fs.writeFileSync(path.join(OUT, 'thumb', `${id}.${r.ext}`), Buffer.from(r.thumb, 'base64'));
    const row = { id, method: c.method, w: c.w, h: c.h, flags: c.flags, cleaned: r.cleaned, note: r.note, ms: r.ms, timings: r.timings, fullBytes: r.fullBytes, thumbBytes: r.thumbBytes, ext: r.ext };
    rows.push(row);
    console.log(id, c.method, `${c.w}x${c.h}`, `${r.ms}ms`, JSON.stringify(r.timings), r.fullBytes, r.thumbBytes, r.note || '');
  }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(rows, null, 1));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
