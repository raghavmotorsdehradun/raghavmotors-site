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
  workshops: '/workshops',
  contact: '/contact',
  /** Built by package C (review round 2). */
  jumpStart: '/jump-start',
  /** Brand pages (SEO package, 2 Dec 2026). */
  brands: '/brands',
  brand: (slug: string) => `/brands/${slug}`,
  /** Where parts are delivered and sent (SEO package). */
  delivery: '/delivery',
  /** Short link the shop sends after a sale: Google and Justdial review buttons (noindex). */
  review: '/review',
  admin: '/admin',
} as const;

export const NAV = [
  { href: routes.categories, label: 'All categories' },
  { href: routes.cars, label: 'Shop by car' },
  { href: routes.request, label: 'Request a part' },
  { href: routes.workshops, label: 'Workshops and garages' },
  { href: routes.jumpStart, label: 'Jump start' },
  { href: '/delivery', label: 'Delivery areas' },
  { href: routes.contact, label: 'About and contact' },
] as const;
