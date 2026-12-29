/**
 * Car maker logos for Shop by car, in the makers' own colours (garv and his brother, 27 Dec 2026: "original
 * logo with color, like Honda's red one"), and still 3D like the chrome badges of 3 Dec 2026 they replaced
 * (garv, same day: "3D-fied, the shadows, a premium feeling, not 2D").
 *
 * The bevel, the thickness and a soft shadow are baked into the file, so the browser does no filter work.
 * Transparent, mark only where the maker has one (the tile prints the name). Audi, Kia, Opel and Renault are black because that is their logo today. Files in public/makes/:
 * <slug>-c.webp (168 px tall, tiles), -c-sm.webp (72 px, small rows, dropdown) and -c-xl.webp (280 px,
 * the maker's own pages). Made by scripts/make-logos.mjs, which lists where each one comes from. A maker with
 * no entry shows its name only. Keyed by the make slug in the catalogue.
 *
 * Several are dark, so on the dark theme they stand on a light plate (in each component).
 *
 * Sizes: `w`/`h` are the file's pixels. `badgeSize` gives a display size, in units of the box
 * height, so a square emblem and a long wordmark carry about the same visual weight.
 */
import { img } from '../lib/img';
const FILES: Record<string, [number, number, number, number]> = {
  'audi': [360, 141, 520, 204],
  'bmw': [164, 168, 273, 280],
  'byd': [360, 84, 520, 122],
  'chevrolet': [360, 120, 520, 173],
  'citroen': [135, 168, 226, 280],
  'daewoo': [240, 168, 400, 280],
  'datsun': [288, 168, 480, 280],
  'fiat': [228, 168, 380, 280],
  'force': [164, 168, 273, 280],
  'ford': [360, 152, 520, 220],
  'hindustan-motors': [268, 168, 447, 280],
  'honda': [198, 168, 329, 280],
  'hyundai': [300, 168, 500, 280],
  'isuzu': [360, 72, 520, 104],
  'jeep': [360, 162, 520, 234],
  'kia': [360, 100, 520, 144],
  'mahindra': [331, 168, 520, 264],
  'maruti-suzuki': [162, 168, 271, 280],
  'mercedes-benz': [164, 168, 273, 280],
  'mg': [164, 168, 273, 280],
  'mitsubishi': [187, 168, 312, 280],
  'nissan': [193, 168, 321, 280],
  'opel': [253, 168, 422, 280],
  'premier': [360, 152, 520, 220],
  'renault': [128, 168, 213, 280],
  'skoda': [164, 168, 273, 280],
  'tata': [237, 168, 394, 280],
  'toyota': [233, 168, 389, 280],
  'volkswagen': [164, 168, 273, 280],
};

/**
 * Makers whose picture was replaced: the ending of its files instead of "c" (pictures are cached for 30 days, so a
 * new picture needs a new name). Maruti Suzuki: the silver emblem the shop picked (garv, 30 Dec 2026).
 */
const LOOK: Record<string, string> = { 'maruti-suzuki': 'c2' };

// srcXl stays on the site (no img()): the glint on the maker pages uses it as a CSS mask, which needs CORS, and the image CDN sends no CORS header.
export interface MakeBadge { src: string; srcSm: string; srcXl: string; w: number; h: number; xw: number; xh: number }

export function makeBadge(slug: string): MakeBadge | null {
  const f = FILES[slug];
  if (!f) return null;
  const name = `/makes/${slug}-${LOOK[slug] ?? 'c'}`;
  return { src: img(`${name}.webp`), srcSm: img(`${name}-sm.webp`), srcXl: `${name}-xl.webp`, w: f[0], h: f[1], xw: f[2], xh: f[3] };
}

/** The same, for lists that only have the make's name (the enquiry forms). */
export const badgeByName = (name: string): MakeBadge | null => makeBadge(name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));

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
