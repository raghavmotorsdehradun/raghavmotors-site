/**
 * JSON-LD builders. Real facts only: no ratings or reviews (self-serving review markup is against
 * Google's rules), no price range. Founding year 2000 is the owner's fact (Raghav Motors started in
 * 2000; Das Sons before it). Products carry no `offers` because the site shows no prices.
 */
import { absoluteUrl } from '../../lib/config';
import { justdial } from '../../content/reviews';
import { delivery, services, shopHours } from '../../content/shop';
import { altPhones, carFullName, e164India } from '../../lib/format';
import { specRows } from '../../lib/specs';
import type { ProductDetail, ShopSettings } from '../../lib/data/types';

/**
 * The shop's pin, from its own Google Business Profile (the owner's map link resolves to
 * 30.3376418, 78.0569716; checked 3 Dec 2026). Five decimals is about 1 m. The Maps CID link is the
 * stable address of that same Google listing, so search engines can tie this site to it.
 */
const GEO = { '@type': 'GeoCoordinates', latitude: 30.33764, longitude: 78.05697 } as const;
const GOOGLE_MAPS_CID = 'https://maps.google.com/?cid=16514802603349007814';

/** Towns are cities; Pauri Garhwal is a district. */
const place = (name: string) => ({ '@type': /garhwal/i.test(name) ? 'AdministrativeArea' : 'City', name });

type Json = Record<string, unknown>;

/** "10 AM to 8 PM" style text is free-form, so the structured hours are fixed to the brief. */
const OPENING_HOURS = [
  {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: `${String(shopHours.open).padStart(2, '0')}:00`,
    closes: `${shopHours.close}:00`,
  },
];

/** The shop. Address is parsed only for the postcode; the street line stays as typed by the owner. */
export function businessSchema(s: ShopSettings): Json {
  const sameAs = [s.instagram_url, s.facebook_url, s.google_profile_url, GOOGLE_MAPS_CID, justdial.url].filter(Boolean) as string[];
  const out: Json = {
    '@context': 'https://schema.org',
    '@type': 'AutoPartsStore',
    '@id': absoluteUrl('/#shop'),
    name: s.shop_name,
    alternateName: `${s.shop_name} Dehradun`,
    url: absoluteUrl('/'),
    image: absoluteUrl('/og-default.png'),
    logo: absoluteUrl('/logo.png'),
    // second number (calls only) when the shop has set one
    telephone: altPhones(s).length ? [s.phone, ...altPhones(s)].map(e164India) : e164India(s.phone),
    address: {
      '@type': 'PostalAddress',
      streetAddress: '87 Rajpur Road, Dilaram Bazaar, opp. Pantaloons Showroom',
      addressLocality: 'Dehradun',
      addressRegion: 'Uttarakhand',
      postalCode: '248001',
      addressCountry: 'IN',
    },
    geo: GEO,
    openingHoursSpecification: OPENING_HOURS,
    description: `Car parts, accessories and batteries on Rajpur Road, Dehradun. Genuine company parts and many other brands, from budget to premium. ${delivery.localText} Parts sent to ${delivery.sentTo.join(', ')}. ${delivery.otherText}`,
    areaServed: [delivery.local, ...delivery.sentTo].map(place),
    currenciesAccepted: 'INR',
    contactPoint: { '@type': 'ContactPoint', telephone: e164India(s.phone), contactType: 'customer service' },
    foundingDate: '2000',
    knowsAbout: ['Car spare parts', 'Car batteries', 'Car accessories', 'Engine oil', 'Brake pads', 'Car battery jump start', 'Car service', 'Denting and painting'],
    // Each service has its own page whose Service node carries this @id.
    makesOffer: [
      ...services.filter((x) => x.slug !== 'accessories').map((x) => ({ '@type': 'Offer', itemOffered: { '@id': absoluteUrl(`/services/${x.slug}#service`) } })),
      { '@type': 'Offer', itemOffered: { '@id': absoluteUrl('/jump-start#service') } },
    ],
  };
  if (s.map_url) out.hasMap = s.map_url;
  if (sameAs.length) out.sameAs = sameAs;
  return out;
}

export interface Crumb { name: string; path: string }

export function breadcrumbSchema(crumbs: Crumb[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

/** Product without offers. mpn = part number (the RM shop code is not published). */
export function productSchema(p: ProductDetail, path: string): Json {
  const out: Json = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    url: absoluteUrl(path),
  };
  if (p.partNumber) out.mpn = p.partNumber;
  if (p.brand) out.brand = { '@type': 'Brand', name: p.brand };
  if (p.description) out.description = p.description;
  out.category = p.parentCategory ? `${p.parentCategory.name} > ${p.category.name}` : p.category.name;
  const imgs = p.images.map((i) => (i.src.startsWith('http') ? i.src : absoluteUrl(i.src)));
  if (imgs.length) out.image = imgs;
  // The cars it is listed for (what AI search and "<part> for <car>" queries look for). Capped so a
  // part that fits a whole range does not make a huge block.
  if (!p.isUniversal) {
    const cars = [...new Set(p.fitments.filter((f) => f.model).map((f) => carFullName(f.make, f.model)))].slice(0, 30);
    if (cars.length) out.isAccessoryOrSparePartFor = cars.map((name) => ({ '@type': 'Car', name }));
  }
  const props = specRows(p.specs).slice(0, 12).map((r) => ({ '@type': 'PropertyValue', name: r.label, value: r.value }));
  if (props.length) out.additionalProperty = props;
  return out;
}

/** Breadcrumb trail for a product: Home > Categories > parent > category > product (same root as category pages). */
export function productCrumbs(p: ProductDetail, path: string): Crumb[] {
  const trail: Crumb[] = [{ name: 'Home', path: '/' }, { name: 'Categories', path: '/categories' }];
  if (p.parentCategory) trail.push({ name: p.parentCategory.name, path: `/category/${p.parentCategory.slug}` });
  trail.push({ name: p.category.name, path: `/category/${p.category.slug}` });
  trail.push({ name: p.name, path });
  return trail;
}

/** Jump start service (the one place a price is allowed: from 600 rupees). Provider is the shop entity. */
export function jumpStartSchema(path: string): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': absoluteUrl('/jump-start#service'),
    serviceType: 'Jump start',
    name: 'Jump start in Dehradun',
    url: absoluteUrl(path),
    provider: { '@id': absoluteUrl('/#shop') },
    areaServed: { '@type': 'City', name: 'Dehradun' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      priceSpecification: { '@type': 'PriceSpecification', minPrice: 600, priceCurrency: 'INR' },
    },
  };
}

/** A service the shop does (no offers: the site shows no prices). */
export function serviceSchema(name: string, slug: string, description: string): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': absoluteUrl(`/services/${slug}#service`),
    serviceType: name,
    name: `${name} in Dehradun`,
    description,
    url: absoluteUrl(`/services/${slug}`),
    provider: { '@id': absoluteUrl('/#shop') },
    areaServed: { '@type': 'City', name: 'Dehradun' },
  };
}

/** /contact: the page about the shop; its main entity is the shop node every page carries. */
export function contactPageSchema(path: string, name: string): Json {
  return {
    '@context': 'https://schema.org',
    '@type': ['AboutPage', 'ContactPage'],
    name,
    url: absoluteUrl(path),
    mainEntity: { '@id': absoluteUrl('/#shop') },
  };
}

/**
 * FAQ markup. Google shows FAQ rich results only for a few authoritative sites now, but AI search
 * (AI Overviews, ChatGPT, Perplexity) reads question-and-answer pairs well. Every question and answer
 * must also be visible on the page, word for word.
 */
export interface Faq { q: string; a: string }
export function faqSchema(items: Faq[], path: string): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: absoluteUrl(path),
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

/** The website itself, on the home page: gives search engines the site name to show in results. */
export function websiteSchema(s: ShopSettings): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    name: s.shop_name,
    alternateName: [`${s.shop_name} Dehradun`],
    url: absoluteUrl('/'),
    inLanguage: 'en-IN',
    publisher: { '@id': absoluteUrl('/#shop') },
  };
}

/** /brands: a collection page whose main entity is the list of brands, each linking to its own page. */
export function brandListSchema(name: string, path: string, brands: { name: string; path: string; logo?: string | null }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: absoluteUrl(path),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: brands.length,
      itemListElement: brands.map((b, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: { '@type': 'Brand', name: b.name, url: absoluteUrl(b.path), ...(b.logo ? { logo: absoluteUrl(b.logo) } : {}) },
      })),
    },
  };
}
