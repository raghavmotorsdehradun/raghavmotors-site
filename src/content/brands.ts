/**
 * Brands in the home page logo ticker (owner, 1 Dec 2026: "add all the brands that we have ...
 * use official logos"; later the same day: original colours, no tiles, shadow and 3D, every logo
 * with the brand's name in it, even sizes, best-known brands first). Every brand here is on the
 * shop's stocked list (catalogue thread, 29 Nov 2026).
 *
 * Files: public/brands/<slug>.webp (160 px tall, transparent; lossless, or lossy q90 with full alpha where that is under 80% of the size), the brands' own
 * full-colour artwork (official sites, Wikimedia Commons, worldvectorlogo), cut out with clean
 * edges and self-hosted so none can break. Only black or near-black lettering is swapped to the
 * site's off-white so it reads on black (as the brands' own reversed versions do). Logos that are
 * their own panel (Amaron, Champion, Liqui Moly, NGK) stay as they are.
 *
 * `aspect`: file width / height. `scale`: image height as a multiple of the ticker's logo height,
 * chosen so every name carries about the same visual weight (from the lettering's own aspect and
 * ink coverage). `shift`: for logos with an emblem above the name (Lumax, Uno Minda), the
 * fraction of the image height to move it so the name, not the whole image, sits on the centre
 * line; the emblem rises above.
 */
export interface BrandLogo { name: string; slug: string; aspect: number; scale: number; shift?: number; /** file name when it differs from the slug (a renamed file busts the 30-day image cache) */ file?: string }

export const brandLogos: readonly BrandLogo[] = [
  { name: 'Bosch', slug: 'bosch', aspect: 4.481, scale: 0.98 },
  { name: 'Castrol', slug: 'castrol', aspect: 4.25, scale: 0.99 },
  { name: 'Amaron', slug: 'amaron', aspect: 4.225, scale: 0.95 },
  { name: 'Exide', slug: 'exide', aspect: 3.844, scale: 0.96 },
  { name: 'Shell', slug: 'shell', aspect: 0.819, scale: 1.75 },
  { name: 'Mobil', slug: 'mobil', aspect: 3.281, scale: 1.04 },
  { name: 'Motul', slug: 'motul', aspect: 4.769, scale: 0.84 },
  { name: 'Philips', slug: 'philips', aspect: 5.0, scale: 0.86 },
  { name: 'Osram', slug: 'osram', aspect: 3.112, scale: 1.08 },
  { name: 'NGK', slug: 'ngk', aspect: 2.044, scale: 1.15 },
  { name: 'Liqui Moly', slug: 'liqui-moly', aspect: 1.556, scale: 1.28 },
  { name: 'Valeo', slug: 'valeo', aspect: 2.312, scale: 1.32 },
  { name: 'Hella', slug: 'hella', aspect: 1.413, scale: 1.33 },
  { name: 'Lumax', slug: 'lumax', aspect: 2.619, scale: 1.82, shift: -0.287 },
  { name: 'Uno Minda', slug: 'uno-minda', aspect: 2.331, scale: 1.55, shift: -0.245 },
  { name: 'Monroe', slug: 'monroe', aspect: 6.45, scale: 0.72 },
  // 7 Dec 2026 (garv): Gabriel India's own mark, white italic GABRIEL on its blue panel (traced
  // from the logo garv sent); replaces a wrong red script logo of another company.
  { name: 'Gabriel', slug: 'gabriel', file: 'gabriel-blue', aspect: 4.044, scale: 0.95 },
  { name: 'Mahle', slug: 'mahle', aspect: 4.469, scale: 0.86 },
  { name: 'Continental', slug: 'continental', aspect: 5.494, scale: 0.8 },
  { name: 'Delphi', slug: 'delphi', aspect: 3.15, scale: 1.11 },
  { name: 'TRW', slug: 'trw', aspect: 3.431, scale: 1.04 },
  { name: 'Champion', slug: 'champion', aspect: 1.919, scale: 1.15 },
  { name: 'Blaupunkt', slug: 'blaupunkt', aspect: 8.988, scale: 0.51 },
  { name: 'Bardahl', slug: 'bardahl', aspect: 1.387, scale: 1.7 },
];

/**
 * Brands with a logo file that are not (yet) in the ticker, or that borrow another brand's file
 * (Amaron Hi-Life, Amaron's fluids line, shows the Amaron logo until it has its own).
 */
const extraLogos: readonly BrandLogo[] = [
  // 3 Dec 2026, from each brand's own site. Auto Koi's navy and TVS Girling's navy tagline are
  // swapped to off-white so they read on black; Galio's black lettering likewise.
  { name: 'ZIP', slug: 'zip', aspect: 1.175, scale: 1.45 },
  { name: 'TVS Girling', slug: 'tvs-girling', aspect: 4.156, scale: 1.1 },
  { name: 'Auto Koi', slug: 'auto-koi', aspect: 2.031, scale: 1.35 },
  { name: 'Galio', slug: 'galio', aspect: 1.556, scale: 1.6 },
  { name: 'Optibelt', slug: 'optibelt', aspect: 1.812, scale: 1.6 },
  { name: 'Servo', slug: 'servo', aspect: 3.188, scale: 1.0 },
  // 6 Dec 2026, from the makers' own material in the shop's folder (no usable official site):
  // KK Lighting's badge from the cover of its product list (dark lettering swapped to off-white),
  // Waxpol's wordmark panel from its 2025 product leaflet (kept as its own white panel).
  { name: 'KK Lighting', slug: 'kk-lighting', aspect: 1.194, scale: 2.3 },
  { name: 'Waxpol', slug: 'waxpol', aspect: 3.925, scale: 0.95 },
  // 7 Dec 2026, from the makers' own material in the shop's folder: Sofima's rhino badge and
  // red SOFIMA FILTERS wordmark from the cover of UFI Filters' own India LV catalogue 2024-25 (badge
  // also on UFI's Sofima cabin-filter leaflet); Super Circle's red outline SC from supercircle.com's
  // own icon.svg (same mark as on the cover of its CV brake pads catalogue).
  { name: 'Sofima', slug: 'sofima', aspect: 4.856, scale: 1.05 },
  { name: 'Super Circle', slug: 'super-circle', aspect: 2.163, scale: 1.3 },
];
const borrowed: Record<string, string> = { 'amaron-hi-life': 'amaron' };

/** Logo for a brand slug (for /brands and schema): file name in public/brands/ plus sizing. */
export function brandLogoFor(slug: string): (BrandLogo & { file: string }) | null {
  const own = [...brandLogos, ...extraLogos].find((b) => b.slug === slug);
  if (own) return { ...own, file: own.file ?? own.slug };
  const from = borrowed[slug];
  const b = from ? brandLogos.find((x) => x.slug === from) : undefined;
  return b ? { ...b, file: b.file ?? b.slug } : null;
}

/** Brand fame order for lists (the ticker's curated best-known-first order, then the extra logos); unknown brands last. */
export function brandRank(slug: string): number {
  const i = [...brandLogos, ...extraLogos].findIndex((b) => b.slug === slug);
  if (i >= 0) return i;
  const from = borrowed[slug];
  const j = from ? brandLogos.findIndex((b) => b.slug === from) : -1;
  return j >= 0 ? j + 0.5 : 999;
}

/** Light theme: logos whose lettering is off-white on transparency (it would vanish on white) have a twin
 *  in public/brands/light/ with that lettering back in near-black (made by a script from these files; white
 *  inside a brand's own coloured panel is left alone). Shown by CSS only on html[data-theme='light']
 *  (classes bl-d / bl-l, styles/theme-light.css). Champion's black frame looked wrong, so it has none. */
const LIGHT_TWINS = new Set(['auto-koi', 'bardahl', 'blaupunkt', 'bosch', 'continental', 'delphi', 'galio', 'kk-lighting', 'mahle', 'tvs-girling']);
export function brandLogoLight(file: string): string | null {
  return LIGHT_TWINS.has(file) ? `/brands/light/${file}.webp` : null;
}
