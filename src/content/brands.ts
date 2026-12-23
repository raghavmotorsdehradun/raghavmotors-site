/**
 * Brands in the home page logo ticker (owner, 1 Dec 2026: "add all the brands that we have ...
 * use official logos"; later the same day: original colours, no tiles, shadow and 3D, every logo
 * with the brand's name in it, even sizes, best-known brands first). Every brand here is on the
 * shop's stocked list (catalogue thread, 29 Nov 2026), plus the two groups added 23 Dec 2026 at the
 * owner's request and confirmed the same day.
 *
 * Files: public/brands/<slug>.webp (112 px tall since 7 Dec 2026, transparent; lossless or lossy WebP, whichever is smaller), the brands' own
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
  // ---- Added 23 Dec 2026 at the owner's request (a brand list the owner sent). CONFIRMED
  // 23 Dec 2026 (home shelf, best-known first). To drop one: delete its line, its
  // public/brands/ file(s) and its LIGHT_TWINS entry. ----
  { name: '3M', slug: '3m', aspect: 1.911, scale: 1.25 },
  { name: 'Denso', slug: 'denso', aspect: 5.205, scale: 0.86 },
  { name: 'Brembo', slug: 'brembo', aspect: 4.339, scale: 1 },
  { name: 'SKF', slug: 'skf', aspect: 4.268, scale: 0.9 },
  { name: 'Lucas-TVS', slug: 'lucas-tvs', aspect: 4.366, scale: 1.01 },
  { name: 'Rane', slug: 'rane', aspect: 1.946, scale: 1.18 },
  { name: 'Motherson', slug: 'motherson', aspect: 4.393, scale: 1 },
  { name: 'Spark Minda', slug: 'spark-minda', aspect: 3.67, scale: 0.91 },
  { name: 'Gates', slug: 'gates', aspect: 1.777, scale: 1.54 },
  { name: 'Schaeffler', slug: 'schaeffler', aspect: 8.929, scale: 0.67 },
  { name: 'Sachs', slug: 'sachs', aspect: 1.821, scale: 1.75, shift: -0.22 },
  { name: 'Mann-Filter', slug: 'mann-filter', aspect: 2, scale: 1.16 },
  { name: 'Ferodo', slug: 'ferodo', aspect: 5.991, scale: 0.69 },
  { name: 'Michelin', slug: 'michelin', aspect: 5.482, scale: 0.86 },
  { name: 'ZF', slug: 'zf', aspect: 1, scale: 1.9 },
  { name: 'Elofic', slug: 'elofic', aspect: 2.813, scale: 1.19 },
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
  // ---- Added 23 Dec 2026 at the owner's request (a brand list the owner sent). CONFIRMED
  // 23 Dec 2026 (not on the home shelf, so the phone home page stays light). To drop one: delete its line, its
  // public/brands/ file(s) and its LIGHT_TWINS entry. ----
  { name: 'Idemitsu', slug: 'idemitsu', aspect: 4.634, scale: 0.94 },
  { name: 'HP Lubricants', slug: 'hp-lubricants', aspect: 1.714, scale: 1.4 },
  { name: 'GS Caltex', slug: 'gs-caltex', aspect: 3.768, scale: 1.1 },
  { name: 'ZIC', slug: 'zic', aspect: 3.071, scale: 1.03 },
  { name: 'AMSOIL', slug: 'amsoil', aspect: 3.009, scale: 1.04 },
  { name: 'myTVS', slug: 'mytvs', aspect: 2.643, scale: 1.26 },
  { name: 'Lemforder', slug: 'lemforder', aspect: 5.08, scale: 0.98 },
  { name: 'Textar', slug: 'textar', aspect: 1.741, scale: 1.24 },
  { name: 'Exedy', slug: 'exedy', aspect: 3.259, scale: 1.08 },
  { name: 'Bando', slug: 'bando', aspect: 2.33, scale: 1.18 },
  { name: 'Mitsuboshi', slug: 'mitsuboshi', aspect: 0.964, scale: 1.64 },
  { name: 'Fenner', slug: 'fenner', aspect: 2.5, scale: 1.29 },
  { name: 'PIX', slug: 'pix', aspect: 3.357, scale: 1.07 },
  { name: 'Hitachi', slug: 'hitachi', aspect: 6.268, scale: 0.77 },
  { name: 'Hanon', slug: 'hanon', aspect: 2.58, scale: 1.39 },
  { name: 'Subros', slug: 'subros', aspect: 4.018, scale: 0.99 },
  { name: 'Sanden', slug: 'sanden', aspect: 7, scale: 0.7 },
  { name: 'HL Mando', slug: 'hl-mando', aspect: 6.429, scale: 0.75 },
  { name: 'Pricol', slug: 'pricol', aspect: 3.509, scale: 1.15 },
  { name: 'GKN', slug: 'gkn', aspect: 2.973, scale: 1.1 },
  { name: 'Spicer', slug: 'spicer', aspect: 1.813, scale: 1.5 },
  { name: 'Garrett', slug: 'garrett', aspect: 2.973, scale: 1.19 },
  { name: 'UFI', slug: 'ufi', aspect: 1.366, scale: 1.54 },
  { name: 'WIX', slug: 'wix', aspect: 1.089, scale: 1.54 },
  { name: 'Hengst', slug: 'hengst', aspect: 2.598, scale: 1.19 },
  { name: 'Corteco', slug: 'corteco', aspect: 2.714, scale: 1.04 },
  { name: 'Goetze', slug: 'goetze', aspect: 3.143, scale: 1.09 },
  { name: 'NRB', slug: 'nrb', aspect: 2.402, scale: 1.35 },
  { name: 'Talbros', slug: 'talbros', aspect: 2.884, scale: 1.18 },
  { name: 'UCAL', slug: 'ucal', aspect: 1.054, scale: 1.78 },
  { name: 'Phoenix', slug: 'phoenix', aspect: 4.67, scale: 1 },
  { name: 'Neolite', slug: 'neolite', aspect: 3.071, scale: 1.65, shift: -0.18 },
  { name: 'Jagan', slug: 'jagan', aspect: 2.205, scale: 1.35 },
  { name: 'MEI', slug: 'mei', aspect: 1.554, scale: 1.57 },
  { name: 'Würth', slug: 'wurth', aspect: 4.661, scale: 0.91 },
  { name: 'STP', slug: 'stp', aspect: 1.393, scale: 1.47 },
  { name: 'ABRO', slug: 'abro', aspect: 4.009, scale: 0.87 },
  { name: "Meguiar's", slug: 'meguiar-s', aspect: 1.625, scale: 1.32 },
  { name: 'Sonax', slug: 'sonax', aspect: 4.857, scale: 0.83 },
  { name: 'Turtle Wax', slug: 'turtle-wax', aspect: 1.098, scale: 1.8, shift: -0.3 },
  { name: 'Formula 1', slug: 'formula-1', aspect: 3.634, scale: 0.95 },
  { name: 'Involve', slug: 'involve', aspect: 4.946, scale: 0.99 },
  { name: 'Pidilite', slug: 'pidilite', aspect: 1.973, scale: 1.49 },
  { name: 'Goodyear', slug: 'goodyear', aspect: 5.884, scale: 0.82 },
  { name: 'Sony', slug: 'sony', aspect: 5.679, scale: 0.83 },
  { name: 'JBL', slug: 'jbl', aspect: 0.964, scale: 1.69 },
  { name: 'Alpine', slug: 'alpine', aspect: 8.17, scale: 0.67 },
  { name: 'Hertz', slug: 'hertz', aspect: 7.143, scale: 0.75 },
  { name: 'Rockford Fosgate', slug: 'rockford-fosgate', aspect: 5.946, scale: 0.84 },
  { name: 'Qubo', slug: 'qubo', aspect: 4.464, scale: 0.97 },
  { name: 'A.B.S.', slug: 'a-b-s', aspect: 0.991, scale: 1.69 },
  { name: 'Add Lub', slug: 'add-lub', aspect: 2.321, scale: 1.11 },
  { name: 'Airpro', slug: 'airpro', aspect: 2.214, scale: 1.37 },
  { name: 'AIS', slug: 'ais', aspect: 1.259, scale: 1.9 },
  { name: 'Aozoom', slug: 'aozoom', aspect: 3.759, scale: 1.11 },
  { name: 'Assia', slug: 'assia', aspect: 2.714, scale: 1.21 },
  { name: 'Banco', slug: 'banco', aspect: 2.946, scale: 1.14 },
  { name: 'Baspro', slug: 'baspro', aspect: 7.116, scale: 0.73 },
  { name: 'Bergmann', slug: 'bergmann', aspect: 5.446, scale: 0.87 },
  { name: 'Ceradrive', slug: 'ceradrive', aspect: 4.25, scale: 1.02 },
  { name: 'Chemours', slug: 'chemours', aspect: 3.661, scale: 1.1 },
  { name: 'E&E Turbo', slug: 'e-e-turbo', aspect: 1.509, scale: 1.64 },
  { name: 'Elegant', slug: 'elegant', aspect: 3.616, scale: 1 },
  { name: 'Elpis', slug: 'elpis', aspect: 1.679, scale: 1.45 },
  { name: 'Eurorepar', slug: 'eurorepar', aspect: 4.661, scale: 0.97 },
  { name: 'Excelite', slug: 'excelite', aspect: 10.696, scale: 0.6 },
  { name: 'FAE', slug: 'fae', aspect: 2.491, scale: 1.26 },
  { name: 'fleettrack', slug: 'fleettrack', aspect: 5.839, scale: 0.82 },
  { name: 'FTE', slug: 'fte', aspect: 1.884, scale: 1.37 },
  { name: 'Garware', slug: 'garware', aspect: 4.179, scale: 1.03 },
  { name: 'GMB', slug: 'gmb', aspect: 3.5, scale: 1.02 },
  { name: 'Hans Pries', slug: 'hans-pries', aspect: 5.232, scale: 0.89 },
  { name: 'Hi-Q', slug: 'hi-q', aspect: 1.607, scale: 1.29 },
  { name: 'Hyoko', slug: 'hyoko', aspect: 3.339, scale: 1.1 },
  { name: 'IDE Autoworks', slug: 'ide-autoworks', aspect: 2.554, scale: 1.16 },
  { name: 'IMB', slug: 'imb', aspect: 0.991, scale: 1.69 },
  { name: 'Imperial Auto', slug: 'imperial-auto', aspect: 3.223, scale: 1.07 },
  { name: 'Jurid', slug: 'jurid', aspect: 3.063, scale: 1.04 },
  { name: 'Keizo London', slug: 'keizo-london', aspect: 4.464, scale: 0.88 },
  { name: 'Magsol', slug: 'magsol', aspect: 4.089, scale: 0.96 },
  { name: 'Mannol', slug: 'mannol', aspect: 1.5, scale: 1.33 },
  { name: 'Metzger', slug: 'metzger', aspect: 2.777, scale: 1.19 },
  { name: 'Meyle', slug: 'meyle', aspect: 4.661, scale: 0.9 },
  { name: 'OAE', slug: 'oae', aspect: 1.723, scale: 1.41 },
  { name: 'PHC', slug: 'phc', aspect: 1.964, scale: 1.32 },
  { name: 'Premier Plus', slug: 'premier-plus', aspect: 2.321, scale: 1.35 },
  { name: 'Prigan', slug: 'prigan', aspect: 5.679, scale: 0.79 },
  { name: 'Pruvu', slug: 'pruvu', aspect: 2.786, scale: 1.19 },
  { name: 'Remsa', slug: 'remsa', aspect: 1.366, scale: 1.39 },
  { name: 'Remsons', slug: 'remsons', aspect: 4.634, scale: 0.89 },
  { name: 'RoadCast', slug: 'roadcast', aspect: 3.446, scale: 1.06 },
  { name: 'Roulunds', slug: 'roulunds', aspect: 6.866, scale: 0.84 },
  { name: 'ROWE', slug: 'rowe', aspect: 4.259, scale: 0.91 },
  { name: 'SMIC', slug: 'smic', aspect: 2.411, scale: 1.3 },
  { name: 'Soft99', slug: 'soft99', aspect: 1.83, scale: 1.35 },
  { name: 'SRF', slug: 'srf', aspect: 1.732, scale: 1.7, shift: -0.22 },
  { name: 'Stabilus', slug: 'stabilus', aspect: 10.518, scale: 0.59 },
  { name: 'StickItUp', slug: 'stickitup', aspect: 2.321, scale: 1.13 },
  { name: 'Technix', slug: 'technix', aspect: 7.518, scale: 0.74 },
  { name: 'ThreeBond', slug: 'threebond', aspect: 4.107, scale: 0.83 },
  { name: 'Vista Auto', slug: 'vista-auto', aspect: 2.991, scale: 0.96 },
  { name: 'Woscher', slug: 'woscher', aspect: 4.393, scale: 0.95 },
  { name: 'Xenum', slug: 'xenum', aspect: 14.679, scale: 0.51 },
];
/** Every brand with a logo of its own, shelf first; includes brands that have no parts listed yet. */
export const allBrandLogos: readonly BrandLogo[] = [...brandLogos, ...extraLogos];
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
 *  in public/brands/light/ with that lettering back in near-black (made by a script from these files, or for
 *  the 23 Dec 2026 additions straight from the brand's original artwork; white inside a brand's own
 *  coloured panel is left alone). Shown by CSS only on html[data-theme='light']
 *  (classes bl-d / bl-l, styles/theme-light.css). Champion's black frame looked wrong, so it has none. */
const LIGHT_TWINS = new Set([
  'auto-koi', 'bardahl', 'blaupunkt', 'bosch', 'continental', 'delphi', 'galio', 'kk-lighting', 'mahle', 'tvs-girling',
  // 23 Dec 2026 additions
  'abro', 'airpro', 'ais', 'alpine', 'amsoil', 'assia', 'banco', 'bando',
  'baspro', 'bergmann', 'ceradrive', 'corteco', 'e-e-turbo', 'elofic', 'elpis', 'eurorepar',
  'exedy', 'fae', 'fenner', 'fleettrack', 'fte', 'garrett', 'garware', 'gates',
  'gkn', 'goetze', 'hanon', 'hans-pries', 'hengst', 'hitachi', 'hl-mando', 'hyoko',
  'ide-autoworks', 'imperial-auto', 'jagan', 'keizo-london', 'lemforder', 'meguiar-s', 'mei', 'metzger',
  'meyle', 'motherson', 'mytvs', 'neolite', 'nrb', 'phoenix', 'pidilite', 'pix',
  'premier-plus', 'prigan', 'pruvu', 'qubo', 'remsons', 'roadcast', 'rockford-fosgate', 'roulunds',
  'sachs', 'smic', 'soft99', 'sony', 'spark-minda', 'spicer', 'srf', 'stp',
  'subros', 'talbros', 'technix', 'turtle-wax', 'ucal', 'ufi', 'woscher', 'wurth',
  'xenum', 'zic',
]);
export function brandLogoLight(file: string): string | null {
  return LIGHT_TWINS.has(file) ? `/brands/light/${file}.webp` : null;
}
