#!/usr/bin/env node
/**
 * Render an article hero from our own part drawings (public/cat-art/*.svg) on the dark stage.
 * Use when no good openly licensed photo exists.
 *
 * Usage: node scripts/articles/render_art.cjs <slug> <art> [<art> ...]
 *   e.g. node scripts/articles/render_art.cjs gas-struts-bonnet-boot gas-springs
 * Writes public/articles/img/<slug>-1200.webp, -800.webp, -400.webp (3:2).
 * Frontmatter: credit "Raghav Motors", license "Raghav Motors illustration",
 * sourceUrl "https://raghavmotors-site.shop-raghavmotors.workers.dev/articles".
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [slug, ...arts] = process.argv.slice(2);
if (!slug || !arts.length) { console.error('usage: render_art.cjs <slug> <art> [<art> ...]'); process.exit(1); }
const root = path.join(__dirname, '..', '..');
const svgs = arts.map((a) => {
  const f = path.join(root, 'public', 'cat-art', a + '.svg');
  if (!fs.existsSync(f)) { console.error('no drawing: ' + a); process.exit(1); }
  return fs.readFileSync(f, 'utf8').replace(/ id="/g, ` id="${a}-`).replace(/url\(#/g, `url(#${a}-`).replace(/href="#/g, `href="#${a}-`);
});
const size = arts.length === 1 ? 560 : arts.length === 2 ? 440 : 340;
const html = `<!doctype html><html><body style="margin:0">
<div style="width:1200px;height:800px;position:relative;overflow:hidden;
 background:radial-gradient(ellipse 70% 60% at 50% 42%, #1a1b1e 0%, #0d0d0f 55%, #050506 100%);
 display:flex;align-items:center;justify-content:center;gap:40px">
 ${svgs.map((s) => `<div style="position:relative;width:${size}px;height:${size}px">
   <div style="position:absolute;left:12%;right:12%;bottom:4%;height:9%;border-radius:50%;
     background:radial-gradient(ellipse at center, rgba(190,230,40,.28), rgba(190,230,40,0) 70%);filter:blur(6px)"></div>
   <div style="position:absolute;inset:0">${s.replace('<svg ', `<svg style="width:100%;height:100%;filter:drop-shadow(0 18px 24px rgba(0,0,0,.6))" `)}</div>
 </div>`).join('')}
</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
  await page.setContent(html);
  const tmp = path.join(require('os').tmpdir(), `art-${slug}.png`);
  await page.screenshot({ path: tmp });
  await browser.close();
  const py = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
for s in (1200, 800, 400):
    o = im if s == 1200 else im.resize((s, round(s*2/3)), Image.LANCZOS)
    o.save(f"{sys.argv[2]}-{s}.webp", 'WEBP', quality=80, method=6)
`;
  execFileSync('python3', ['-I', '-c', py, tmp, path.join(root, 'public', 'articles', 'img', slug)]);
  console.log(`/articles/img/${slug}-1200.webp`);
})();
