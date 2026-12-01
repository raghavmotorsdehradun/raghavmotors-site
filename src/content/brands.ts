/**
 * Brands in the home page logo ticker (owner, 1 Dec 2026: "add all the brands that we have ...
 * use official logos"; same day: "use the original colour logos"). Every brand here is on the
 * shop's stocked list (catalogue thread, 29 Nov 2026).
 *
 * Files: public/brands/<slug>.webp, the brands' own full-colour artwork (official sites,
 * Wikimedia Commons, worldvectorlogo), cropped to the mark, 96 px tall, transparent background.
 * Self-hosted so none can break. Amaron and Monroe carry their own brand panel (green, navy) as
 * on their packs; Monroe's yellow mark is unreadable on the light chip without it.
 * Each logo sits on a light chip in the ticker, so dark and coloured marks read on the black page.
 *
 * `aspect` is the file's width / height. `scale` is optical sizing so a wide wordmark does not
 * outweigh a compact emblem: about sqrt(4.5 / aspect), clamped, then tuned by eye.
 */
export interface BrandLogo { name: string; slug: string; aspect: number; scale: number }

export const brandLogos: readonly BrandLogo[] = [
  { name: 'Amaron', slug: 'amaron', aspect: 4.227, scale: 1.0 },
  { name: 'Bosch', slug: 'bosch', aspect: 4.484, scale: 0.95 },
  { name: 'Castrol', slug: 'castrol', aspect: 4.25, scale: 1.0 },
  { name: 'Exide', slug: 'exide', aspect: 3.844, scale: 1.05 },
  { name: 'Philips', slug: 'philips', aspect: 5.0, scale: 0.88 },
  { name: 'Motul', slug: 'motul', aspect: 4.727, scale: 0.9 },
  { name: 'Shell', slug: 'shell', aspect: 1.078, scale: 1.4 },
  { name: 'NGK', slug: 'ngk', aspect: 1.0, scale: 1.45 },
  { name: 'Liqui Moly', slug: 'liqui-moly', aspect: 1.555, scale: 1.3 },
  { name: 'Valeo', slug: 'valeo', aspect: 2.305, scale: 1.25 },
  { name: 'Mobil', slug: 'mobil', aspect: 3.281, scale: 1.05 },
  { name: 'Hella', slug: 'hella', aspect: 1.414, scale: 1.25 },
  { name: 'Osram', slug: 'osram', aspect: 3.109, scale: 1.05 },
  { name: 'Lumax', slug: 'lumax', aspect: 2.617, scale: 1.25 },
  { name: 'Uno Minda', slug: 'uno-minda', aspect: 2.328, scale: 1.3 },
  { name: 'Monroe', slug: 'monroe', aspect: 5.102, scale: 0.95 },
  { name: 'Mahle', slug: 'mahle', aspect: 4.469, scale: 0.92 },
  { name: 'Gabriel', slug: 'gabriel', aspect: 1.984, scale: 1.2 },
  { name: 'Continental', slug: 'continental', aspect: 5.492, scale: 0.88 },
  { name: 'Delphi', slug: 'delphi', aspect: 3.156, scale: 1.0 },
  { name: 'Blaupunkt', slug: 'blaupunkt', aspect: 8.992, scale: 0.7 },
  { name: 'Champion', slug: 'champion', aspect: 2.016, scale: 1.15 },
  { name: 'TRW', slug: 'trw', aspect: 3.43, scale: 1.0 },
  { name: 'Bardahl', slug: 'bardahl', aspect: 1.383, scale: 1.3 },
];
