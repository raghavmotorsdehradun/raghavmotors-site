/**
 * Car maker badges for Shop by car (garv, 3 Dec 2026: "add their logos ... in an aesthetic way ...
 * remove the background, make it 3D, add shadows, add depth").
 *
 * Every maker's own mark (Simple Icons vectors, worldvectorlogo, Wikimedia Commons), turned into a
 * chrome car badge the way it sits on a grille: background removed, a metal gradient, a real bevel
 * (lit from the top left) and a soft shadow, all baked into the file so the browser does no filter
 * work. Files: public/makes/<slug>.webp (168 px tall, for tiles) and <slug>-sm.webp (72 px, for
 * small rows) and <slug>-xl.webp (280 px, the large badge on the maker's own pages), transparent.
 * Ashok Leyland is from the maker's site (tagline dropped); Hindustan Motors is the HM mark from its
 * Wikimedia artwork (white bars and yellow chevrons become the chrome). A maker with no entry shows
 * its name only. Keyed by the make slug in the catalogue.
 *
 * Sizes: `w`/`h` are the file's pixels. `badgeSize` gives a display size, in units of the box
 * height, so a square emblem and a long wordmark carry about the same visual weight.
 */
import { img } from '../lib/img';
const FILES: Record<string, [number, number, number, number]> = {
  'ashok-leyland': [360, 66, 520, 99],
  'audi': [360, 140, 520, 207],
  'bmw': [168, 168, 280, 280],
  'byd': [260, 168, 435, 280],
  'chevrolet': [360, 138, 520, 201],
  'citroen': [141, 168, 235, 280],
  'daewoo': [360, 76, 520, 114],
  'datsun': [290, 168, 483, 280],
  'fiat': [168, 168, 282, 280],
  'force': [243, 168, 407, 280],
  'ford': [360, 152, 520, 222],
  'hindustan-motors': [309, 168, 514, 280],
  'honda': [200, 168, 334, 280],
  'hyundai': [300, 168, 502, 280],
  'isuzu': [305, 168, 510, 280],
  'jeep': [360, 161, 520, 235],
  'kia': [360, 103, 520, 151],
  'mahindra': [360, 69, 520, 103],
  'maruti-suzuki': [163, 168, 271, 280],
  'mercedes-benz': [166, 168, 278, 280],
  'mg': [174, 168, 289, 280],
  'mitsubishi': [188, 168, 314, 280],
  'nissan': [195, 168, 326, 280],
  'opel': [242, 168, 403, 280],
  'premier': [360, 92, 520, 134],
  'renault': [132, 168, 218, 280],
  'skoda': [166, 168, 278, 280],
  'tata': [238, 168, 399, 280],
  'toyota': [233, 168, 389, 280],
  'volkswagen': [166, 168, 278, 280],
};

// srcXl stays on the site (no img()): the glint on the maker pages uses it as a CSS mask, which needs CORS, and the image CDN sends no CORS header.
export interface MakeBadge { src: string; srcSm: string; srcXl: string; w: number; h: number; xw: number; xh: number }

export function makeBadge(slug: string): MakeBadge | null {
  const f = FILES[slug];
  return f ? { src: img(`/makes/${slug}.webp`), srcSm: img(`/makes/${slug}-sm.webp`), srcXl: `/makes/${slug}-xl.webp`, w: f[0], h: f[1], xw: f[2], xh: f[3] } : null;
}

/** Display size as fractions of the box height, for a box `ratio` times wider than tall. */
export function badgeSize(b: { w: number; h: number }, ratio = 2.2): { w: number; h: number } {
  const a = b.w / b.h;
  // equal area for every mark (a square emblem fills the height), then clamp to the box
  let h = Math.min(1, Math.sqrt(1.1 / a));
  let w = h * a;
  // long thin wordmarks (Mahindra, Daewoo, Ashok Leyland) may run wider than the box ratio so they read
  const max = a > 4 ? ratio * 1.25 : ratio;
  if (w > max) { w = max; h = w / a; }
  return { w: +w.toFixed(3), h: +h.toFixed(3) };
}
