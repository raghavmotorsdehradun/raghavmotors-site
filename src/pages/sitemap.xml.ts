import type { APIRoute } from 'astro';
import { getData } from '../lib/data';
import { absoluteUrl } from '../lib/config';
import { routes } from '../lib/routes';

export const prerender = false;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async () => {
  const data = getData();
  const [tree, makes, products, counts] = await Promise.all([data.getCategoryTree(), data.getMakes(), data.listProductSlugs(), data.getCarPartCounts()]);

  const urls: { path: string; lastmod?: string }[] = [
    { path: routes.home },
    { path: routes.categories },
    { path: routes.cars },
    { path: routes.request },
    { path: routes.workshops },
    { path: routes.jumpStart },
    { path: routes.contact },
  ];
  for (const c of tree) {
    urls.push({ path: routes.category(c.slug) });
    for (const k of c.children) urls.push({ path: routes.category(k.slug) });
  }
  for (const m of makes) {
    urls.push({ path: routes.make(m.slug) });
    // model pages with no parts are noindexed, so they stay out of the sitemap
    for (const md of m.models) if ((counts.models.get(md.id) ?? 0) > 0) urls.push({ path: routes.model(m.slug, md.slug) });
  }
  for (const p of products) urls.push({ path: routes.product(p.slug), lastmod: p.updatedAt });

  // A lastmod that is the same for every part says nothing (and search engines then ignore the lot):
  // keep it only when the dates differ, i.e. when the source knows when each part really changed.
  const stamps = new Set(products.map((p) => p.updatedAt));
  if (stamps.size < 2) for (const u of urls) delete u.lastmod;

  const seen = new Set<string>();
  const rows = urls
    .filter((u) => (seen.has(u.path) ? false : (seen.add(u.path), true)))
    .map((u) => {
      const lm = u.lastmod && !Number.isNaN(Date.parse(u.lastmod)) ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : '';
      return `  <url><loc>${esc(absoluteUrl(u.path))}</loc>${lm}</url>`;
    });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' },
  });
};
