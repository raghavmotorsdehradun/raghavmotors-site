/**
 * GET /api/admin/base.json -> the bundled catalogue (catalogue.gen.json) exactly as shipped.
 * The admin decodes it (overlay-merge.ts decodeBase) and shows it with the shop's changes on top.
 * Public data already; cached 5 minutes, with an ETag so a reload costs a 304.
 */
import type { APIRoute } from 'astro';
import raw from '../../../lib/data/catalogue.gen.json?raw';

export const prerender = false;

let etag: string | undefined;

async function makeEtag(): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `"${hex}"`;
}

export const GET: APIRoute = async ({ request }) => {
  etag ??= await makeEtag();
  const headers = { ETag: etag, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };
  const inm = request.headers.get('if-none-match');
  if (inm && inm.split(',').some((t) => t.trim().replace(/^W\//, '') === etag)) return new Response(null, { status: 304, headers });
  return new Response(raw, { status: 200, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
};
