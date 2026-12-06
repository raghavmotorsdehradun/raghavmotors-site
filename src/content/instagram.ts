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
