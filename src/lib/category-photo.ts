/**
 * Real photos for category and type tiles (owner, 8 Dec 2026: tiles show photos only, no drawings).
 * Every value is an 800 px picture in public/cat-photo/ (the 400 px twin is the same name with -400), made for the tiles:
 * the shop's own product photos, cut out and set in one bright studio with a colour per category, so they look lively
 * (garv, 23 Dec 2026: the plain ones were "all silver or all black"). Sources: CREDITS.txt there.
 * NO BRANDS (garv, 23 Dec 2026): a category tile must look generic, not like a bestseller card, so names are cleaned off
 * and the bottles, battery and filter carry a plain label ("Engine Oil 5W-30", "12V"). Product pages keep the real photos.
 * New picture, new file name: phones keep these files for 30 days.
 *
 * Lookup (categoryPhoto): the slug, then the parent category's slug, then the More Parts photo, so a type the shop
 * adds later, or one without a photo of its own (marked below), shows its category's photo. A category's own
 * `image_path` (shop upload) wins on every page that has one; callers pass it as `own`.
 * The generated drawings (public/cat-art, category-art.ts) are NOT used for category or type tiles any more;
 * the no-photo placeholder for products (components/NoPhoto.astro) still uses them.
 */
import { img } from './img';

const PHOTO: Record<string, string> = {
  // engine-oil-fluids
  'engine-oil-fluids': '/cat-photo/studio-engine-oil-fluids-800.webp',
  'engine-oil': '/cat-photo/studio-engine-oil-800.webp',
  'additives-other-fluids': '/cat-photo/studio-additives-800.webp',
  'gear-oil': '/cat-photo/studio-gear-oil-800.webp',
  'coolant': '/cat-photo/studio-coolant-800.webp',
  'brake-fluid': '/cat-photo/studio-brake-fluid-800.webp',
  // filters
  'filters': '/cat-photo/studio-filters-800.webp',
  'air-filters': '/cat-photo/studio-air-filters-800.webp',
  'cabin-filters': '/cat-photo/studio-cabin-filters-800.webp',
  'oil-filters': '/cat-photo/studio-oil-filters-800.webp',
  'fuel-filters': '/cat-photo/studio-fuel-filters-800.webp',
  'other-filters': '/cat-photo/studio-other-filters-800.webp',
  // 'cng-filters': no usable own photo, uses the parent's
  // brakes
  'brakes': '/cat-photo/studio-brakes-800.webp',
  'brake-pads': '/cat-photo/studio-brake-pads-800.webp',
  'brake-cylinders-calipers': '/cat-photo/studio-brake-cylinders-800.webp',
  'brake-shoes': '/cat-photo/studio-brake-shoes-800.webp',
  'brake-discs': '/cat-photo/studio-brake-discs-800.webp',
  'brake-parts': '/cat-photo/studio-brake-parts-800.webp',
  // 'brake-hoses-cables': no usable own photo, uses the parent's
  // batteries
  'batteries': '/cat-photo/studio-battery-800.webp',
  'car-batteries': '/cat-photo/studio-battery-800.webp',
  // suspension-steering
  'suspension-steering': '/cat-photo/studio-suspension-steering-800.webp',
  'struts': '/cat-photo/studio-suspension-steering-800.webp',
  'bushes': '/cat-photo/studio-bushes-800.webp',
  'mounts': '/cat-photo/studio-mounts-800.webp',
  'tie-rod-ends': '/cat-photo/studio-tie-rod-ends-800.webp',
  'control-arms': '/cat-photo/studio-control-arms-800.webp',
  'shock-absorbers': '/cat-photo/studio-shock-absorbers-800.webp',
  'stabiliser-links': '/cat-photo/studio-stabiliser-links-800.webp',
  'ball-joints': '/cat-photo/studio-ball-joints-800.webp',
  // 'gas-springs': no usable own photo, uses the parent's
  'steering-parts': '/cat-photo/studio-steering-parts-800.webp',
  'drive-shafts': '/cat-photo/studio-drive-shafts-800.webp',
  'suspension-kits': '/cat-photo/studio-suspension-kits-800.webp',
  // 'springs': no usable own photo, uses the parent's
  'suspension-parts': '/cat-photo/studio-suspension-parts-800.webp',
  // lighting
  'lighting': '/cat-photo/studio-lighting-800.webp',
  'tail-lights': '/cat-photo/studio-tail-lights-800.webp',
  'headlights': '/cat-photo/studio-headlights-800.webp',
  'bulbs': '/cat-photo/studio-bulbs-800.webp',
  'indicators-other-lamps': '/cat-photo/studio-indicators-800.webp',
  'fog-lamps': '/cat-photo/studio-fog-lamps-800.webp',
  'led-bulbs': '/cat-photo/studio-led-bulbs-800.webp',
  'lamp-lenses-reflectors': '/cat-photo/studio-reflectors-800.webp',
  // ignition
  'ignition': '/cat-photo/studio-spark-plugs-800.webp',
  'spark-plugs': '/cat-photo/studio-spark-plugs-800.webp',
  'glow-plugs': '/cat-photo/studio-glow-plugs-800.webp',
  'ignition-coils': '/cat-photo/studio-ignition-coils-800.webp',
  // clutch
  'clutch': '/cat-photo/studio-clutch-800.webp',
  'clutch-cables-cylinders': '/cat-photo/studio-clutch-cables-800.webp',
  'clutch-kits': '/cat-photo/studio-clutch-800.webp',
  // belts-pulleys
  'belts-pulleys': '/cat-photo/studio-belts-800.webp',
  'fan-drive-belts': '/cat-photo/studio-belts-800.webp',
  // wipers
  'wipers': '/cat-photo/studio-wipers-800.webp',
  'wiper-blades': '/cat-photo/studio-wiper-blades-800.webp',
  // electricals
  'electricals': '/cat-photo/studio-electricals-800.webp',
  'horns': '/cat-photo/studio-horns-800.webp',
  'alternators': '/cat-photo/studio-alternators-800.webp',
  'starter-motors': '/cat-photo/studio-starter-motors-800.webp',
  'sensors': '/cat-photo/studio-sensors-800.webp',
  // 'relays-switches-fuses': no usable own photo, uses the parent's
  // mirrors
  'mirrors': '/cat-photo/studio-mirrors-800.webp',
  'side-mirrors': '/cat-photo/studio-mirrors-800.webp',
  // car-accessories
  'car-accessories': '/cat-photo/studio-car-accessories-800.webp',
  'floor-mats': '/cat-photo/studio-floor-mats-800.webp',
  'other-accessories': '/cat-photo/studio-other-accessories-800.webp',
  'car-covers': '/cat-photo/studio-car-covers-800.webp',
  // 'gadgets-tools': no usable own photo, uses the parent's
  // car-audio
  'car-audio': '/cat-photo/studio-car-audio-800.webp',
  'music-systems': '/cat-photo/studio-music-systems-800.webp',
  'amplifiers-subwoofers': '/cat-photo/studio-subwoofer-800.webp',
  'speakers': '/cat-photo/studio-speaker-800.webp',
  // car-care
  'car-care': '/cat-photo/studio-car-care-800.webp',
  'cleaners-polish': '/cat-photo/studio-spray-800.webp',
  'air-fresheners': '/cat-photo/studio-air-fresheners-800.webp',
  // more-parts
  'more-parts': '/cat-photo/studio-more-parts-800.webp',
  // 'other-parts': no usable own photo, uses the parent's
  // cooling-ac
  'cooling-ac': '/cat-photo/studio-cooling-ac-800.webp',
  'ac-parts': '/cat-photo/studio-ac-parts-800.webp',
  'cooling-fans': '/cat-photo/studio-cooling-fans-800.webp',
  // "More parts, on order" families the catalogue does not list yet (src/content/on-request.ts): the closest real photo we have
  'engine-parts': '/cat-photo/studio-more-parts-800.webp', // gasket (Gaskets & Seals is one of its types)
  'body-parts': '/cat-photo/studio-mirrors-800.webp', // side mirror (a body part)
  'cables': '/cat-photo/studio-sensors-800.webp', // wheel speed sensor lead: weak stand-in, replace when a cable photo exists
};

const FALLBACK = PHOTO['more-parts']!;

/** The tile photo for a category or type: `own` (shop upload URL) > mapped photo > parent's > fallback. */
export interface CatPhoto { src: string; srcset: string | null; width: 400; height: 400 }

export function categoryPhotoPath(slug: string | null | undefined, parentSlug?: string | null): string {
  return (slug && PHOTO[slug]) || (parentSlug && PHOTO[parentSlug]) || FALLBACK;
}

/** URL (400 px) of the mapped photo for a slug, optional parent slug; never empty. */
export function categoryPhoto(slug: string | null | undefined, parentSlug?: string | null): string {
  return img(categoryPhotoPath(slug, parentSlug).replace('-800.webp', '-400.webp'));
}

/** Same with the 400 and 800 px pair for srcset. */
export function categoryPhotoSet(slug: string | null | undefined, parentSlug?: string | null): CatPhoto {
  const full = categoryPhotoPath(slug, parentSlug);
  return { src: img(full.replace('-800.webp', '-400.webp')), srcset: `${img(full.replace('-800.webp', '-400.webp'))} 400w, ${img(full)} 800w`, width: 400, height: 400 };
}
