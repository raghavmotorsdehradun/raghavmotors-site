/**
 * Sitemaps (SEO plan, 2 Dec 2026): one index at /sitemap.xml pointing at one file per kind of page,
 * so Search Console reports indexing per kind (pages, categories, cars, brands, parts).
 * Only indexable pages go in: filtered views, search and empty car pages stay out.
 */
import { getData } from '../data';
import { absoluteUrl } from '../config';
import { routes } from '../routes';
import { services } from '../../content/shop';
import { getArticles, guidesAbsolute, isoDate, TOPIC_ORDER, byTopic } from '../articles';
import { brandGroups, brandsWithParts } from '../../components/brand/lib';

export const SITEMAPS = ['pages', 'categories', 'cars', 'brands', 'parts', 'articles'] as const;
export type SitemapName = (typeof SITEMAPS)[number];

/** `abs`: full address when the page is not on the main host (car guides on their own sub-domain). */
interface Url { path: string; lastmod?: string; abs?: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const HEADERS = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' };

export function sitemapIndex(): Response {
  const rows = SITEMAPS.map((n) => `  <sitemap><loc>${esc(absoluteUrl(`/sitemap-${n}.xml`))}</loc></sitemap>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</sitemapindex>\n`;
  return new Response(xml, { headers: HEADERS });
}

async function urlsFor(name: SitemapName): Promise<Url[]> {
  const data = getData();
  switch (name) {
    case 'pages':
      return [routes.home, routes.categories, routes.cars, routes.brands, routes.jumpStart, routes.services, ...services.filter((x) => x.slug !== 'accessories').map((x) => routes.service(x.slug)), routes.delivery, routes.workshops, routes.orderService, routes.request, routes.contact].map((path) => ({ path }));
    case 'categories': {
      const tree = await data.getCategoryTree();
      return tree.flatMap((c) => [{ path: routes.category(c.slug) }, ...c.children.map((k) => ({ path: routes.category(k.slug) }))]);
    }
    case 'cars': {
      const [makes, counts] = await Promise.all([data.getMakes(), data.getCarPartCounts()]);
      // model pages with no parts are noindexed, so they stay out; so does a make with no such model
      return makes.flatMap((m) => {
        const live = m.models.filter((md) => (counts.models.get(md.id) ?? 0) > 0);
        return live.length ? [{ path: routes.make(m.slug) }, ...live.map((md) => ({ path: routes.model(m.slug, md.slug) }))] : [];
      });
    }
    case 'brands': {
      // Each brand's page, plus the brand x category pages the /brands groups link to.
      const [brands, tree] = await Promise.all([data.getBrands(), data.getCategoryTree()]);
      const list = await brandsWithParts(data, brands);
      const groups = await brandGroups(data, tree, list);
      return [
        ...list.map(({ brand }) => ({ path: routes.brand(brand.slug) })),
        ...groups.flatMap((g) => g.brands.filter((b) => b.href.includes('?')).map((b) => ({ path: b.href }))),
      ];
    }
    case 'articles': {
      const all = await getArticles();
      const newest = all[0];
      if (!newest) return [];
      const row = (sub: string, a: (typeof all)[number]): Url => ({ path: '/articles' + sub, abs: guidesAbsolute(sub), lastmod: isoDate(a.data.updated ?? a.data.published) });
      return [
        row('', newest),
        ...TOPIC_ORDER.flatMap((t) => { const l = byTopic(all, t)[0]; return l ? [row(`/topic/${t}`, l)] : []; }),
        ...all.map((a) => row(`/${a.id}`, a)),
      ];
    }
    case 'parts': {
      const products = await data.listProductSlugs();
      // A lastmod that is the same for every part says nothing (search engines then ignore it):
      // keep it only when the dates differ, i.e. when the source knows when each part really changed.
      const varied = new Set(products.map((p) => p.updatedAt)).size > 1;
      return products.map((p) => ({ path: routes.product(p.slug), lastmod: varied ? p.updatedAt : undefined }));
    }
  }
}

export async function sitemap(name: SitemapName): Promise<Response> {
  const seen = new Set<string>();
  const rows = (await urlsFor(name))
    .filter((u) => (seen.has(u.path) ? false : (seen.add(u.path), true)))
    .map((u) => {
      const lm = u.lastmod && !Number.isNaN(Date.parse(u.lastmod)) ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : '';
      return `  <url><loc>${esc(u.abs ?? absoluteUrl(u.path))}</loc>${lm}</url>`;
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: HEADERS });
}
