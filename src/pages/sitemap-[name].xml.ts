import type { APIRoute } from 'astro';
import { SITEMAPS, sitemap, type SitemapName } from '../lib/seo/sitemap';

export const prerender = false;

export const GET: APIRoute = ({ params }) => {
  const name = params.name as SitemapName;
  if (!SITEMAPS.includes(name)) return new Response('Not found', { status: 404 });
  return sitemap(name);
};
