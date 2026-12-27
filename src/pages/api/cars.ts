/**
 * GET /api/cars -> { makes: [{ slug, name, logo, models: [[key, slug, name, years]], top: [index, ...] }] }
 * Makes and models with listed parts (makes in list order, models A to Z), for the "My car"
 * picker (scripts/my-car.ts), which loads it only when the visitor opens the picker, and for the home
 * car finder (scripts/find-by-car.ts). `top` is the same models best known first, as indexes into
 * `models` (content/popular-cars.ts).
 * key is the ?model= value (make~model when two makes share a model slug).
 */
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { modelKey } from '../../components/catalogue/lib';
import { byPopularity } from '../../content/popular-cars';
import { makeBadge } from '../../content/make-logos';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
  'X-Content-Type-Options': 'nosniff',
};

const years = (a: number | null, b: number | null) => (a && b ? (a === b ? `${a}` : `${a} to ${b}`) : a ? `From ${a}` : b ? `Up to ${b}` : '');

export const GET: APIRoute = async () => {
  try {
    const data = getData();
    const [makes, counts] = await Promise.all([data.getMakes(), data.getCarPartCounts()]);
    // Models in alphabetical order (numbers in order: "i10" before "i20"), so a car is easy to find in the list.
    const body = {
      makes: makes
        .filter((m) => m.models.length > 0)
        .map((m) => {
          const models = m.models.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }));
          return {
            slug: m.slug,
            name: m.name,
            logo: makeBadge(m.slug)?.srcSm,
            models: models.map((x) => [modelKey(makes, m, x), x.slug, x.name, years(x.year_from, x.year_to)]),
            top: byPopularity(m.slug, models, (x) => counts.models.get(x.id) ?? 0).map((x) => models.indexOf(x)),
          };
        }),
    };
    return new Response(JSON.stringify(body), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ makes: [] }), { status: 503, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
  }
};
