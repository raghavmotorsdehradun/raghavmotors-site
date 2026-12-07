# SEO and AI search: launch-day additions (7 Dec 2026)

Google steps (Search Console, sitemap, URL inspection, Bing import, Business Profile link) are in
`/mnt/project-files/raghavmotors/go-live/google-search-console.md`. This file adds what is not there.
Do these only after raghavmotors.in serves the site with `PUBLIC_INDEXABLE=true`.

## Why Bing matters as much as Google here
- ChatGPT search runs a Bing search and picks from Bing's top results. Copilot and DuckDuckGo use Bing too.
- Claude's web search uses Brave Search; Perplexity has its own crawler plus others. Both crawl on their own: nothing to submit, robots.txt already lets them in.
- Gemini and Google AI Overviews use Google's index.
So: Google Search Console + Bing Webmaster Tools + IndexNow covers every assistant garv named.

## 1. IndexNow (Bing, ChatGPT search, Yandex, Seznam, Naver), 2 min
- Key file: `public/b1a3ec1da62e1e90291eaf4f5574ad12.txt` (public by design; it proves the list comes from the site owner).
- Check https://raghavmotors.in/b1a3ec1da62e1e90291eaf4f5574ad12.txt shows the key, then run
  `node scripts/seo/indexnow.mjs https://raghavmotors.in` (all sitemap URLs, about 10,300).
  Expect HTTP 200 or 202. Re-run after a big catalogue load, or pass single paths for a few changed pages.
- Cloudflare zone setting **Crawler Hints** (Caching > Configuration, free): turn ON. Cloudflare then sends
  IndexNow pings by itself when cached pages change. Zone change: needs the manager to clear it with garv.

## 2. Cloudflare settings that silently block AI search
On the raghavmotors.in zone (Security > Bots, and AI Crawl Control):
- "Block AI bots" / "AI Scrapers and Crawlers": OFF.
- "Manage your robots.txt" (Cloudflare managed robots.txt): OFF, or it prepends its own AI-blocking rules to ours.
- Bot Fight Mode: check with the security thread. Verified search bots pass it, but on the free plan it cannot be tuned and may challenge AI crawlers that Cloudflare has not verified. Our Worker shield already handles bad bots.
Check afterwards: `curl -A "OAI-SearchBot/1.0" -I https://raghavmotors.in/` returns 200, not 403 or a challenge.

## 3. Checks on the live domain (Claude, 5 min)
- Rich Results Test on the home page, one category, one product, /jump-start: AutoPartsStore, BreadcrumbList, Product, Service, FAQPage detected with no errors.
- `https://raghavmotors.in/llms.txt` loads.
- `site:raghavmotors.in` on Google and Bing after a week; Search Console > Pages for "Crawled, not indexed" counts.

## On-site rules kept (from earlier SEO passes)
- No town-by-town doorway pages; nearby towns are named on /delivery's search snippet, schema areaServed and llms.txt.
- No review star markup (self-serving reviews). Ratings shown on the page only, from src/content/reviews.ts.
- Preview hosts stay noindex whatever the flag says (src/lib/config.ts isIndexable).
