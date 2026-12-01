/**
 * Brands in the home page logo ticker (owner, 1 Dec 2026: "add all the brands that we have ...
 * use official logos"; same day: "use the original colour logos"). Every brand here is on the
 * shop's stocked list (catalogue thread, 29 Nov 2026).
 *
 * Files: public/brands/<slug>.webp, the brands' own full-colour artwork (official sites,
 * Wikimedia Commons, worldvectorlogo), cropped to the mark, 96 px tall, transparent background,
 * self-hosted so none can break. Owner (1 Dec 2026): no tiles, original colours on the dark page.
 * Only black (or near-black navy, Mahle) lettering is swapped to the site's off-white so it
 * reads on black, as in the brands' own reversed versions. Logos that are their own panel
 * (Amaron green, Champion, Liqui Moly) stay as they are.
 *
 * `aspect` is the file's width / height. `scale` is optical sizing so every logo carries about the same
 * visual weight: height ~ 1 / sqrt(aspect * ink-coverage^0.45), normalised to the median,
 * clamped 0.6 to 1.5, width capped at 4.6 x the base height, then tuned by eye.
 */
export interface BrandLogo { name: string; slug: string; aspect: number; scale: number }

export const brandLogos: readonly BrandLogo[] = [
  { name: 'Amaron', slug: 'amaron', aspect: 4.229, scale: 0.85 },
  { name: 'Bosch', slug: 'bosch', aspect: 4.479, scale: 0.95 },
  { name: 'Castrol', slug: 'castrol', aspect: 4.25, scale: 0.94 },
  { name: 'Exide', slug: 'exide', aspect: 3.844, scale: 0.87 },
  { name: 'Philips', slug: 'philips', aspect: 5.0, scale: 0.81 },
  { name: 'Motul', slug: 'motul', aspect: 4.729, scale: 0.8 },
  { name: 'Shell', slug: 'shell', aspect: 1.083, scale: 1.5 },
  { name: 'NGK', slug: 'ngk', aspect: 1.0, scale: 1.4 },
  { name: 'Liqui Moly', slug: 'liqui-moly', aspect: 1.552, scale: 1.28 },
  { name: 'Valeo', slug: 'valeo', aspect: 2.302, scale: 1.25 },
  { name: 'Mobil', slug: 'mobil', aspect: 3.281, scale: 0.98 },
  { name: 'Hella', slug: 'hella', aspect: 1.417, scale: 1.3 },
  { name: 'Osram', slug: 'osram', aspect: 3.104, scale: 1.02 },
  { name: 'Lumax', slug: 'lumax', aspect: 2.615, scale: 1.33 },
  { name: 'Uno Minda', slug: 'uno-minda', aspect: 2.333, scale: 1.19 },
  { name: 'Monroe', slug: 'monroe', aspect: 6.448, scale: 0.7 },
  { name: 'Mahle', slug: 'mahle', aspect: 4.469, scale: 0.81 },
  { name: 'Gabriel', slug: 'gabriel', aspect: 1.99, scale: 1.2 },
  { name: 'Continental', slug: 'continental', aspect: 5.49, scale: 0.84 },
  { name: 'Delphi', slug: 'delphi', aspect: 3.156, scale: 1.04 },
  { name: 'Blaupunkt', slug: 'blaupunkt', aspect: 8.99, scale: 0.58 },
  { name: 'Champion', slug: 'champion', aspect: 2.021, scale: 1.12 },
  { name: 'TRW', slug: 'trw', aspect: 3.427, scale: 0.98 },
  { name: 'Bardahl', slug: 'bardahl', aspect: 1.385, scale: 1.5 },
];
