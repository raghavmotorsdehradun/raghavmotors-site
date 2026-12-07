#!/usr/bin/env node
/**
 * Tell Bing (and through it ChatGPT search and Copilot), Yandex, Seznam and Naver about the site's
 * pages via IndexNow (https://www.indexnow.org). ChatGPT search reads Bing's index, so a page Bing
 * knows about sooner can be quoted sooner. Google does not use IndexNow: it reads the sitemap.
 *
 * Run once on launch day, after the real domain serves the site with PUBLIC_INDEXABLE=true, and
 * again after a big catalogue change:
 *   node scripts/seo/indexnow.mjs https://raghavmotors.in            # every URL in the sitemaps
 *   node scripts/seo/indexnow.mjs https://raghavmotors.in /delivery /category/batteries
 *   add --dry to print what would be sent.
 *
 * The key is public by design: IndexNow checks that https://<host>/<key>.txt holds the same text,
 * which proves the site owner sent the list. It lives in public/<key>.txt. A new key just needs a
 * new file there (and the old one deleted).
 */
const KEY = 'b1a3ec1da62e1e90291eaf4f5574ad12';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const [site, ...paths] = args.filter((a) => a !== '--dry');
if (!site || !/^https:\/\//.test(site)) {
  console.error('Usage: node scripts/seo/indexnow.mjs https://<domain> [/path ...] [--dry]');
  process.exit(1);
}
const origin = new URL(site).origin;
const host = new URL(site).host;

async function text(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'raghavmotors-indexnow/1.0' } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}
const locs = (xml) => [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => m[1]);

// The key file must be live first, or IndexNow rejects the whole list.
const served = (await text(`${origin}/${KEY}.txt`)).trim();
if (served !== KEY) throw new Error('Key file not served correctly at ' + `${origin}/${KEY}.txt`);

let urls;
if (paths.length) {
  urls = paths.map((p) => new URL(p, origin).href);
} else {
  urls = [];
  for (const sm of locs(await text(`${origin}/sitemap.xml`))) urls.push(...locs(await text(sm)));
}
urls = [...new Set(urls)].filter((u) => new URL(u).host === host);
console.log(`${urls.length} URLs for ${host}`);
if (dry) { console.log(urls.slice(0, 20).join('\n')); process.exit(0); }

// IndexNow takes up to 10,000 URLs a request. 200 or 202 = accepted.
for (let i = 0; i < urls.length; i += 10000) {
  const urlList = urls.slice(i, i + 10000);
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, keyLocation: `${origin}/${KEY}.txt`, urlList }),
  });
  console.log(`batch ${i / 10000 + 1}: ${urlList.length} URLs -> HTTP ${r.status} ${await r.text()}`);
  if (r.status !== 200 && r.status !== 202) process.exitCode = 1;
}
