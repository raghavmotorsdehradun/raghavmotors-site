/**
 * Generates public/og-default.png (1200x630) with Playwright from an HTML template that uses
 * the real self-hosted fonts. Run: NODE_PATH=$(npm root -g) node scripts/og-image.cjs
 * Address and name are the shop's real facts (CLAUDE.md); nothing else is on the image.
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'public/fonts', f)).toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:SG;font-weight:500;src:url(${font('schibsted-grotesk-500.woff2')}) format('woff2')}
@font-face{font-family:SG;font-weight:600;src:url(${font('schibsted-grotesk-600.woff2')}) format('woff2')}
@font-face{font-family:SG;font-weight:400;src:url(${font('schibsted-grotesk-400.woff2')}) format('woff2')}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#0B0B0C;color:#F2F0EB;font-family:SG,sans-serif;position:relative;overflow:hidden}
.mark{position:absolute;left:72px;top:64px;font-weight:600;font-size:34px;letter-spacing:-1.2px}
.h{position:absolute;left:72px;top:190px;font-weight:500;font-size:150px;line-height:.98;letter-spacing:-7px}
.rule{position:absolute;left:72px;right:72px;bottom:118px;height:1px;background:#3a3a3b}
.addr{position:absolute;left:72px;bottom:62px;font-size:28px;letter-spacing:-.4px;color:#C8C5BE;font-weight:400}
</style></head><body>
<div class="mark">Raghav Motors</div>
<div class="h">Car parts,<br>found fast.</div>
<div class="rule"></div>
<div class="addr">87 Rajpur Road, Dilaram Bazaar, Dehradun 248001</div>
</body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(root, 'public/og-default.png') });
  await b.close();
  console.log('wrote public/og-default.png');
})();
