/**
 * Delivery town pages (/delivery/<slug>). Owner approved them on 7 Dec 2026 (this reverses the
 * earlier "no town pages" decision). The list of places is NOT retyped here: it is derived from
 * `delivery.groups` in content/shop.ts, so adding a place there adds its page.
 *
 * `geo` is plain geographic common knowledge only (district, hill or plains). No distances, no
 * travel times, and nothing about what people in a town buy or how fast parts arrive: none of it
 * is known. A town without a `geo` line simply shows none.
 */
import { delivery } from './shop';

export interface Town {
  slug: string;
  name: string;
  /** Group name from delivery.groups, e.g. "Hills". */
  group: string;
  /** Short group phrase from delivery.groups, e.g. "the hills". */
  phrase: string;
  /** One certain geographic line, or null. */
  geo: string | null;
}

const GEO: Record<string, string> = {
  Premnagar: 'Premnagar is in Dehradun district.',
  Selaqui: 'Selaqui is in Dehradun district.',
  Vikasnagar: 'Vikasnagar is in Dehradun district.',
  Doiwala: 'Doiwala is in Dehradun district.',
  'Paonta Sahib': 'Paonta Sahib is in Himachal Pradesh.',
  Mussoorie: 'Mussoorie is a hill town in Dehradun district.',
  Landour: 'Landour is a hill area next to Mussoorie.',
  Dhanaulti: 'Dhanaulti is a hill place in Tehri Garhwal district.',
  Chamba: 'Chamba is a hill town in Tehri Garhwal district.',
  Tehri: 'Tehri is in Tehri Garhwal district, in the hills.',
  Uttarkashi: 'Uttarkashi is a hill town and the headquarters of Uttarkashi district.',
  'Pauri Garhwal': 'Pauri Garhwal is a hill district of Uttarakhand.',
  Rishikesh: 'Rishikesh is on the river Ganga, where the hills meet the plains.',
  Haridwar: 'Haridwar is a city on the river Ganga, in the plains.',
};

export const slugify = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const towns: readonly Town[] = delivery.groups.flatMap((g) =>
  g.places.map((name) => ({ slug: slugify(name), name, group: g.name, phrase: g.phrase, geo: GEO[name] ?? null })),
);

export const townBySlug = (slug: string | undefined): Town | undefined => towns.find((t) => t.slug === slug);

/** The other places in the same group, for the "also sent to" links. */
export const siblingsOf = (t: Town): Town[] => towns.filter((x) => x.group === t.group && x.slug !== t.slug);
