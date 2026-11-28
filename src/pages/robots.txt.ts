import type { APIRoute } from 'astro';
import { SAMPLE_MODE, absoluteUrl } from '../lib/config';

export const prerender = false;

export const GET: APIRoute = () => {
  // Sample mode (no Supabase env) must never be indexed, so everything is disallowed there.
  const body = SAMPLE_MODE
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nDisallow: /admin\nDisallow: /dev/\nDisallow: /api/\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' },
  });
};
