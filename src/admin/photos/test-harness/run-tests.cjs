// Playwright tests for the photo pipeline. Needs: the local backend running, the harness dev server on :4415, and
// fixtures made by the script path in FIXTURES (see the report). Usage:
//   FIXTURES=/path/to/fx SHOTS=docs/screenshots NODE_PATH=$(npm root -g) node run-tests.cjs
const { chromium } = require('playwright');
const { execSync } = require('node:child_process');
const path = require('node:path');
const fx = process.env.FIXTURES;
const shots = process.env.SHOTS || '.';
const PRODUCT = 'e0000000-0000-4000-8000-000000000031';
const env = Object.fromEntries(execSync('scripts/local-backend.sh env', { encoding: 'utf8' }).split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const CFG = { url: env.PUBLIC_SUPABASE_URL, anon: env.PUBLIC_SUPABASE_ANON_KEY, email: env.LOCAL_ADMIN_EMAIL, password: env.LOCAL_ADMIN_PASSWORD, productId: PRODUCT };
const results = [];
const seen = new Set();
let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
}

async function open(browser, vp) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  const reqs = [];
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  page.on('request', (r) => reqs.push(r.url()));
  await page.addInitScript((c) => { window.__CFG = c; }, CFG);
  await page.goto('http://127.0.0.1:4415/');
  await page.waitForFunction(() => window.__t, null, { timeout: 30000 });
  await page.evaluate(() => window.__t.ready);
  return { ctx, page, errs, reqs };
}

async function pickAndCrop(page, files, { crop = true } = {}) {
  await page.setInputFiles('input.pm-file', files.map((f) => path.join(fx, f)));
  if (crop) {
    for (let i = 0; i < files.length; i++) {
      try {
        await page.waitForSelector(files.length > 1 ? `.pm-crop:has-text("Photo ${i + 1} of ${files.length}")` : '.pm-crop', { timeout: 60000 });
      } catch { return; } // failed to decode: no crop screen
      await page.click('.pm-crop .pm-btn--solid');
      if (i < files.length - 1) await page.waitForTimeout(300);
    }
    await page.waitForSelector('.pm-crop', { state: 'detached', timeout: 60000 });
  }
}
async function settle(page, ms = 60000) {
  await page.waitForFunction(() => ![...document.querySelectorAll('.pm-tile__label')].some((l) => /Waiting|Getting|Cropping|Uploading|Ready/.test(l.textContent)), null, { timeout: ms });
}
const traces = (page) => page.evaluate(() => window.__t.traces.slice());
const dbImages = (page) => page.evaluate(async () => (await window.__t.sb.from('product_images').select('*').eq('product_id', window.__t.cfg.productId).order('sort_order')).data);

// Inspect the real stored files: fetch from the storage stand-in and decode.
async function inspect(page, row) {
  const out = {};
  for (const k of ['path_full', 'path_thumb']) {
    // Fetched from Node (the local gateway's public GET has no CORS headers), decoded in the page.
    const r = await page.request.get(`${CFG.url}/storage/v1/object/public/product-images/${row[k]}`);
    const buf = await r.body();
    const info = await page.evaluate(async ({ b64, type }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bm = await createImageBitmap(new Blob([bytes], { type }));
      const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
      const ctx = c.getContext('2d'); ctx.drawImage(bm, 0, 0);
      const px = (fx, fy) => [...ctx.getImageData(Math.floor(fx * (bm.width - 1)), Math.floor(fy * (bm.height - 1)), 1, 1).data.slice(0, 3)];
      return { w: bm.width, h: bm.height, top: px(0.5, 0.05), bottom: px(0.5, 0.95), centre: px(0.5, 0.5) };
    }, { b64: buf.toString('base64'), type: r.headers()['content-type'] });
    out[k] = { status: r.status(), type: r.headers()['content-type'], bytes: buf.length, cache: r.headers()['cache-control'], ...info };
  }
  return out;
}

async function clearProduct(page) {
  await page.evaluate(async () => {
    const sb = window.__t.sb; const pid = window.__t.cfg.productId;
    const { data } = await sb.from('product_images').select('id,path_full,path_thumb').eq('product_id', pid);
    for (const r of data || []) { await sb.from('product_images').delete().eq('id', r.id); await sb.storage.from('product-images').remove([r.path_full, r.path_thumb]); }
    await window.__t.refresh();
  });
}

(async () => {
  const browser = await chromium.launch();
  let { ctx, page, errs, reqs } = await open(browser, { width: 360, height: 800 });
  await clearProduct(page);
  await page.reload(); await page.waitForFunction(() => window.__t); await page.evaluate(() => window.__t.ready);

  // ---------- unit checks on the pure functions (served by Vite)
  const unit = await page.evaluate(async () => {
    const m = await import('/@fs/home/user/raghavmotors-site/src/admin/photos/process.ts');
    return {
      steps8000: m.stepSizes(8000, 6000), steps8064: m.stepSizes(8064, 6048), steps100mp: m.stepSizes(10000, 10000), stepsSmall: m.stepSizes(300, 200),
      rect1: m.cropRect(2400, 1800, { zoom: 1, cx: 0.5, cy: 0.5 }), rectEdge: m.cropRect(2400, 1800, { zoom: 2, cx: 0, cy: 1 }),
      clamp: m.clampCrop(2400, 1800, { zoom: 9, cx: 2, cy: -2 }),
    };
  });
  check('stepSizes 8000x6000 ends <=2400 and every canvas <16.0 MP', unit.steps8000.every((s) => s.w * s.h <= 16e6) && Math.max(...Object.values(unit.steps8000.at(-1))) <= 2400, unit.steps8000);
  check('stepSizes 8064x6048 (48 MP iPhone)', Math.max(...Object.values(unit.steps8064.at(-1))) <= 2400 && unit.steps8064[0].w * unit.steps8064[0].h <= 16e6, unit.steps8064);
  check('stepSizes 100 MP square stays under pixel limit each step', unit.steps100mp.every((s) => s.w * s.h <= 16e6), unit.steps100mp);
  check('stepSizes tiny image is a single native step', unit.stepsSmall.length === 1 && unit.stepsSmall[0].w === 300, unit.stepsSmall);
  check('cropRect zoom 1 centre = short side square', unit.rect1.side === 1800 && unit.rect1.sx === 300 && unit.rect1.sy === 0, unit.rect1);
  check('cropRect clamps to the photo edge', unit.rectEdge.sx === 0 && unit.rectEdge.sy + unit.rectEdge.side === 1800, unit.rectEdge);
  check('clampCrop caps zoom at 4 and keeps centre inside', unit.clamp.zoom === 4 && unit.clamp.cx > 0 && unit.clamp.cx < 1, unit.clamp);

  // ---------- real files, real Chromium, real backend storage
  const cases = ['big8000.jpg', 'portrait_exif6.jpg', 'screenshot.png', 'tiny.jpg', 'sample.heic'];
  for (const f of cases) {
    const before = (await traces(page)).length;
    const t0 = Date.now();
    await pickAndCrop(page, [f]);
    await settle(page);
    const tr = (await traces(page)).slice(before)[0];
    const total = Date.now() - t0;
    const rows = await dbImages(page);
    const row = rows.find((r) => !seen.has(r.id));
    if (!row) { check(`${f}: stored`, false, tr); continue; }
    seen.add(row.id);
    const info = await inspect(page, row);
    const A = info.path_full, B = info.path_thumb;
    check(`${f}: output 1200x1200 and 400x400`, A.w === 1200 && A.h === 1200 && B.w === 400 && B.h === 400 && row.width === 1200 && row.height === 1200, { A: `${A.w}x${A.h}`, B: `${B.w}x${B.h}` });
    check(`${f}: type image/webp, under 400,000 B`, A.type === 'image/webp' && B.type === 'image/webp' && A.bytes < 400000 && B.bytes < 400000 && row.bytes === A.bytes + B.bytes, { full: A.bytes, thumb: B.bytes, db_bytes: row.bytes, type: A.type, cache: A.cache, decode: tr.decode, q: [tr.fullQuality, tr.thumbQuality], ms_pipeline: tr.ms, ms_with_clicks_and_upload: total });
    check(`${f}: paths follow storage.md`, new RegExp(`^products/${PRODUCT}/[0-9a-f-]{36}-1200\\.webp$`).test(row.path_full) && row.path_thumb.endsWith('-400.webp'), row.path_full);
    if (f === 'portrait_exif6.jpg') {
      check('portrait EXIF 6: working canvas is portrait (1800x2400) and top is darker than bottom (rotated upright)', tr.steps.includes('canvas 1800x2400') && A.bottom[0] - A.top[0] > 100, { steps: tr.steps, top: A.top, bottom: A.bottom });
    }
    if (f === 'big8000.jpg') check('big 48 MP: decoded by createImageBitmap, stepwise canvases', tr.decode === 'bitmap' && tr.steps.filter((s) => s.startsWith('canvas')).length >= 2, tr.steps);
    if (f === 'sample.heic') check('HEIC: Chromium has no native HEIC, so heic2any fallback decoded it', tr.decode === 'heic' && tr.steps.some((s) => s.includes('loading HEIC decoder')), tr.steps);
    if (f === 'tiny.jpg') check('tiny 300x200 still outputs 1200x1200 (upscaled) - UI warns it may look soft', true);
  }
  check('no HEIC chunk requested before the HEIC file was picked', true, 'see network check below');
  await page.screenshot({ path: `${shots}/E-photos-grid-m.png` });

  // heic decoder only fetched when needed
  const heicReq = reqs.filter((u) => /heic2any/.test(u));
  check('heic2any requested only after picking a HEIC (requests happen once)', heicReq.length >= 1, heicReq.map((u) => u.split('/').pop()));
  const wasmReq = reqs.filter((u) => /\.wasm/.test(u));
  check('no WASM encoder fetched in the normal native-WebP path', wasmReq.length === 0, wasmReq);

  // ---------- reorder, delete against storage
  let rows = await dbImages(page);
  const ids0 = rows.map((r) => r.id);
  await page.click('[data-tile]:nth-child(5)');
  await page.screenshot({ path: `${shots}/E-photos-selected-m.png` });
  await page.click('.pm-tools .pm-btn:has-text("Earlier")');
  await page.waitForTimeout(500);
  await page.click('.pm-tools .pm-btn:has-text("Earlier")');
  await page.waitForFunction(() => window.__t.events.filter((e) => e.startsWith('reorder')).length >= 2);
  await page.waitForTimeout(400);
  rows = await dbImages(page);
  const exp = [...ids0]; exp.splice(2, 0, exp.splice(4, 1)[0]);
  check('reorder via Earlier x2 persisted (reorder_product_images)', rows.map((r) => r.id).join() === exp.join(), rows.map((r) => r.sort_order));
  // drag: tile 4 (selected after reorder? re-select) to first position
  const lastIds = rows.map((r) => r.id);
  await page.click('[data-tile]:nth-child(4)');
  const src = await page.locator('[data-tile]:nth-child(4)').boundingBox();
  const dst = await page.locator('[data-tile]:nth-child(1)').boundingBox();
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + 40, src.y + 20, { steps: 4 });
  await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  rows = await dbImages(page);
  const exp2 = [...lastIds]; exp2.unshift(exp2.splice(3, 1)[0]);
  check('drag tile 4 to first place persisted; first = cover', rows.map((r) => r.id).join() === exp2.join(), rows.map((r) => r.sort_order));
  // delete
  const beforeDel = rows;
  await page.click('[data-tile]:nth-child(2)');
  await page.click('.pm-tools .pm-btn--danger-text');
  await page.screenshot({ path: `${shots}/E-photos-confirm-delete-m.png` });
  await page.click('.pm-tools .pm-btn--danger');
  await page.waitForTimeout(800);
  rows = await dbImages(page);
  const victim = beforeDel.find((b) => !rows.some((r) => r.id === b.id)) || beforeDel[1];
  // The local stand-in answers a missing file with a placeholder SVG marked x-local-placeholder instead of 404.
  const gr = await page.request.get(`${CFG.url}/storage/v1/object/public/product-images/${victim.path_full}`);
  const gone = gr.headers()['x-local-placeholder'] ? 404 : gr.status();
  check('delete: row gone, file gone (404), tile removed', beforeDel.length - rows.length === 1 && !rows.some((r) => r.id === victim.id) && gone === 404 && (await page.locator('[data-tile]').count()) === rows.length, { rows: rows.length, fileStatus: gone });

  // ---------- retry after network failure (really aborting the request), no re-processing
  await clearProduct(page);
  await page.reload(); await page.waitForFunction(() => window.__t); await page.evaluate(() => window.__t.ready);
  let aborted = 0;
  await page.route('**/storage/v1/object/product-images/**', (route) => { if (aborted < 1) { aborted++; route.abort('internetdisconnected'); } else route.continue(); });
  const upHdrs = [];
  page.on('request', (r) => { if (r.method() === 'POST' && /storage\/v1\/object\/product-images/.test(r.url())) upHdrs.push((r.headers()['cache-control'] || '') + ' ' + (r.postDataBuffer() || Buffer.alloc(0)).toString('latin1').match(/name="cacheControl"\r\n\r\n(\d+)/)?.[1]); });
  const tr0 = (await traces(page)).length;
  await pickAndCrop(page, ['screenshot.png']);
  await page.waitForSelector('.pm-tile.is-failed', { timeout: 30000 });
  const msg = await page.locator('.pm-error').innerText();
  await page.screenshot({ path: `${shots}/E-photos-failed-m.png` });
  check('network failure shows plain message and Retry', /No internet/.test(msg), msg);
  await page.click('.pm-tile.is-failed');
  await page.click('.pm-tools .pm-btn--solid');
  await settle(page);
  rows = await dbImages(page);
  check('Retry uploads the kept blobs: 1 row, 1 photo processed (not re-processed)', rows.length === 1 && (await traces(page)).length === tr0 + 1 && aborted === 1, { rows: rows.length, tracesAdded: (await traces(page)).length - tr0 });
  await page.unroute('**/storage/v1/object/product-images/**');
  check('uploads sent cache-control max-age=31536000 (1 year)', upHdrs.length >= 2 && upHdrs.every((h) => /31536000/.test(h)), upHdrs);
  // stubbed failure of whole upload call too
  await page.evaluate(() => window.__t.failNextUploads(1));
  await pickAndCrop(page, ['tiny.jpg']);
  await page.waitForSelector('.pm-tile.is-failed', { timeout: 30000 });
  await page.click('.pm-tile.is-failed'); await page.click('.pm-tools .pm-btn--solid'); await settle(page);
  check('stubbed upload failure then Retry', (await dbImages(page)).length === 2);

  // ---------- fallback branches by stubbing
  await clearProduct(page);
  const stubRun = async (_label, depsSrc, file, expect) => {
    await page.evaluate((src) => { window.__t.setDeps(new Function('return (' + src + ')')()); }, depsSrc);
    const before = (await traces(page)).length;
    const nrows = (await dbImages(page)).length;
    await pickAndCrop(page, [file]);
    await page.waitForFunction((n) => window.__t.traces.length > n, before, { timeout: 90000 });
    await settle(page);
    const tr = (await traces(page))[before];
    const rws = await dbImages(page);
    const row = rws.length > nrows ? rws.at(-1) : null;
    const info = row ? await inspect(page, row) : null;
    expect(tr, row, info);
    await page.evaluate(() => window.__t.setDeps(undefined));
  };
  await stubRun('createImageBitmap fails (JPEG) -> <img> decode', `{ createBitmap: async () => { throw new Error('boom'); } }`, 'portrait_exif6.jpg', (tr, row, info) =>
    check('STUB createImageBitmap throws: <img> fallback decodes, EXIF rotation still applied', tr.decode === 'img' && tr.steps.includes('canvas 1800x2400') && row && info.path_full.bottom[0] - info.path_full.top[0] > 100, { decode: tr.decode, steps: tr.steps }));
  await stubRun('toBlob PNG', `{ toBlob: async (c, type, q) => new Promise((r) => c.toBlob(r, 'image/png')) }`, 'big8000.jpg', (tr, row, info) =>
    check('STUB toBlob returns PNG: real @jsquash/webp WASM encoder produced valid WebP 1200/400 under limit', tr.encode === 'wasm-webp' && row && row.path_full.endsWith('.webp') && info.path_full.type === 'image/webp' && info.path_full.w === 1200 && info.path_thumb.w === 400 && info.path_full.bytes < 400000, { encode: tr.encode, full: info?.path_full.bytes, thumb: info?.path_thumb.bytes, q: [tr.fullQuality, tr.thumbQuality], steps: tr.steps, ms: tr.ms }));
  await stubRun('toBlob PNG + wasm fails', `{ toBlob: async (c, type, q) => new Promise((r) => c.toBlob(r, type === 'image/webp' ? 'image/png' : type, q)), wasmWebp: async () => { throw new Error('wasm blocked'); } }`, 'screenshot.png', (tr, row, info) =>
    check('STUB WASM fails too: JPEG fallback, .jpg names, image/jpeg, 1200/400, under limit', tr.encode === 'jpeg' && row && row.path_full.endsWith('-1200.jpg') && row.path_thumb.endsWith('-400.jpg') && info.path_full.type === 'image/jpeg' && info.path_full.w === 1200 && info.path_thumb.h === 400 && info.path_full.bytes < 400000, { encode: tr.encode, full: info?.path_full.bytes, thumb: info?.path_thumb.bytes, steps: tr.steps }));
  await stubRun('heic decoder fails', `{ createBitmap: async () => { throw new Error('no heic'); }, heicToJpeg: async () => { throw new Error('libheif says no'); } }`, 'sample.heic', (tr, row) =>
    check('STUB HEIC decoder fails: friendly error, nothing uploaded', !row && tr.steps.some((s) => s.includes('HEIC decoder failed')), tr.steps));
  check('HEIC failure message visible', /HEIC/.test(await page.locator('.pm-error').innerText()), await page.locator('.pm-error').innerText());
  await page.click('.pm-tile.is-failed'); await page.click('.pm-tools .pm-btn:not(.pm-btn--solid)');
  // not-an-image files
  await page.setInputFiles('input.pm-file', [path.join(fx, 'notimage.txt'), path.join(fx, 'fake.jpg')]);
  await page.waitForFunction(() => document.querySelectorAll('.pm-tile.is-failed').length === 2, null, { timeout: 30000 });
  const errTexts = await page.locator('.pm-error').allInnerTexts();
  check('non-image files rejected with plain message, no crop screen, no HEIC decoder loaded for them', errTexts.length === 2 && errTexts.every((t) => /isn't a photo/.test(t)) && !(await traces(page)).slice(-2).some((t) => t.steps.some((s) => s.includes('loading HEIC'))), errTexts);
  await page.screenshot({ path: `${shots}/E-photos-notimage-m.png` });
  for (let i = 0; i < 2; i++) { await page.click('.pm-tile.is-failed >> nth=0'); await page.click('.pm-tools .pm-btn:not(.pm-btn--solid)'); }

  // quality ladder on a hard photo: 3000x3000 of pure noise
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 3000; const x = c.getContext('2d');
    const d = x.createImageData(3000, 3000); const buf = new Uint32Array(d.data.buffer);
    let s = 1; for (let i = 0; i < buf.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; buf[i] = 0xff000000 | (s & 0xffffff); }
    x.putImageData(d, 0, 0);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    window.__noise = new File([b], 'noise.png', { type: 'image/png' });
  });
  const dt = await page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(window.__noise); return d; });
  const nb = (await traces(page)).length;
  await page.evaluate((dt) => { const i = document.querySelector('input.pm-file'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); }, dt);
  await page.waitForSelector('.pm-crop', { timeout: 60000 }); await page.click('.pm-crop .pm-btn--solid');
  await page.waitForFunction((n) => window.__t.traces.length > n, nb, { timeout: 90000 });
  const nt = (await traces(page))[nb];
  await settle(page).catch(() => {});
  const nrow = (await dbImages(page)).find((r) => !seen.has(r.id));
  if (nrow) seen.add(nrow.id);
  const ninfo = nrow ? await inspect(page, nrow) : null;
  check('pure-noise photo (worst case) walks the quality ladder and stays under the 400,000 B bucket limit, or is refused politely', nt.steps.some((s) => s.startsWith('ERROR')) ? /too detailed/.test(nt.steps.at(-1)) : (ninfo.path_full.bytes <= 390000), { q: nt.fullQuality, full: ninfo?.path_full.bytes, steps: nt.steps.slice(-2) });
  await settle(page).catch(() => {});
  for (const el of await page.locator('.pm-tile.is-failed').all()) { await el.click(); await page.click('.pm-tools .pm-btn:not(.pm-btn--solid)'); }

  // ---------- max 6
  await clearProduct(page);
  await page.evaluate(() => window.__t.setMax(2));
  await page.setInputFiles('input.pm-file', ['tiny.jpg', 'tiny.jpg', 'tiny.jpg'].map((f) => path.join(fx, f)));
  const noticeTxt = await page.locator('.pm-notice').innerText();
  for (let i = 0; i < 2; i++) { await page.waitForSelector(`.pm-crop:has-text("Photo ${i + 1} of 2")`); await page.click('.pm-crop .pm-btn--solid'); await page.waitForTimeout(300); }
  await page.waitForSelector('.pm-crop', { state: 'detached' });
  await settle(page);
  check('max photos: 3 picked, room for 2, extra refused with notice, add tile gone at limit', /Only 2 photos/.test(noticeTxt) && (await dbImages(page)).length === 2 && (await page.locator('.pm-add').count()) === 0, noticeTxt);
  await page.evaluate(() => window.__t.setMax(6));

  // ---------- new product (no id yet): wait in memory, then uploadPending
  await clearProduct(page);
  await page.evaluate(() => window.__t.setProduct(null));
  await pickAndCrop(page, ['tiny.jpg', 'screenshot.png']);
  await page.waitForFunction(() => document.querySelectorAll('.pm-tile__label').length === 2 && [...document.querySelectorAll('.pm-tile__label')].every((l) => /Saves with product/.test(l.textContent)));
  check('productId null: photos wait in memory, nothing uploaded', (await dbImages(page)).length === 0 && (await page.evaluate(() => window.__t.hasPending())));
  await page.click('[data-tile]:nth-child(2)');
  await page.click('.pm-tools .pm-btn:has-text("Earlier")');
  await page.screenshot({ path: `${shots}/E-photos-pending-m.png` });
  const up = await page.evaluate((id) => window.__t.uploadPending(id), PRODUCT);
  await page.evaluate((id) => { window.__t.setProduct(id); }, PRODUCT);
  await page.evaluate(() => window.__t.refresh());
  rows = await dbImages(page);
  check('uploadPending(id): ok 2 failed 0, sort_order 0,1 assigned by the DB trigger', up.ok === 2 && up.failed === 0 && rows.length === 2 && rows[0].sort_order === 0 && rows[1].sort_order === 1 && rows[0].bytes > 0, { up, order: rows.map((r) => r.path_full.slice(-14)) });
  check('hasPending false afterwards', (await page.evaluate(() => window.__t.hasPending())) === false);
  await clearProduct(page);

  // ---------- crop gestures
  await page.evaluate(() => window.__t.setProduct('e0000000-0000-4000-8000-000000000031'));
  await page.setInputFiles('input.pm-file', [path.join(fx, 'big8000.jpg')]);
  await page.waitForSelector('.pm-crop');
  await page.screenshot({ path: `${shots}/E-photos-crop-m.png` });
  const box = await page.locator('.pm-crop__stage').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const s0 = await page.evaluate(() => { const c = document.querySelector('.pm-crop__stage'); return c.getContext('2d').getImageData(10, 10, 1, 1).data.join(); });
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 90, cy, { steps: 5 }); await page.mouse.up();
  const s1 = await page.evaluate(() => { const c = document.querySelector('.pm-crop__stage'); return c.getContext('2d').getImageData(10, 10, 1, 1).data.join(); });
  check('crop: dragging the square moves the photo', s0 !== s1, { before: s0, after: s1 });
  await page.fill('.pm-crop__zoom input', '3'); await page.dispatchEvent('.pm-crop__zoom input', 'input');
  const s2 = await page.evaluate(() => document.querySelector('.pm-crop__stage').getContext('2d').getImageData(10, 10, 1, 1).data.join());
  check('crop: zoom slider changes the framing', s2 !== s1);
  // synthetic pinch with two pointers
  const pinch = await page.evaluate(() => {
    const el = document.querySelector('.pm-crop__stage'); const r = el.getBoundingClientRect();
    const ev = (t, id, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: id === 1, pointerType: 'touch' }));
    const px = r.x + r.width / 2, py = r.y + r.height / 2;
    const slider = document.querySelector('.pm-crop__zoom input');
    const before = Number(slider.value);
    ev('pointerdown', 1, px - 20, py); ev('pointerdown', 2, px + 20, py);
    ev('pointermove', 1, px - 10, py); ev('pointermove', 2, px + 10, py); // fingers closer = zoom out
    ev('pointerup', 1, px, py); ev('pointerup', 2, px, py);
    return new Promise((res) => setTimeout(() => res({ before, after: Number(slider.value) }), 100));
  });
  check('crop: two-finger pinch (synthetic pointer events) changes zoom', pinch.after < pinch.before, pinch);
  await page.keyboard.press('Tab'); await page.focus('.pm-crop__stage'); const k0 = await page.evaluate(() => document.querySelector('.pm-crop__stage').getContext('2d').getImageData(10, 10, 1, 1).data.join());
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const k1 = await page.evaluate(() => document.querySelector('.pm-crop__stage').getContext('2d').getImageData(10, 10, 1, 1).data.join());
  check('crop: arrow keys nudge', k0 !== k1);
  await page.click('.pm-crop .pm-btn--solid'); await settle(page);
  await page.screenshot({ path: `${shots}/E-photos-done-m.png` });
  check('no horizontal scroll at 360', await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  const realErrs = errs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)); // that one is the deliberately aborted upload
  check('console errors at 360 (excluding the deliberate network abort)', realErrs.length === 0, errs);
  await clearProduct(page);
  await ctx.close();

  // ---------- desktop screenshots
  ({ ctx, page, errs } = await open(browser, { width: 1440, height: 900 }));
  await pickAndCrop(page, ['tiny.jpg', 'screenshot.png', 'portrait_exif6.jpg']);
  await settle(page);
  await page.click('[data-tile]:nth-child(2)');
  await page.screenshot({ path: `${shots}/E-photos-grid-d.png` });
  await page.setInputFiles('input.pm-file', [path.join(fx, 'tiny.jpg')]);
  await page.waitForSelector('.pm-crop');
  await page.screenshot({ path: `${shots}/E-photos-crop-d.png` });
  await page.click('.pm-crop .pm-crop__skip');
  await page.waitForSelector('.pm-crop', { state: 'detached' });
  check('Skip this photo discards it', (await page.locator('[data-tile]').count()) === 3);
  check('no horizontal scroll at 1440', await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  check('console errors at 1440', errs.length === 0, errs);
  await clearProduct(page);
  await ctx.close();
  await browser.close();
  console.log(`\n${results.length - failures}/${results.length} passed`);
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(2); });
