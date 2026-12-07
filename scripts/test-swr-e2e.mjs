/**
 * End-to-end check of the edge page cache and its stale-while-revalidate across versions, against a
 * LOCAL wrangler preview of the built Worker (never the live site). Plain node, no packages.
 *
 *   npm run build   (best with PUBLIC_SUPABASE_URL= PUBLIC_SUPABASE_ANON_KEY= so the version is the build id alone)
 *   WRANGLER_SEND_METRICS=false npx wrangler dev --port 4415 --ip 127.0.0.1 --var RM_CACHE_TEST:1
 *   node scripts/test-swr-e2e.mjs [http://127.0.0.1:4415]
 *
 * `--var RM_CACHE_TEST:1` switches on a test hook in src/middleware.ts that exists only where that variable
 * is set (production has none): the request header X-Rm-Test-Bump: <n> fakes a catalogue version change
 * (version becomes <build>.<n>), X-Rm-Test-Build: <id> fakes a deploy, and responses carry Server-Timing and
 * X-Rm-Test-Refreshes. Each run uses fresh URLs (a random ?run= query) so reruns do not see old copies.
 */
import http from 'node:http';
import assert from 'node:assert/strict';

const BASE = new URL(process.argv[2] || 'http://127.0.0.1:4415');
const RUN = Math.random().toString(36).slice(2, 8);
const UA = 'Mozilla/5.0 (X11; Linux x86_64) swr-e2e';
let passed = 0;

function get(path, { method = 'GET', headers = {}, host } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: BASE.hostname, port: BASE.port, path, method, headers: { 'User-Agent': UA, ...(host ? { Host: host } : {}), ...headers } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, h: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}
const state = (r) => r.h['x-edge-cache'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('timed out waiting'); await sleep(100); }
}
async function t(name, fn) {
  try { await fn(); passed++; console.log('ok  ', name); }
  catch (e) { console.log('FAIL', name, '\n    ', e.message); process.exitCode = 1; }
}
const q = (p, extra = '') => `${p}?run=${RUN}${extra}`;
const bump = (n) => ({ 'X-Rm-Test-Bump': String(n) });

await t('cold MISS, then warm HIT with the same ETag', async () => {
  const a = await get(q('/brands'));
  assert.equal(a.status, 200); assert.equal(state(a), 'MISS');
  assert.match(a.h.etag, /^W\/"[a-z0-9]+"$/);
  assert.equal(a.h['cache-control'], 'public, max-age=0, must-revalidate');
  const b = await get(q('/brands'));
  assert.equal(state(b), 'HIT'); assert.equal(b.h.etag, a.h.etag); assert.equal(b.body, a.body);
  assert.ok(!('x-rm-version' in b.h) && !('x-rm-stored-at' in b.h) && !('x-browser-cache' in b.h), 'internal headers must not leak');
});

await t('browser with the current ETag gets 304 from the edge copy', async () => {
  const a = await get(q('/brands'));
  const b = await get(q('/brands'), { headers: { 'If-None-Match': a.h.etag } });
  assert.equal(b.status, 304); assert.equal(state(b), 'REVALIDATED'); assert.equal(b.body, '');
});

await t('tracking parameters share the entry', async () => {
  const r = await get(q('/brands', '&utm_source=x&fbclid=y'));
  assert.equal(state(r), 'HIT');
});

await t('version change: stale copy at once with the OLD ETag, background refresh, next request fresh', async () => {
  const warm = await get(q('/cars'));
  assert.equal(state(warm), 'MISS');
  const oldTag = warm.h.etag;
  const s = await get(q('/cars'), { headers: bump(1) });
  assert.equal(s.status, 200); assert.equal(state(s), 'STALE');
  assert.equal(s.h.etag, oldTag, 'stale response carries the old version ETag');
  assert.equal(s.body, warm.body);
  assert.ok(Number(/total;dur=(\d+)/.exec(s.h['server-timing'])[1]) < 100, 'stale answer is quick');
  // refresh really runs and replaces the copy
  const fresh = await until(async () => { const r = await get(q('/cars'), { headers: bump(1) }); return state(r) === 'HIT' ? r : null; });
  assert.notEqual(fresh.h.etag, oldTag); assert.equal(fresh.h.etag, oldTag.replace(/"$/, '.1"'));
  assert.equal(fresh.body, warm.body);
});

await t('ETag cannot pin a browser to the stale copy', async () => {
  const warm = await get(q('/services'));
  const oldTag = warm.h.etag;
  // browser sends the OLD etag while the edge only has the old copy (stale): must be a full 200, never a 304
  const s = await get(q('/services'), { headers: { ...bump(1), 'If-None-Match': oldTag } });
  assert.equal(s.status, 200); assert.equal(state(s), 'STALE'); assert.ok(s.body.length > 1000);
  await until(async () => state(await get(q('/services'), { headers: bump(1) })) === 'HIT');
  // after the refresh the same browser (old etag) gets the NEW copy with a new etag
  const n = await get(q('/services'), { headers: { ...bump(1), 'If-None-Match': oldTag } });
  assert.equal(n.status, 200); assert.equal(state(n), 'HIT'); assert.notEqual(n.h.etag, oldTag);
  // and a browser holding the new etag gets 304
  const m = await get(q('/services'), { headers: { ...bump(1), 'If-None-Match': n.h.etag } });
  assert.equal(m.status, 304);
});

await t('a browser already holding the current version gets 304 even if the edge copy is stale', async () => {
  const warm = await get(q('/delivery'));
  const cur = warm.h.etag.replace(/"$/, '.1"');
  const r = await get(q('/delivery'), { headers: { ...bump(1), 'If-None-Match': cur } });
  assert.equal(r.status, 304);
});

await t('burst of 12 parallel stale requests starts ONE background render', async () => {
  await get(q('/jump-start'));
  const before = Number((await get(q('/brands'))).h['x-rm-test-refreshes']);
  const rs = await Promise.all(Array.from({ length: 12 }, () => get(q('/jump-start'), { headers: bump(2) })));
  const states = rs.map(state);
  assert.ok(states.every((s) => s === 'STALE' || s === 'HIT'), states.join());
  assert.ok(states.includes('STALE'));
  await until(async () => state(await get(q('/jump-start'), { headers: bump(2) })) === 'HIT');
  const after = Number((await get(q('/brands'))).h['x-rm-test-refreshes']);
  assert.equal(after - before, 1, `refreshes started: ${after - before}`);
});

await t('a deploy (different build) is NOT served stale: it renders', async () => {
  const warm = await get(q('/workshops'));
  assert.equal(state(warm), 'MISS');
  const r = await get(q('/workshops'), { headers: { 'X-Rm-Test-Build': 'zzzzzzz' } });
  assert.equal(state(r), 'MISS'); assert.equal(r.h.etag.startsWith('W/"zzzzzzz'), true);
});

await t('404 is cached per version but never served stale', async () => {
  const p = '/no-such-page-' + RUN;
  const a = await get(p); assert.equal(a.status, 404); assert.equal(state(a), 'MISS');
  const b = await get(p); assert.equal(state(b), 'HIT');
  const c = await get(p, { headers: bump(1) }); assert.equal(c.status, 404); assert.equal(state(c), 'MISS');
});

await t('JSON API is never served stale', async () => {
  const p = `/api/search?q=brake${RUN}`;
  const a = await get(p); assert.equal(state(a), 'MISS'); assert.equal(state(await get(p)), 'HIT');
  const c = await get(p, { headers: bump(1) }); assert.equal(state(c), 'MISS');
});

await t('sitemap (xml) and robots (text) are served stale and refreshed', async () => {
  for (const p of ['/sitemap.xml', '/robots.txt']) {
    const w = await get(q(p)); assert.equal(w.status, 200, p);
    const s = await get(q(p), { headers: bump(3) });
    assert.equal(state(s), 'STALE', p + ' ' + w.h['content-type']);
    await until(async () => state(await get(q(p), { headers: bump(3) })) === 'HIT');
  }
});

await t('hosts never share copies; noindex stays on preview hosts', async () => {
  const a1 = await get(q('/brands'), { host: 'one.preview.test' });
  const a2 = await get(q('/brands'), { host: 'one.preview.test' });
  const b1 = await get(q('/brands'), { host: 'two.preview.test' });
  assert.equal(state(a1), 'MISS'); assert.equal(state(a2), 'HIT'); assert.equal(state(b1), 'MISS');
  // a stale copy of host one is not used for host two either
  const s2 = await get(q('/brands'), { host: 'three.preview.test', headers: bump(1) });
  assert.equal(state(s2), 'MISS');
  for (const r of [a1, a2, b1, s2]) assert.match(r.h['x-robots-tag'] || '', /noindex/);
  // articles host: its "/" is the guides home, not the shop home, and keeps its own entry
  const shop = await get(q('/'), { host: 'one.preview.test' });
  const art1 = await get(q('/'), { host: 'articles.one.preview.test' });
  const art2 = await get(q('/'), { host: 'articles.one.preview.test' });
  assert.notEqual(shop.body, art1.body);
  assert.equal(state(art1), 'MISS'); assert.equal(state(art2), 'HIT'); assert.equal(art2.body, art1.body);
  const artStale = await get(q('/'), { host: 'articles.one.preview.test', headers: bump(1) });
  assert.equal(state(artStale), 'STALE'); assert.equal(artStale.body, art1.body);
  await until(async () => state(await get(q('/'), { host: 'articles.one.preview.test', headers: bump(1) })) === 'HIT');
  const shopAgain = await get(q('/'), { host: 'one.preview.test' }); // shop home untouched by the articles refresh
  assert.equal(shopAgain.body, shop.body);
  // admin host: /admin pages are no-store and the public paths redirect, nothing cached
  const ad = await get('/', { host: 'admin.one.preview.test' });
  assert.ok(!state(ad), 'admin host response has no edge-cache state');
  assert.equal(ad.h['cache-control'], 'no-store');
});

await t('POST is never cached', async () => {
  for (let i = 0; i < 2; i++) {
    const r = await get(q('/brands'), { method: 'POST', headers: { 'Content-Length': '0' } });
    assert.ok(!state(r) && !r.h.etag, `POST got edge state ${state(r)}`);
  }
  const l = await get('/api/lead', { method: 'POST', headers: { 'Content-Length': '0' } });
  assert.ok(!state(l));
});

await t('/admin is never in the edge page cache and stays noindex', async () => {
  // /admin/ is a prerendered static file: Cloudflare serves it from the assets store before the Worker
  // (headers from public/_headers: max-age=0, must-revalidate). The Worker's no-store path for /admin* is
  // reached on the admin host, checked in the hosts test above.
  for (let i = 0; i < 2; i++) {
    const r = await get('/admin/');
    assert.ok(!state(r) && !r.h.etag?.startsWith('W/'), 'no edge cache state');
    assert.match(r.h['x-robots-tag'] || '', /noindex/);
    assert.ok(!/s-maxage|max-age=[1-9]/.test(r.h['cache-control'] || ''), r.h['cache-control']);
  }
  const ad = await get('/admin/enquiries/', { host: 'admin.one.preview.test' });
  assert.ok(!state(ad));
});

await t('redirects (trailing slash) are not cached or stale', async () => {
  const r = await get(q('/brands/').replace('?', '/?').replace('//?', '/?'));
  assert.ok([301, 308].includes(r.status), String(r.status)); assert.ok(!state(r));
});

console.log(`\n${passed} passed${process.exitCode ? ', SOME FAILED' : ''}`);
