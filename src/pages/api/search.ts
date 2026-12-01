/**
 * Type-ahead and count endpoint for search.
 *   GET /api/search?q=brake pad            -> { items: [{ name, slug, meta, thumb }], more }  (max 6)
 *   GET /api/search?q=..&model=..&count=1  -> { count, more }  (filter sheet "Show N parts"; exact when the source counts)
 * Optional filters: category, model (slugs); brand (slug, repeatable); size (pack size, repeatable). Same rules as /search (RLS shows live parts only).
 */
import { shortMake } from '../../lib/format';
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { cleanQuery, pickBrands, pickSizes, resolveFilters } from '../../components/catalogue/lib';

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
      limit: count ? 50 : 6,
      offset: 0,
    });
    if (count) {
      const body = typeof res.total === 'number' ? { count: res.total, more: false } : { count: res.items.length, more: res.hasMore };
      return new Response(JSON.stringify(body), { headers: HEADERS });
    }
    // meta: the car makers it fits ("Fits Honda, Maruti +3"). Part numbers stay on the product page.
    const items = res.items.map((p) => {
      const makers = [...new Set(p.fitments.map((f) => shortMake(f.make)))];
      const meta = p.isUniversal ? 'Fits all cars' : makers.length ? `Fits ${makers.slice(0, 2).join(', ')}${makers.length > 2 ? ` +${makers.length - 2}` : ''}` : '';
      return { name: p.name, slug: p.slug, meta, thumb: p.thumb?.src ?? null };
    });
    return new Response(JSON.stringify({ items, more: res.hasMore }), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ items: [], more: false, error: true }), { status: 500, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
  }
};
