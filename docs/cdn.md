# Fixed images on the CDN (img.raghavmotors.in)

garv, 7 Dec 2026: every image that stays fixed on the site loads from the CDN. That is the R2 bucket
`rm-photos` (Cloudflare, free tier: 10 GB, no egress fees) on the custom domain `img.raghavmotors.in`.

## What goes there
`public/catalogue-img` (product photos), `public/brands`, `public/makes`, `public/cat-art`, `public/photos`,
`public/articles/img`, `public/instagram` (list in `scripts/cdn-lib.mjs`). The site logo is already a
content-hashed `/_astro` file. Favicons, `og-default.png`, `/sample` drawings, fonts and the admin's
cut-out model stay on the Worker. Admin-uploaded photos go through `/img` (Supabase) as before.

## How a URL is chosen
Every fixed-image URL goes through `img()` in `src/lib/img.ts`. With `PUBLIC_IMG_BASE` set
(`.env.production`), `img('/brands/bosch.webp')` returns `https://img.raghavmotors.in/brands/bosch.<hash>.webp`,
but only when that file's hash is in `src/lib/cdn/uploaded.json` and matches the file in `public/` today
(checked at build time in `astro.config.mjs` via `buildCdnMap`). Otherwise it returns the site path, so a new
or changed image that is not uploaded yet still loads from the Worker. No broken images either way.

R2 keys: fixed images carry a 10-hex content hash in the name (`brands/bosch.3f9a0c12de.webp`);
`catalogue-img` names are already content-hashed. Every object is stored with
`Cache-Control: public, max-age=31536000, immutable`, which the Cloudflare edge and browsers follow.
A changed picture gets a new key, so the year-long cache never shows an old one. Old keys stay in R2
(pages cached before the change still point at them).

## Adding or changing images
1. Commit the image in `public/` as usual. It loads from the Worker at first.
2. Run `CLOUDFLARE_API_TOKEN=... node scripts/cdn-upload.mjs` (token with Workers R2 Storage: Edit). It
   uploads only new or changed files and updates `src/lib/cdn/uploaded.json`.
3. Commit `uploaded.json` and push. The next build moves those images to the CDN.

Use `--dry` to see what would go. `--extra <dir> --prefix masters/` uploads a folder as is (for example the
1200 px product masters), without recording it.

## One-time setup (7 Dec 2026, done)
- First upload 7 Dec 2026: all 6,723 site images, plus 1,433 r5 product masters under `masters/` (1200 px, not used by pages).
- The script paces itself under the Cloudflare API limit (1,200 calls per 5 minutes): about 4 files a second.
- No Cache Rule needed: the edge caches GET requests for these file types (cf-cache-status HIT).
- Bucket `rm-photos` (private, Asia Pacific) created 6 Dec 2026.
- Custom domain: `POST /accounts/<acct>/r2/buckets/rm-photos/domains/custom` with
  `{"domain":"img.raghavmotors.in","zoneId":"<raghavmotors.in zone>","enabled":true,"minTLS":"1.2"}`.
- CSP `img-src` allows `https://img.raghavmotors.in` (`public/_headers` and `src/lib/security/headers.ts`).

## Check
Open the home, brands, a car and a category page: images come from img.raghavmotors.in, and a second load
shows `cf-cache-status: HIT`.
