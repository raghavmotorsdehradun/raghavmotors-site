/**
 * Type-ahead and count endpoint for search.
 *   GET /api/search?q=brake pad            -> { items: [{ name, slug, meta, thumb }], more, help? }  (max 6; help: links for a search with no results)
 *   GET /api/search?q=..&model=..&count=1  -> { count, more }  (filter sheet: does anything match; exact when the source counts)
 * Meta line: key spec and fit, never a part number. Optional filters: category, model (slugs); brand (slug, repeatable); size (pack size, repeatable). Same rules as /search (RLS shows live parts only).
 */
import { GENERAL_FIT, fitSummary } from '../../lib/format';
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { cleanQuery, dropLookAlikes, isSearchable, pickBrands, pickSizes, resolveFilters, searchHelp } from '../../components/catalogue/lib';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600',
  'X-Content-Type-Options': 'nosniff',
};

export const GET: APIRoute = async ({ url }) => {
  const sp = url.searchParams;
  const q = cleanQuery(sp.get('q'));
  const count = sp.get('count') === '1';
  const hasFilter = !!(sp.get('category') || sp.get('brand') || sp.get('model') || sp.get('size'));
  if (!q && !hasFilter) return new Response(JSON.stringify({ items: [], more: false }), { headers: HEADERS });
  // "%", emoji, punctuation: no letters or digits means nothing to look for, never the whole catalogue.
  if (q && !isSearchable(q)) return new Response(JSON.stringify(count ? { count: 0, more: false } : { items: [], more: false }), { headers: HEADERS });
  try {
    const data = getData();
    const [f, allBrands] = await Promise.all([
      resolveFilters(data, { q, category: sp.get('category'), model: sp.get('model') }),
      sp.get('brand') ? data.getBrands() : Promise.resolve([]),
    ]);
    const brands = pickBrands(allBrands, sp);
    const sizes = pickSizes(sp);
    // A filter that names something unknown or hidden matches nothing, never everything.
    const bad = (sp.get('category') && !f.category) || (sp.get('brand') && !brands.length) || (sp.get('model') && !f.car);
    if (bad) return new Response(JSON.stringify(count ? { count: 0, more: false } : { items: [], more: false }), { headers: HEADERS });
    const res = await data.listProducts({
      q,
      categoryId: f.category?.category.id ?? null,
      brandIds: brands.map((b) => b.id),
      modelId: f.car?.model.id ?? null,
      sizes,
      limit: count ? 50 : 12,
      offset: 0,
    });
    if (count) {
      const body = typeof res.total === 'number' ? { count: res.total, more: false } : { count: res.items.length, more: res.hasMore };
      return new Response(JSON.stringify(body), { headers: HEADERS });
    }
    // meta: a key spec and the cars it fits ("Front · Fits Swift, Dzire +3"); a car named in the query comes first,
    // so the reason a part is listed shows. Part numbers stay on the product page.
    const named = ` ${q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
    const prefer = [f.car?.model.name, ...res.items.flatMap((p) => p.fitments.map((x) => x.model))]
      .filter((m): m is string => !!m && named.includes(` ${m.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `));
    // exact look-alikes (same name, same spec, same fit line) show once; twelve are read so six can still show
    const unique = dropLookAlikes(res.items, prefer);
    const items = unique.slice(0, 6).map((p) => {
      const fits = p.isUniversal ? GENERAL_FIT : fitSummary(p.fitments, { prefer, show: 2 });
      const meta = [p.keySpec, fits && !p.isUniversal ? `Fits ${fits}` : fits].filter(Boolean).join(' · ');
      return { name: p.name, slug: p.slug, meta, thumb: p.thumb?.src ?? null };
    });
    const help = !items.length && !hasFilter ? await searchHelp(data, await data.getMakes(), q) : undefined;
    return new Response(JSON.stringify({ items, more: res.hasMore || unique.length > 6, help }), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ items: [], more: false, error: true }), { status: 500, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
  }
};
