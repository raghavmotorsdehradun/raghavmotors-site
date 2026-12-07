/**
 * A tiny shared store for values every Worker isolate in one Cloudflare location needs: the catalogue
 * version (30 s) and the shop's overlay for one version. Isolates are short-lived on a quiet site, so
 * almost every first visit lands on a fresh isolate; without this each of them asked Supabase for the
 * version (and then the overlay) before it could answer, even when the page itself was in the edge cache.
 * With it, one isolate asks and the others in that location read the answer from the Cache API (~1 ms,
 * free, no Supabase call).
 *
 * Keys live on the site's own origin under /__rm-cache/ (set once per request by the middleware). The
 * Cache API is a no-op on *.workers.dev and in `astro dev`: every call then simply misses and callers
 * fall back to Supabase, as before. Nothing here throws.
 */
let origin = '';

/** Called by the middleware with the request's origin, so keys belong to the zone being served. */
export function setSharedOrigin(o: string): void {
  if (o && o !== origin) origin = o;
}

function store(): Cache | undefined {
  return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
}

const keyFor = (name: string) => new Request(`${origin}/__rm-cache/${name}`, { method: 'GET' });

export async function sharedGet(name: string): Promise<string | null> {
  const c = store();
  if (!c || !origin) return null;
  try {
    const hit = await c.match(keyFor(name));
    return hit ? await hit.text() : null;
  } catch {
    return null;
  }
}

/** Store `body` for `ttlSeconds` in this location's cache. Returns the promise so callers can waitUntil it. */
export function sharedPut(name: string, body: string, ttlSeconds: number): Promise<void> {
  const c = store();
  if (!c || !origin) return Promise.resolve();
  const res = new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': `public, max-age=${ttlSeconds}` } });
  return c.put(keyFor(name), res).catch(() => {});
}
