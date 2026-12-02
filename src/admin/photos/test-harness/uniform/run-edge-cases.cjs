// Edge cases for processProductPhoto: removeBackground=false, cut-out fallback, undecodable file, model unavailable,
// Cache API reuse of the model. Needs the vite server of this folder on :4416. Prints PASS/FAIL per check.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const SRC = process.env.SRC || '/tmp/claude-0/parity/src';
const OUT = process.env.OUT || '/tmp/claude-0/parity/browser-out';
const BASE = process.env.BASE || 'http://127.0.0.1:4416';
fs.mkdirSync(path.join(OUT, 'edge'), { recursive: true });
const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
let bad = 0;
const check = (n, ok, d) => {
  if (!ok) bad++;
  console.log(ok ? 'PASS' : 'FAIL', n, d === undefined ? '' : JSON.stringify(d));
};
const find = (id) => fs.readdirSync(SRC).find((f) => f.startsWith(id));
const WHITE = '071bb759ec14', MODEL = '144fb20489da', ALPHA = '61792ac0f7c7';

async function newPage(ctx, extra) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  if (extra) await extra(page);
  await page.goto(BASE + '/index.html');
  await page.waitForFunction(() => window.__u);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.route('**/__src/**', (route) => {
    const f = path.join(SRC, decodeURIComponent(new URL(route.request().url()).pathname.replace('/__src/', '')));
    route.fulfill({ body: fs.readFileSync(f), contentType: mime[path.extname(f).slice(1)] });
  });
  // 0. first download reports progress; second page in the same browser profile reads the Cache API
  const reqs = [];
  const p3 = await newPage(ctx, async (pg) => pg.on('request', (rq) => (/isnet-u8\.part/.test(rq.url()) ? reqs.push(rq.url()) : null)));
  const first = await p3.evaluate((u) => window.__u.runProgress(u), '/__src/' + find(MODEL));
  const dl1 = reqs.length;
  await p3.close();
  const p4 = await newPage(ctx, async (pg) => pg.on('request', (rq) => (/isnet-u8\.part/.test(rq.url()) ? reqs.push(rq.url()) : null)));
  const second = await p4.evaluate((u) => window.__u.runProgress(u), '/__src/' + find(MODEL));
  check('model downloads once (3 parts), reports progress 0..1', first.cleaned && dl1 === 3 && first.model.length > 3 && Math.max(...first.model) === 100, { parts: dl1, steps: first.model.length, first: first.model.slice(0, 3) });
  check('second page reuses the Cache API (no part requests)', second.cleaned && reqs.length === dl1, { total: reqs.length, model: second.model });
  const page = await newPage(ctx);

  // 1. removeBackground=false
  for (const id of [WHITE, MODEL, ALPHA]) {
    const r = await page.evaluate((u) => window.__u.run(u, { removeBackground: false }), '/__src/' + find(id));
    fs.writeFileSync(path.join(OUT, 'edge', `keep-${id}.${r.ext}`), Buffer.from(r.full, 'base64'));
    check(`removeBackground:false ${id}`, r.cleaned === false && r.method === '' && r.width === 1200 && r.height === 1200 && r.fullBytes < 390000, { ms: r.ms, bytes: r.fullBytes, ext: r.ext });
  }
  // 2. fallback: flat grey and flat white squares have no product, the cut-out must be refused without throwing
  for (const g of [128, 255, 20]) {
    const r = await page.evaluate((v) => window.__u.flat(v), g);
    check(`fallback flat ${g}`, r.cleaned === false && !!r.note, r);
  }
  // 3. undecodable
  const bad1 = await page.evaluate(() => window.__u.runBytes(btoa('this is not a photo'), 'image/jpeg'));
  check('undecodable file throws PhotoError(unreadable)', bad1.ok === false && bad1.name === 'PhotoError' && bad1.code === 'unreadable', bad1);
  await page.close();

  // 4. model unavailable (manifest blocked): falls back, never throws
  const p2 = await newPage(ctx, (pg) => pg.route('**/models/isnet-u8.json*', (r) => r.abort()));
  const off = await p2.evaluate((u) => window.__u.runProgress(u), '/__src/' + find(MODEL));
  check('model unavailable -> fallback, cleaned=false', off.cleaned === false && /failed/.test(off.note), off);
  await p2.close();

  await browser.close();
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
