# scripts/seo/

Search engine helper, run by hand.

## Files
- `indexnow.mjs`: tells Bing (and through it ChatGPT search and Copilot), Yandex, Seznam and Naver about the site's pages via IndexNow (Google does not use it; it reads the sitemap). Usage: `node scripts/seo/indexnow.mjs https://<domain> [/path ...] [--dry]`. With no paths it reads `/sitemap.xml` and every sitemap it lists. First checks that `https://<domain>/<KEY>.txt` returns the key, then POSTs up to 10,000 URLs per batch to `api.indexnow.org`; HTTP 200 or 202 means accepted. `--dry` prints the count and the first 20 URLs.

## Gotchas and rules
- Run only after the real domain serves the site with `PUBLIC_INDEXABLE=true` (launch day, and after big catalogue changes). See `docs/seo-launch.md`.
- The `KEY` constant must match the file `public/b1a3ec1da62e1e90291eaf4f5574ad12.txt`; a new key needs a new file and the old one removed.
