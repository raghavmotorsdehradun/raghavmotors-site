import type { APIRoute } from 'astro';
import { getArticles, searchRows } from '../../lib/articles';
import { routes } from '../../lib/routes';

export const prerender = false;

/** Search index for the guides: title, description, tags, topic and URL of every article (a few KB). */
export const GET: APIRoute = async () => {
  const rows = searchRows(await getArticles(), (slug) => routes.articles.article(slug));
  return new Response(JSON.stringify(rows), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=3600' },
  });
};
