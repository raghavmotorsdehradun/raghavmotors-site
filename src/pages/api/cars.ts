/**
 * GET /api/cars -> { makes: [{ slug, name, models: [[key, slug, name]] }] }
 * Makers and models with listed parts (makers in list order, models most-stocked first), for the "My car"
 * picker (scripts/my-car.ts), which loads it only when the visitor opens the picker.
 * key is the ?model= value (make~model when two makers share a model slug).
 */
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { modelKey } from '../../components/catalogue/lib';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
  'X-Content-Type-Options': 'nosniff',
};

export const GET: APIRoute = async () => {
  try {
    const data = getData();
    const [makes, counts] = await Promise.all([data.getMakes(), data.getCarPartCounts()]);
    // Most-stocked models first, like the Shop by car model step.
    const n = (id: string) => counts.models.get(id) ?? 0;
    const body = {
      makes: makes
        .filter((m) => m.models.length > 0)
        .map((m) => ({ slug: m.slug, name: m.name, models: m.models.map((x, i) => ({ x, i })).sort((a, b) => n(b.x.id) - n(a.x.id) || a.i - b.i).map(({ x }) => [modelKey(makes, m, x), x.slug, x.name]) })),
    };
    return new Response(JSON.stringify(body), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ makes: [] }), { status: 503, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
  }
};
