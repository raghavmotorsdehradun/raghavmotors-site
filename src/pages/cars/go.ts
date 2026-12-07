/**
 * GET /cars/go?make=<slug>&model=<slug>[&category=<slug>]: the no-JS fallback of the home "Find parts
 * for your car" form and of the /car-battery picker. Redirects to the model page, or the make page
 * when only the make is given, or /cars when nothing valid is given. `car=<make>/<model>` is the
 * one-field form (the battery picker's grouped list). `category` is kept only when it is a real
 * category slug. Checked against the real lists, so it never redirects anywhere else.
 * A static route: it wins over /cars/[make].
 */
import type { APIRoute } from 'astro';
import { getData } from '../../lib/data';
import { routes } from '../../lib/routes';
import { withQuery } from '../../components/catalogue/lib';

export const GET: APIRoute = async ({ url, redirect }) => {
  const [carMake, carModel] = (url.searchParams.get('car') ?? '').split('/');
  const make = url.searchParams.get('make') || carMake || '';
  const model = url.searchParams.get('model') || carModel || '';
  const category = url.searchParams.get('category') ?? '';
  let to: string = routes.cars;
  try {
    const data = getData();
    const m = (await data.getMakes()).find((x) => x.slug === make && x.models.length > 0);
    if (m) {
      if (m.models.some((x) => x.slug === model)) {
        const known = category ? (await data.getCategoryTree()).some((c) => c.slug === category || c.children.some((k) => k.slug === category)) : false;
        to = withQuery(routes.model(m.slug, model), { category: known ? category : null });
      } else to = routes.make(m.slug);
    }
  } catch { /* fall back to /cars */ }
  return redirect(to, 302);
};
