/**
 * URLs of fixed site images (brand logos, car maker badges, category drawings, service and guide photos,
 * Instagram covers, the logo, product photos). With PUBLIC_IMG_BASE set (https://img.raghavmotors.in, the
 * R2 bucket rm-photos), images that are uploaded and unchanged load from there with content-hashed names,
 * cached a year. Anything else (not uploaded yet, changed since, admin photos, sample drawings) keeps
 * its own path on the site, so a missing upload never breaks an image. Rules: docs/cdn.md.
 */
declare const __CDN_MAP__: { f: Record<string, string>; c: boolean | string[] } | undefined;

const MAP = typeof __CDN_MAP__ === 'object' && __CDN_MAP__ ? __CDN_MAP__ : { f: {}, c: false };
export const IMG_BASE: string = (import.meta.env.PUBLIC_IMG_BASE ?? '').replace(/\/+$/, '');
const CAT_LOCAL = new Set(Array.isArray(MAP.c) ? MAP.c : []);

/** The URL to put in src/srcset/og:image for a site path such as "/brands/bosch.webp". */
export function img(path: string): string {
  if (!IMG_BASE || !path.startsWith('/')) return path;
  if (path.startsWith('/catalogue-img/')) return MAP.c && !CAT_LOCAL.has(path) ? IMG_BASE + path : path;
  const h = MAP.f[path];
  return h ? IMG_BASE + path.replace(/(\.[a-z0-9]+)$/i, `.${h}$1`) : path;
}

/** Same, for an absolute address (structured data, link previews). */
export function imgAbsolute(path: string, absolute: (p: string) => string): string {
  const u = img(path);
  return u === path ? absolute(path) : u;
}
