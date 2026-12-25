/**
 * Sitemaps (SEO plan, 2 Dec 2026): one index at /sitemap.xml pointing at one file per kind of page,
 * so Search Console reports indexing per kind (pages, categories, cars, brands, parts).
 * Only indexable pages go in: filtered views, search and empty car pages stay out.
 */
import { getData } from '../data';
import { absoluteUrl } from '../config';
import { routes } from '../routes';
import { services } from '../../content/shop';
import { towns } from '../../content/towns';
import { getArticles, guidesAbsolute, isoDate, TOPIC_ORDER, byTopic } from '../articles';
import { brandGroups, brandsWithParts } from '../../components/brand/lib';
import { lastmodFor } from './catalogue-date';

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
      return [routes.home, routes.categories, routes.cars, routes.brands, routes.jumpStart, routes.carBattery, routes.services, ...services.filter((x) => x.slug !== 'accessories').map((x) => routes.service(x.slug)), routes.delivery, ...towns.map((t) => routes.deliveryTown(t.slug)), routes.workshops, routes.request, routes.contact].map((path) => ({ path }));
    case 'categories': {
      const tree = await data.getCategoryTree();
      const lastmod = lastmodFor(); // lists of catalogue parts: they change when the catalogue does
      // a single type repeats its category exactly: the type page points here with its canonical, so it stays out
      return tree.flatMap((c) => [{ path: routes.category(c.slug), lastmod }, ...(c.children.length > 1 ? c.children : []).map((k) => ({ path: routes.category(k.slug), lastmod }))]);
    }
    case 'cars': {
      const [makes, counts, tree, perModel] = await Promise.all([data.getMakes(), data.getCarPartCounts(), data.getCategoryTree(), data.getModelCategoryCounts?.() ?? Promise.resolve(null)]);
      // model pages with no parts are noindexed, so they stay out; so does a make with no such model
      return makes.flatMap((m) => {
        const live = m.models.filter((md) => (counts.models.get(md.id) ?? 0) > 0);
        if (!live.length) return [];
        // model + one top category with at least 3 parts: the same rule the model page uses to index itself
        const typed = (md: (typeof live)[number]) => {
          const row = perModel?.get(md.id);
          // all of its parts in one category: that view repeats the car's own page (canonical points there)
          if (!row || tree.filter((c) => (row[c.id] ?? 0) > 0).length < 2) return [];
          return tree.filter((c) => (row[c.id] ?? 0) >= 3).map((c) => ({ path: `${routes.model(m.slug, md.slug)}?category=${c.slug}` }));
        };
        return [{ path: routes.make(m.slug) }, ...live.flatMap((md) => [{ path: routes.model(m.slug, md.slug) }, ...typed(md)])];
      });
    }
    case 'brands': {
      // Each brand's page, plus the brand x category pages the /brands groups link to.
      const [brands, tree] = await Promise.all([data.getBrands(), data.getCategoryTree()]);
      const list = await brandsWithParts(data, brands);
      const groups = await brandGroups(data, tree, list);
      const lastmod = lastmodFor();
      return [
        ...list.map(({ brand }) => ({ path: routes.brand(brand.slug), lastmod })),
        ...groups.flatMap((g) => g.brands.filter((b) => b.href.includes('?')).map((b) => ({ path: b.href, lastmod }))),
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
      // lastmod: the later of the part's own updatedAt (shop edits in the admin) and the date the bundled
      // catalogue was last regenerated (seo/catalogue-date.ts). Parts never edited share the catalogue date.
      return products.map((p) => ({ path: routes.product(p.slug), lastmod: lastmodFor(p.updatedAt) }));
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
