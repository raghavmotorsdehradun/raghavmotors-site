/**
 * Posts for the home page "Follow us on Instagram" grid (garv, 6 Dec 2026). Empty until the shop picks
 * some: add up to 8 of the shop's own posts, each with its post link and a square image saved in
 * public/instagram/<file>.webp (the shop's own photos only). With none, the section shows the handle
 * and the follow button only.
 */
export interface InstaPost { href: string; img: string; alt: string }
export const instagramPosts: readonly InstaPost[] = [];
