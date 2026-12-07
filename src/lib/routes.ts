import { ARTICLES_URL, SITE_URL } from './config';

const SHOP_ORIGIN = SITE_URL;

/**
 * Car guides links. With PUBLIC_ARTICLES_URL set they are absolute (https://articles.<domain>/...) and work
 * from either host; otherwise they are /articles/... on the main host. `sub` is the path inside the section.
 */
const guides = (sub = '') => (ARTICLES_URL ? `${ARTICLES_URL}${sub || '/'}` : `/articles${sub}`);

/** Every public URL in one place, so pages and packages link consistently. */
export const routes = {
  home: '/',
  categories: '/categories',
  category: (slug: string) => `/category/${slug}`,
  search: (q?: string) => (q ? `/search?q=${encodeURIComponent(q)}` : '/search'),
  cars: '/cars',
  make: (make: string) => `/cars/${make}`,
  model: (make: string, model: string) => `/cars/${make}/${model}`,
  product: (slug: string) => `/part/${slug}`,
  request: '/request',
  /** Personalised order service: a parts list or chassis number, luxury cars, collect next day or delivery (garv, 6 Dec 2026). */
  orderService: '/order-service',
  workshops: '/workshops',
  contact: '/contact',
  /** Built by package C (review round 2). */
  jumpStart: '/jump-start',
  /** Brand pages (SEO package, 2 Dec 2026). */
  brands: '/brands',
  brand: (slug: string) => `/brands/${slug}`,
  /** Where parts are delivered and sent (SEO package). */
  delivery: '/delivery',
  /** One page per place parts are sent to (garv approved town pages, 7 Dec 2026). Slugs from src/content/towns.ts. */
  deliveryTown: (slug: string) => `/delivery/${slug}`,
  /** Battery finder: pick the car, see the batteries that fit (7 Dec 2026). */
  carBattery: '/car-battery',
  /** Short link the shop sends after a sale: Google and Justdial review buttons (noindex). */
  review: '/review',
  /** Service pages (SEO package). */
  services: '/services',
  service: (slug: string) => `/services/${slug}`,
  admin: '/admin',
  /** Car guides section (src/pages/articles, src/layouts/ArticlesLayout.astro). */
  articles: {
    home: () => guides(),
    topic: (t: string) => guides(`/topic/${t}`),
    article: (slug: string) => guides(`/${slug}`),
    /** Same host as the page that asks for it (fetch must be same-origin): always the /articles path. */
    searchIndex: '/articles/search-index.json',
  },
  /** A main-site page from inside the guides: absolute when the guides have their own address. */
  shop: (path: string) => (ARTICLES_URL ? SHOP_ORIGIN + path : path),
} as const;

export const NAV = [
  { href: routes.categories, label: 'All categories' },
  { href: routes.cars, label: 'Shop by car' },
  { href: routes.carBattery, label: 'Car batteries' },
  { href: routes.request, label: 'Request a part' },
  { href: routes.orderService, label: 'Order service: send your list' },
  { href: routes.workshops, label: 'Workshops and garages' },
  { href: routes.jumpStart, label: 'Jump start' },
  { href: routes.services, label: 'Car services' },
  { href: '/delivery', label: 'Delivery areas' },
  { href: routes.contact, label: 'About and contact' },
] as const;
