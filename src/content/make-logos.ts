/**
 * Car maker badges for Shop by car (garv, 3 Dec 2026: "add their logos ... in an aesthetic way ...
 * remove the background, make it 3D, add shadows, add depth").
 *
 * Every maker's own mark (Simple Icons vectors, worldvectorlogo, Wikimedia Commons), turned into a
 * chrome car badge the way it sits on a grille: background removed, a metal gradient, a real bevel
 * (lit from the top left) and a soft shadow, all baked into the file so the browser does no filter
 * work. Files: public/makes/<slug>.webp (168 px tall, for tiles) and <slug>-sm.webp (72 px, for
 * small rows), transparent. Makers with no clean mark found (Ashok Leyland, Hindustan Motors) have
 * no entry and show their name only. Keyed by the make slug in the catalogue.
 *
 * Sizes: `w`/`h` are the file's pixels. `badgeSize` gives a display size, in units of the box
 * height, so a square emblem and a long wordmark carry about the same visual weight.
 */
const FILES: Record<string, [number, number]> = {
  'audi': [360, 140],
  'bmw': [168, 168],
  'byd': [260, 168],
  'chevrolet': [360, 138],
  'citroen': [141, 168],
  'daewoo': [360, 76],
  'datsun': [290, 168],
  'fiat': [168, 168],
  'force': [243, 168],
  'ford': [360, 152],
  'honda': [200, 168],
  'hyundai': [300, 168],
  'isuzu': [305, 168],
  'jeep': [360, 161],
  'kia': [360, 103],
  'mahindra': [360, 65],
  'maruti-suzuki': [163, 168],
  'mercedes-benz': [166, 168],
  'mg': [174, 168],
  'mitsubishi': [188, 168],
  'nissan': [195, 168],
  'opel': [242, 168],
  'premier': [360, 92],
  'renault': [132, 168],
  'skoda': [166, 168],
  'tata': [238, 168],
  'toyota': [233, 168],
  'volkswagen': [166, 168],
};

export interface MakeBadge { src: string; srcSm: string; w: number; h: number }

export function makeBadge(slug: string): MakeBadge | null {
  const f = FILES[slug];
  return f ? { src: `/makes/${slug}.webp`, srcSm: `/makes/${slug}-sm.webp`, w: f[0], h: f[1] } : null;
}

/** Display size as fractions of the box height, for a box `ratio` times wider than tall. */
export function badgeSize(b: { w: number; h: number }, ratio = 2.2): { w: number; h: number } {
  const a = b.w / b.h;
  // equal area for every mark (a square emblem fills the height), then clamp to the box
  let h = Math.min(1, Math.sqrt(1.1 / a));
  let w = h * a;
  if (w > ratio) { w = ratio; h = w / a; }
  return { w: +w.toFixed(3), h: +h.toFixed(3) };
}
