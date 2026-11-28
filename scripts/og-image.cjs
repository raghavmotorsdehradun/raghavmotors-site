/**
 * Generates public/og-default.png (1200x630), the link-preview image, with Playwright from an
 * HTML template that uses the real self-hosted fonts and the dark design tokens (tokens.css).
 * Run: NODE_PATH=$(npm root -g) node scripts/og-image.cjs
 * Content: stacked logo lockup (src/assets/logo), one line. Nothing else (no claims, no prices).
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'public/fonts', f)).toString('base64');

const logo = fs.readFileSync(path.join(root, 'src/assets/logo/lockup-stacked-dark.svg'), 'utf8')
  .replace(/<title>.*?<\/title>/, '').replace('<svg ', '<svg width="640" ');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:SG;font-weight:400;src:url(${font('schibsted-grotesk-400.woff2')}) format('woff2')}
@font-face{font-family:SG;font-weight:500;src:url(${font('schibsted-grotesk-500.woff2')}) format('woff2')}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#0B0B0C;color:#F2F0EB;font-family:SG,sans-serif;position:relative;overflow:hidden}
.glow{position:absolute;inset:0;background:radial-gradient(70% 90% at 50% 0%,rgba(242,240,235,.10),transparent 70%)}
.frame{position:absolute;left:80px;right:80px;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;padding-bottom:30px}
.logo{display:block;line-height:0}
.line{font-weight:400;font-size:38px;letter-spacing:-.6px;color:#C9C6BE;text-align:center}
.rule{position:absolute;left:80px;right:80px;bottom:72px;height:1px;background:#3E3C39}
</style></head><body>
<div class="glow"></div>
<div class="frame">
  <div class="logo">${logo}</div>
  <div class="line">Car parts and accessories, Rajpur Road, Dehradun</div>
</div>
<div class="rule"></div>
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
