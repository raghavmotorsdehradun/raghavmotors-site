# Search engine submission: owner checklist

Do these after raghavmotors.in serves the real site (the build with `PUBLIC_INDEXABLE=true`). Screens change from time to time, so the steps below name what to look for, not exact buttons.

## 1. Google Search Console (raghavmotors.in is already verified)
1. Open Search Console and choose the raghavmotors.in property.
2. Find Sitemaps (left menu). Add `https://raghavmotors.in/sitemap.xml` and submit. It is an index: it lists separate files for pages, categories, cars, brands, parts and guides, so Google reports each kind on its own.
3. Status should say Success within a day. If it says "Couldn't fetch", open `https://raghavmotors.in/sitemap.xml` in a browser and check it loads.
4. After one week open Pages (Indexing). Note how many are Indexed and how many are "Crawled, currently not indexed" or "Discovered, currently not indexed". With about 9,600 parts, indexing takes weeks. Do not panic about numbers in week one.
5. Use URL Inspection on the home page, one category and one product, then Request indexing for each.
6. Check again after a month. Pages with no photo and no car list are the ones Google is most likely to skip; the report to the project lead lists how many there are.

## 2. Bing Webmaster Tools
1. Sign in at Bing Webmaster Tools. Choose to import the site from Google Search Console (this avoids a new verification).
2. Under Sitemaps, make sure `https://raghavmotors.in/sitemap.xml` is listed; add it if not.
3. Bing feeds ChatGPT search, Copilot and DuckDuckGo, so this matters as much as Google.

## 3. Apple Business Connect
1. Sign in at Apple Business Connect with an Apple Account and add the business (Raghav Motors, 87 Rajpur Road, Dilaram Bazaar, Dehradun 248001).
2. Use the same name, address, phones (9719191710, 7536013474) and hours (10 AM to 8 PM, all 7 days) as on the website. Add the website address and a few photos. Apple will ask to verify by phone or similar.
3. This puts the shop on Apple Maps and in Siri answers.

## 4. IndexNow after a release (Bing and others; Google ignores it)
The key file is already in `public/` and is served at `https://raghavmotors.in/b1a3ec1da62e1e90291eaf4f5574ad12.txt`. It is public on purpose.
1. Check dry first (sends nothing): `node scripts/indexnow.mjs https://raghavmotors.in`
2. It prints how many addresses it found in the sitemaps. If the number looks right, send: `node scripts/indexnow.mjs https://raghavmotors.in --send`
3. HTTP 200 or 202 means accepted. For a few changed pages only: `node scripts/indexnow.mjs https://raghavmotors.in /delivery /part/some-part --send`
4. Run it after a big catalogue load or a redesign, not after every small edit.

## 5. Keeping sitemap dates honest
The parts sitemap says each part changed on the day the bundled catalogue was last regenerated, or later if the shop edited that part in the admin. After the catalogue is rebuilt and committed, run `node scripts/stamp-catalogue-date.mjs` and commit the file it changes (`src/lib/seo/catalogue-date.ts`).
