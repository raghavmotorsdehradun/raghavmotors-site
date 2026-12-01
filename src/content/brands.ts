/**
 * Brands in the home page logo ticker (owner, 1 Dec 2026: "add all the brands that we have ...
 * use official logos"). Every brand here is on the shop's stocked list (catalogue thread,
 * 29 Nov 2026). Logos are the brands' own artwork, flattened to white with transparency and
 * cropped to their bounds (public/brands/<slug>.png, 96 px tall), so they sit evenly on the
 * dark theme and no brand colour reaches the page.
 *
 * `aspect` is the file's width / height (sets the box width). `scale` is optical sizing so a
 * wide wordmark does not outweigh a compact emblem: sqrt(4.5 / aspect), clamped 0.62 to 1.2,
 * then tuned by eye.
 */
export interface BrandLogo { name: string; slug: string; aspect: number; scale: number }

export const brandLogos: readonly BrandLogo[] = [
  { name: 'Amaron', slug: 'amaron', aspect: 5.083, scale: 0.94 },
  { name: 'Bosch', slug: 'bosch', aspect: 4.469, scale: 1 },
  { name: 'Castrol', slug: 'castrol', aspect: 3.938, scale: 1.07 },
  { name: 'Exide', slug: 'exide', aspect: 4.292, scale: 0.92 },
  { name: 'Philips', slug: 'philips', aspect: 5.458, scale: 0.86 },
  { name: 'Motul', slug: 'motul', aspect: 4.802, scale: 0.94 },
  { name: 'Shell', slug: 'shell', aspect: 1.219, scale: 1.4 },
  { name: 'NGK', slug: 'ngk', aspect: 2.719, scale: 1.05 },
  { name: 'Liqui Moly', slug: 'liqui-moly', aspect: 1.552, scale: 1.3 },
  { name: 'Valeo', slug: 'valeo', aspect: 2.552, scale: 1.1 },
  { name: 'Mobil', slug: 'mobil', aspect: 2.219, scale: 1.2 },
  { name: 'Hella', slug: 'hella', aspect: 1.573, scale: 1.25 },
  { name: 'Osram', slug: 'osram', aspect: 4.49, scale: 0.92 },
  { name: 'Lumax', slug: 'lumax', aspect: 2.604, scale: 1.2 },
  { name: 'Uno Minda', slug: 'uno-minda', aspect: 2.312, scale: 1.15 },
  { name: 'Monroe', slug: 'monroe', aspect: 6.396, scale: 0.8 },
  { name: 'Mahle', slug: 'mahle', aspect: 4.479, scale: 0.9 },
  { name: 'Gabriel', slug: 'gabriel', aspect: 1.99, scale: 1.2 },
  { name: 'Continental', slug: 'continental', aspect: 5.5, scale: 0.9 },
  { name: 'Delphi', slug: 'delphi', aspect: 10.062, scale: 0.64 },
  { name: 'Blaupunkt', slug: 'blaupunkt', aspect: 9.698, scale: 0.66 },
  { name: 'Champion', slug: 'champion', aspect: 2, scale: 1.1 },
  { name: 'TRW', slug: 'trw', aspect: 3.271, scale: 1.05 },
  { name: 'Bardahl', slug: 'bardahl', aspect: 1.385, scale: 1.3 },
];
