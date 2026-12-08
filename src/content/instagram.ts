/**
 * Reels for the home page "Follow us on Instagram" shelf (garv, 6 Dec 2026: "add some reels of Instagram
 * like autodecode has done"). The shop's own reels from instagram.com/raghav_motors, picked for clean, well-lit covers
 * (garv, 6 Dec 2026: "pick the ones that look aesthetically good"), taken 6 Dec 2026. Cover frames saved as public/instagram/<id>.webp (432 x 768). `caption` is the reel's own
 * on-screen line. To update: add the reel id here and its cover frame in public/instagram/.
 */
export interface Reel { id: string; caption: string }
export const reels: readonly Reel[] = [
  { id: 'DbGLKTzho9k', caption: 'Audi A4 in for a full service' },
  { id: 'DeWB1fJRZYT', caption: 'Jeep Compass jump start' },
  { id: 'DeTefkHh42n', caption: 'MG Hector in for a full service' },
  { id: 'DTM5gO-gW8d', caption: 'BMW jump start' },
  { id: 'Dfoj54KNTBu', caption: 'New battery in a Honda Amaze' },
  { id: 'DakNzi5S0nM', caption: 'Hyundai Sonata headlight restoration' },
  { id: 'DYNY6wAzK5r', caption: 'New battery in an XUV500' },
  { id: 'DdqFoR5hD76', caption: 'Moco LED in a Venue' },
];
export const reelHref = (id: string) => `https://www.instagram.com/reel/${id}/`;

/**
 * HOME "See us at work" (8 Dec 2026, owner's friend's idea: a looped demonstration video). Components/home/Instagram.astro.
 *
 * WORK_VIDEO is the drop-in. Today it is null because the repo and the shared reels folder hold no real shop
 * footage (the files in reels/reels are screen-recorded promos of this website, not the shop at work, and the
 * Instagram reels cannot be downloaded from here). While it is null the section shows a strip of six reel
 * covers (WORK_STRIP), each linking to its reel on Instagram. To switch to a looping video: put a 6 to 12 s, silent, 720p-or-lower
 * H.264 MP4 (under about 1.5 MB) and a poster (WebP or JPEG) in public/video/ and set, for example:
 *   export const WORK_VIDEO = { src: '/video/shop-at-work.mp4', poster: '/video/shop-at-work.webp', label: 'A jump start in Dehradun' } as WorkVideo | null;
 * Nothing else changes (poster, play/pause button, play only while on screen, no autoplay under reduced motion or Save-Data).
 */
export interface WorkVideo { src: string; poster: string; label: string }
export const WORK_VIDEO = null as WorkVideo | null;
/** while there is no video: the six reel covers in the full-width strip (garv, 8 Dec 2026: one big cover left
 *  the right side empty); with a video: the three small reels beside it */
export const WORK_STRIP: readonly string[] = ['DeWB1fJRZYT', 'DTM5gO-gW8d', 'DYNY6wAzK5r', 'Dfoj54KNTBu', 'DbGLKTzho9k', 'DeTefkHh42n'];
export const WORK_THUMBS: readonly string[] = ['DTM5gO-gW8d', 'DYNY6wAzK5r', 'Dfoj54KNTBu'];
