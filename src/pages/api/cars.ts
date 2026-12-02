/**
 * GET /api/cars -> { makes: [{ slug, name, models: [[key, slug, name]] }] }
 * Makes and models with listed parts (makes in list order, models A to Z), for the "My car"
 * picker (scripts/my-car.ts), which loads it only when the visitor opens the picker.
 * key is the ?model= value (make~model when two makes share a model slug).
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
    const makes = await data.getMakes();
    // Models in alphabetical order (numbers in order: "i10" before "i20"), so a car is easy to find in the list.
    const body = {
      makes: makes
        .filter((m) => m.models.length > 0)
        .map((m) => ({ slug: m.slug, name: m.name, models: m.models.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' })).map((x) => [modelKey(makes, m, x), x.slug, x.name]) })),
    };
    return new Response(JSON.stringify(body), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ makes: [] }), { status: 503, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
  }
};
