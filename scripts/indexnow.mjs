#!/usr/bin/env node
/**
 * IndexNow submission (Bing, and through it ChatGPT search and Copilot; also Yandex, Seznam, Naver).
 * Google does not use IndexNow: it reads the sitemap.
 *
 *   node scripts/indexnow.mjs https://raghavmotors.in                 DRY RUN: counts and shows what would be sent
 *   node scripts/indexnow.mjs https://raghavmotors.in --send          really sends, in batches of 10,000
 *   node scripts/indexnow.mjs https://raghavmotors.in /delivery /part/x --send   only those paths
 *
 * Reads the live /sitemap.xml and every sitemap it lists (or uses the paths you give). Nothing is
 * sent unless --send is present. Before sending it checks that https://<site>/<key>.txt serves the
 * key, because IndexNow rejects the list otherwise. The key is public by design (it lives in
 * public/<key>.txt); it is the same key scripts/seo/indexnow.mjs uses, so there is only one key file.
 * Run it only against the real domain once it serves the site with PUBLIC_INDEXABLE=true.
 */
const KEY = 'b1a3ec1da62e1e90291eaf4f5574ad12';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10000;

const args = process.argv.slice(2);
const send = args.includes('--send');
const [site, ...paths] = args.filter((a) => a !== '--send');
if (!site || !/^https:\/\//.test(site)) {
  console.error('Usage: node scripts/indexnow.mjs https://<domain> [/path ...] [--send]   (dry run unless --send)');
  process.exit(1);
}
const { origin, host } = new URL(site);

async function text(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'raghavmotors-indexnow/1.0' } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}
const locs = (xml) => [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));

let urls = [];
if (paths.length) urls = paths.map((p) => new URL(p, origin).href);
else for (const sm of locs(await text(`${origin}/sitemap.xml`))) urls.push(...locs(await text(sm)));
urls = [...new Set(urls)].filter((u) => new URL(u).host === host);
console.log(`${urls.length} URLs for ${host} in ${Math.ceil(urls.length / BATCH)} batch(es)`);

if (!send) {
  console.log(urls.slice(0, 10).join('\n'));
  console.log(`\nDRY RUN: nothing was sent. Add --send to submit to ${ENDPOINT}.`);
  process.exit(0);
}

const served = (await text(`${origin}/${KEY}.txt`)).trim();
if (served !== KEY) throw new Error(`Key file at ${origin}/${KEY}.txt does not hold the key`);
for (let i = 0; i < urls.length; i += BATCH) {
  const urlList = urls.slice(i, i + BATCH);
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, keyLocation: `${origin}/${KEY}.txt`, urlList }),
  });
  console.log(`batch ${i / BATCH + 1}: ${urlList.length} URLs -> HTTP ${r.status} ${await r.text()}`);
  if (r.status !== 200 && r.status !== 202) process.exitCode = 1;
}
