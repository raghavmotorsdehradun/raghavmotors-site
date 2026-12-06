/**
 * Reels for the home page "Follow us on Instagram" shelf (garv, 6 Dec 2026: "add some reels of Instagram
 * like autodecode has done"). The shop's own reels from instagram.com/raghav_motors, newest first, taken
 * 6 Dec 2026. Cover frames saved as public/instagram/<id>.webp (432 x 768). `caption` is the reel's own
 * on-screen line. To update: add the reel id here and its cover frame in public/instagram/.
 */
export interface Reel { id: string; caption: string }
export const reels: readonly Reel[] = [
  { id: 'Dfoj54KNTBu', caption: 'New battery in a Honda Amaze' },
  { id: 'Dedyt9cuqui', caption: 'Jump start at Dilaram Chowk' },
  { id: 'DeWB1fJRZYT', caption: 'Jeep Compass jump start' },
  { id: 'DeTefkHh42n', caption: 'MG Hector in for a full service' },
  { id: 'DdqpP_hO8E0', caption: 'Castrol Magnatec campaign for mechanics' },
  { id: 'DdqFoR5hD76', caption: 'Moco LED in a Venue' },
  { id: 'Ddi8-dATP1q', caption: 'Venue in for LED lights' },
  { id: 'DbGLKTzho9k', caption: 'Audi A4 in for a full service' },
];
export const reelHref = (id: string) => `https://www.instagram.com/reel/${id}/`;
