/**
 * GET /cars/go?make=<slug>&model=<slug>: the no-JS fallback of the home "Find parts for your car"
 * form. Redirects to the model page, or the make page when only the make is given, or /cars when
 * nothing valid is given. Checked against the real list, so it never redirects anywhere else.
 * A static route: it wins over /cars/[make].
 */
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { routes } from '../../lib/routes';

export const GET: APIRoute = async ({ url, redirect }) => {
  const make = url.searchParams.get('make') ?? '';
  const model = url.searchParams.get('model') ?? '';
  let to: string = routes.cars;
  try {
    const m = (await getData().getMakes()).find((x) => x.slug === make && x.models.length > 0);
    if (m) to = m.models.some((x) => x.slug === model) ? routes.model(m.slug, model) : routes.make(m.slug);
  } catch { /* fall back to /cars */ }
  return redirect(to, 302);
};
