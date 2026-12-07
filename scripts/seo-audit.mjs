#!/usr/bin/env node
/**
 * SEO audit of every product page. Plain node, no dependencies.
 *   node scripts/seo-audit.mjs http://127.0.0.1:4321 [--limit 500] [--concurrency 4] [--json out.json]
 * Reads /sitemap-parts.xml, fetches each page and reports: duplicate titles, descriptions and H1s,
 * long titles (over 65 characters), short descriptions (under 70), and thin pages (no photo, no
 * fitment, no specs) from the page's own Product JSON-LD. The site's page title is shown as the
 * <title> tag holds it. Fetches are read-only GETs; keep the concurrency low on a shared server.
 */
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const base = (args.find((a) => /^https?:\/\//.test(a)) ?? '').replace(/\/$/, '');
if (!base) { console.error('Usage: node scripts/seo-audit.mjs <base-url> [--limit N] [--concurrency N] [--json file]'); process.exit(1); }
const limit = Number(opt('--limit', 0)) || Infinity;
const conc = Math.min(Number(opt('--concurrency', 4)) || 4, 8);

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(+n));
const first = (re, html) => { const m = html.match(re); return m ? decode(m[1].trim()) : ''; };

const sm = await (await fetch(`${base}/sitemap-parts.xml`)).text();
const paths = [...sm.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => new URL(m[1]).pathname).slice(0, limit);
console.log(`${paths.length} product pages from ${base}/sitemap-parts.xml`);

const rows = [];
let next = 0;
async function worker() {
  while (next < paths.length) {
    const path = paths[next++];
    let html = '';
    try { const r = await fetch(base + path); html = await r.text(); } catch { rows.push({ path, error: true }); continue; }
    let product = null;
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { const j = JSON.parse(m[1]); for (const o of [].concat(j)) if (o && o['@type'] === 'Product') product = o; } catch { /* counted below */ }
    }
    rows.push({
      path,
      title: first(/<title>([\s\S]*?)<\/title>/, html),
      description: first(/<meta name="description" content="([^"]*)"/, html),
      h1: first(/<h1[^>]*>([\s\S]*?)<\/h1>/, html).replace(/<[^>]+>/g, ''),
      canonical: first(/<link rel="canonical" href="([^"]*)"/, html),
      noPhoto: !(product && product.image && product.image.length),
      noFit: !(product && product.isAccessoryOrSparePartFor && product.isAccessoryOrSparePartFor.length) && !/General fit/.test(html),
      noSpecs: !(product && product.additionalProperty && product.additionalProperty.length),
      noJsonLd: !product,
    });
  }
}
await Promise.all(Array.from({ length: conc }, worker));
rows.sort((a, b) => a.path.localeCompare(b.path));

const ok = rows.filter((r) => !r.error);
const dups = (key) => {
  const m = new Map();
  for (const r of ok) { const k = r[key].toLowerCase(); if (k) m.set(k, [...(m.get(k) ?? []), r.path]); }
  return [...m.entries()].filter(([, v]) => v.length > 1);
};
const sum = (list) => list.reduce((n, [, v]) => n + v.length, 0);
const show = (title, list) => {
  console.log(`\n${title}: ${list.length} groups, ${sum(list)} pages`);
  for (const [k, v] of list.slice(0, 8)) console.log(`  x${v.length} "${k.slice(0, 110)}"  e.g. ${v.slice(0, 2).join(' , ')}`);
};
console.log(`fetched ${ok.length}, errors ${rows.length - ok.length}, no Product JSON-LD ${ok.filter((r) => r.noJsonLd).length}`);
show('Duplicate titles', dups('title'));
show('Duplicate descriptions', dups('description'));
show('Duplicate H1s (names shared by several products, expected; the title and description tell them apart)', dups('h1'));
const long = ok.filter((r) => r.title.length > 65);
const short = ok.filter((r) => r.description.length < 70);
const longDesc = ok.filter((r) => r.description.length > 160);
console.log(`\nTitles over 65 characters: ${long.length}`); long.slice(0, 5).forEach((r) => console.log(`  ${r.title.length}  ${r.title}`));
console.log(`Descriptions under 70 characters: ${short.length}`); short.slice(0, 5).forEach((r) => console.log(`  ${r.description.length}  ${r.description}`));
console.log(`Descriptions over 160 characters: ${longDesc.length}`);
console.log(`Missing title: ${ok.filter((r) => !r.title).length}, missing description: ${ok.filter((r) => !r.description).length}, missing canonical: ${ok.filter((r) => !r.canonical).length}`);
const thin = (f) => ok.filter(f).length;
console.log(`\nThin pages (from the page's own JSON-LD)`);
console.log(`  no photo: ${thin((r) => r.noPhoto)}`);
console.log(`  no fitment (and not general fit): ${thin((r) => r.noFit)}`);
console.log(`  no specs: ${thin((r) => r.noSpecs)}`);
console.log(`  no photo and no fitment and no specs: ${thin((r) => r.noPhoto && r.noFit && r.noSpecs)}`);
console.log(`  at least two of the three missing: ${thin((r) => r.noPhoto + r.noFit + r.noSpecs >= 2)}`);
console.log(`  all three present: ${thin((r) => !r.noPhoto && !r.noFit && !r.noSpecs)}`);
const out = opt('--json', '');
if (out) writeFileSync(out, JSON.stringify(rows));
