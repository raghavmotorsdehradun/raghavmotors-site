/**
 * Truthful "last changed" date for sitemap lastmod.
 *
 * What we know: the bundled catalogue (src/lib/data/catalogue.gen.json) is rebuilt in batches, and
 * every page built from it changes when that file changes. The file holds no per-product change
 * dates, so one honest date for the whole catalogue is the day the file was last regenerated.
 * Products edited in the admin panel carry their own, later, updatedAt from Supabase; those win.
 *
 * Why a constant: the Worker must not read git at request time, and Cloudflare builds from a
 * shallow clone, so `git log` is not reliable there. The date is committed here and refreshed by
 * `node scripts/stamp-catalogue-date.mjs` (run it after the catalogue is rebuilt and committed;
 * it reads the last commit date of catalogue.gen.json). A stale date is harmless but understates
 * how fresh the pages are: it never claims a change that did not happen.
 */
export const CATALOGUE_DATE = '2026-12-07T15:57:37+00:00';

/**
 * lastmod for a page whose content comes from the bundled catalogue: the later of the page's own
 * updatedAt (shop edits) and the catalogue date. Undefined or unparseable dates fall back to the
 * catalogue date. Use it for any sitemap case built from catalogue data (parts, categories, cars,
 * brands); do not use it for pages whose text is edited by hand (use that file's own date).
 */
export function lastmodFor(updatedAt?: string | null, catalogueDate: string = CATALOGUE_DATE): string {
  const own = updatedAt ? Date.parse(updatedAt) : NaN;
  const cat = Date.parse(catalogueDate);
  return new Date(Number.isNaN(own) ? cat : Math.max(own, cat)).toISOString();
}
