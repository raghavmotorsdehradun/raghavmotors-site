import type { APIRoute } from 'astro';
import { sitemapIndex } from '../lib/seo/sitemap';

export const prerender = false;

/** Sitemap index; the files it lists are served by sitemap-[name].xml.ts. */
export const GET: APIRoute = () => sitemapIndex();
