/**
 * Real photos for category and type tiles (owner, 8 Dec 2026: tiles show photos only, no drawings).
 * Every value is the 800 px catalogue photo of one real product (public/catalogue-img/, the site's square,
 * light studio-backdrop look); the 400 px twin is the same name with -400. Picks: design/category-real/picks.json,
 * with a better photo chosen by hand for mirrors, power steering (steering-parts), wheel speed sensor (sensors).
 * Belts & Pulleys: the one shared Optibelt ribbed-belt photo. More Parts: see public/cat-photo/CREDITS.txt.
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
  'engine-oil-fluids': '/catalogue-img/6c69f3c0a5aa9ed2-800.webp',
  'engine-oil': '/catalogue-img/6c69f3c0a5aa9ed2-800.webp',
  'additives-other-fluids': '/catalogue-img/ce3377516fe09ed2-800.webp',
  'gear-oil': '/catalogue-img/d2c700970b409ed2-800.webp',
  'coolant': '/catalogue-img/40743ffe85f29ed2-800.webp',
  'brake-fluid': '/catalogue-img/fe52764b3a979ed2-800.webp',
  // filters
  'filters': '/catalogue-img/34725b81cc529ed2-800.webp',
  'air-filters': '/catalogue-img/e9ad8321e1869ed2-800.webp',
  'cabin-filters': '/catalogue-img/d3ac347946d69ed2-800.webp',
  'oil-filters': '/catalogue-img/34725b81cc529ed2-800.webp',
  'fuel-filters': '/catalogue-img/b2054eda30539ed2-800.webp',
  'other-filters': '/catalogue-img/144e055c9a7f9ed2-800.webp',
  // 'cng-filters': no usable own photo, uses the parent's
  // brakes
  'brakes': '/catalogue-img/e24d281433179ed2-800.webp',
  'brake-pads': '/catalogue-img/e24d281433179ed2-800.webp',
  'brake-cylinders-calipers': '/catalogue-img/87bff3c9b1d99ed2-800.webp',
  'brake-shoes': '/catalogue-img/cfe5f305735f9ed2-800.webp',
  'brake-discs': '/catalogue-img/e525f91767269ed2-800.webp',
  'brake-parts': '/catalogue-img/2b500b686ccc9ed2-800.webp',
  // 'brake-hoses-cables': no usable own photo, uses the parent's
  // batteries
  'batteries': '/catalogue-img/7f6dbb31ac679ed2-800.webp',
  'car-batteries': '/catalogue-img/7f6dbb31ac679ed2-800.webp',
  // suspension-steering
  'suspension-steering': '/catalogue-img/840660e026639ed2-800.webp',
  'struts': '/catalogue-img/840660e026639ed2-800.webp',
  'bushes': '/catalogue-img/bb4ba81b074a9ed2-800.webp',
  'mounts': '/catalogue-img/e9a2e52813339ed2-800.webp',
  'tie-rod-ends': '/catalogue-img/49f8a5894a339ed2-800.webp',
  'control-arms': '/catalogue-img/cbbd15bd8e379ed2-800.webp',
  'shock-absorbers': '/catalogue-img/067951747cb99ed2-800.webp',
  'stabiliser-links': '/catalogue-img/7fa23182ec409ed2-800.webp',
  'ball-joints': '/catalogue-img/fd3f18ac33099ed2-800.webp',
  // 'gas-springs': no usable own photo, uses the parent's
  'steering-parts': '/catalogue-img/e4812f14725d9ed2-800.webp',
  'drive-shafts': '/catalogue-img/841181f669739ed2-800.webp',
  'suspension-kits': '/catalogue-img/704ed677b7469ed2-800.webp',
  // 'springs': no usable own photo, uses the parent's
  'suspension-parts': '/catalogue-img/49a6915b43699ed2-800.webp',
  // lighting
  'lighting': '/catalogue-img/9743417054a69ed2-800.webp',
  'tail-lights': '/catalogue-img/38ffe153bf739ed2-800.webp',
  'headlights': '/catalogue-img/23af0b544cce9ed2-800.webp',
  'bulbs': '/catalogue-img/9743417054a69ed2-800.webp',
  'indicators-other-lamps': '/catalogue-img/fb88955cf1c59ed2-800.webp',
  'fog-lamps': '/catalogue-img/5b2e9775f4b69ed2-800.webp',
  'led-bulbs': '/catalogue-img/d86be0eb0e1f9ed2-800.webp',
  'lamp-lenses-reflectors': '/catalogue-img/8bd448e80f0c9ed2-800.webp',
  // ignition
  'ignition': '/catalogue-img/8f1800bf3f649ed2-800.webp',
  'spark-plugs': '/catalogue-img/8f1800bf3f649ed2-800.webp',
  'glow-plugs': '/catalogue-img/043a8ecc09409ed2-800.webp',
  'ignition-coils': '/catalogue-img/4f4404ec60179ed2-800.webp',
  // clutch
  'clutch': '/catalogue-img/9327640d804e9ed2-800.webp',
  'clutch-cables-cylinders': '/catalogue-img/be340af2a6929ed2-800.webp',
  'clutch-kits': '/catalogue-img/9327640d804e9ed2-800.webp',
  // belts-pulleys
  'belts-pulleys': '/catalogue-img/5ac99ccdd5479ed2-800.webp',
  'fan-drive-belts': '/catalogue-img/5ac99ccdd5479ed2-800.webp',
  // wipers
  'wipers': '/catalogue-img/689311ad7a259ed2-800.webp',
  'wiper-blades': '/catalogue-img/c7e9d1d652519ed2-800.webp',
  // electricals
  'electricals': '/catalogue-img/f5b9744059a49ed2-800.webp',
  'horns': '/catalogue-img/3fe5d1554d599ed2-800.webp',
  'alternators': '/catalogue-img/f5b9744059a49ed2-800.webp',
  'starter-motors': '/catalogue-img/584515e0ab579ed2-800.webp',
  'sensors': '/catalogue-img/36765ea9cc719ed2-800.webp',
  // 'relays-switches-fuses': no usable own photo, uses the parent's
  // mirrors
  'mirrors': '/catalogue-img/0a8c2eab28cd9ed2-800.webp',
  'side-mirrors': '/catalogue-img/0a8c2eab28cd9ed2-800.webp',
  // car-accessories
  'car-accessories': '/catalogue-img/44387064f6199ed2-800.webp',
  'floor-mats': '/catalogue-img/a45ea70cf7e89ed2-800.webp',
  'other-accessories': '/catalogue-img/cc95bb8008389ed2-800.webp',
  'car-covers': '/catalogue-img/bdb9427891f49ed2-800.webp',
  // 'gadgets-tools': no usable own photo, uses the parent's
  // car-audio
  'car-audio': '/catalogue-img/17c9d0a020e19ed2-800.webp',
  'music-systems': '/catalogue-img/17c9d0a020e19ed2-800.webp',
  'amplifiers-subwoofers': '/catalogue-img/cc0f115ebf6e9ed2-800.webp', // Blaupunkt GTB 8200 A (its product sits under Music Systems)
  'speakers': '/catalogue-img/09f256e7ebbc9ed2-800.webp', // Blaupunkt TW 1600.4 driver
  // car-care
  'car-care': '/catalogue-img/43ea4167eccd9ed2-800.webp',
  'cleaners-polish': '/catalogue-img/51ee44fe5a5b9ed2-800.webp',
  'air-fresheners': '/catalogue-img/8650189f8ae99ed2-800.webp',
  // more-parts
  'more-parts': '/cat-photo/more-parts-800.webp',
  // 'other-parts': no usable own photo, uses the parent's
  // cooling-ac
  'cooling-ac': '/catalogue-img/0779df34172f9ed2-800.webp',
  'ac-parts': '/catalogue-img/0779df34172f9ed2-800.webp',
  'cooling-fans': '/catalogue-img/0b336418e83f9ed2-800.webp',
  // "More parts, on order" families the catalogue does not list yet (src/content/on-request.ts): the closest real photo we have
  'engine-parts': '/cat-photo/more-parts-800.webp', // gasket (Gaskets & Seals is one of its types)
  'body-parts': '/catalogue-img/0a8c2eab28cd9ed2-800.webp', // side mirror (a body part)
  'cables': '/catalogue-img/36765ea9cc719ed2-800.webp', // wheel speed sensor lead: weak stand-in, replace when a cable photo exists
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
