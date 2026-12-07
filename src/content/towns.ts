/**
 * Delivery town pages (/delivery/<slug>). Owner approved them on 7 Dec 2026 (this reverses the
 * earlier "no town pages" decision). The list of places is NOT retyped here: it is derived from
 * `delivery.groups` in content/shop.ts, so adding a place there adds its page.
 *
 * No filler lines about a town (garv, 7 Dec 2026: text must read human, no padding), no distances,
 * no travel times, nothing about what people in a town buy: none of it is known.
 */
import { delivery } from './shop';

export interface Town {
  slug: string;
  name: string;
  /** Group name from delivery.groups, e.g. "Hills". */
  group: string;
  /** Short group phrase from delivery.groups, e.g. "the hills". */
  phrase: string;
}

export const slugify = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const towns: readonly Town[] = delivery.groups.flatMap((g) =>
  g.places.map((name) => ({ slug: slugify(name), name, group: g.name, phrase: g.phrase })),
);

export const townBySlug = (slug: string | undefined): Town | undefined => towns.find((t) => t.slug === slug);

/** The other places in the same group, for the "also sent to" links. */
export const siblingsOf = (t: Town): Town[] => towns.filter((x) => x.group === t.group && x.slug !== t.slug);
