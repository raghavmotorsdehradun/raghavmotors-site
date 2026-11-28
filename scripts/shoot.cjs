/**
 * Screenshot + audit helper for review round 2 (frontend builders).
 * Usage (built site served by wrangler dev or astro dev on PORT):
 *   PW=$(npm root -g)/playwright BASE=http://127.0.0.1:4401 OUT=docs/screenshots PAGES=/categories,/category/brakes node scripts/shoot.cjs
 * For each page at 360x800 and 1440x900: full-page PNG after scrolling (reveals fire), horizontal
 * overflow, the 6 lowest text-contrast pairs, console errors. Home ('/') also gets scroll-position
 * shots, a reduced-motion pass, the search overlay and the phone menu.
 * Uses the pre-installed Chromium (PLAYWRIGHT_BROWSERS_PATH). Never run `playwright install`.
 */
const { chromium } = require(process.env.PW);
const BASE = process.env.BASE || 'http://127.0.0.1:4400';
const OUT = process.env.OUT || 'docs/screenshots';
const pages = (process.env.PAGES || '/,/dev/kit').split(',');
const sizes = [[360, 800], [1440, 900]];
(async () => {
  const browser = await chromium.launch();
  for (const reduced of [false, true]) {
    for (const [w, h] of sizes) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
      for (const path of pages) {
        if (reduced && path !== '/') continue;
        const page = await ctx.newPage();
        const errs = [];
        page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
        page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
        page.on('requestfailed', (r) => errs.push('reqfail: ' + r.url()));
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        const name = (path === '/' ? 'home' : path.replace(/\//g, '_').replace(/^_/, '')) + `-${w}` + (reduced ? '-reduced' : '');
        if (path === '/') {
          for (const y of [0, 350, 750]) {
            await page.evaluate((y) => window.scrollTo(0, y), y);
            await page.waitForTimeout(400);
            await page.screenshot({ path: `${OUT}/${name}-y${y}.png` });
          }
          const t = await page.evaluate(() => ({ rig: document.querySelector('[data-rig]')?.style.transform || '', tone: document.querySelector('.site-header')?.dataset.tone }));
          console.log(name, 'after scroll 750:', JSON.stringify(t));
        }
        // walk the page so reveals fire
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < H; y += h / 2) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(120); }
        await page.waitForTimeout(900);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(300);
        const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth,
          wide: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > window.innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[data-band]'); }).slice(0, 5).map((e) => e.tagName + '.' + e.className) }));
        // contrast audit of visible text
        const low = await page.evaluate(() => {
          const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]), m[3] ?? 1]; };
          const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; const m = b.match(/[\d.]+/g); if (m && (m[3] === undefined || Number(m[3]) > 0.5)) return b; } return 'rgb(11,11,12)'; };
          const out = [];
          for (const el of document.querySelectorAll('body *')) {
            if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
            const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
            if (el.closest('dialog:not([open])') || el.closest('details:not([open]) > div')) continue;
            const [lf] = lum(cs.color); const [lb] = lum(bgOf(el));
            const ratio = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
            out.push({ ratio: +ratio.toFixed(2), t: el.textContent.trim().slice(0, 40), c: cs.color, b: bgOf(el) });
          }
          out.sort((a, b) => a.ratio - b.ratio);
          return out.slice(0, 6);
        });
        await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
        console.log(name, 'overflow', JSON.stringify(over), '\n  lowest contrast', JSON.stringify(low), '\n  console', JSON.stringify(errs));
        if (path === '/' && !reduced) {
          await page.click('[data-search-open]');
          await page.waitForTimeout(400);
          const st = await page.evaluate(() => ({ open: document.querySelector('[data-search-dialog]')?.open, focus: document.activeElement?.id }));
          console.log(name, 'search overlay', JSON.stringify(st));
          await page.screenshot({ path: `${OUT}/${name}-search.png` });
          await page.keyboard.press('Escape');
          if (w === 360) {
            await page.click('.menu summary'); await page.waitForTimeout(300);
            await page.screenshot({ path: `${OUT}/${name}-menu.png` });
          }
        }
        await page.close();
      }
      await ctx.close();
    }
  }
  await browser.close();
})();
