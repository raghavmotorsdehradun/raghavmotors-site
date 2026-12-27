/**
 * The cars people know best, first in the home "Find parts for your car" row (garv, 27 Dec 2026: "put the
 * famous ones first and then a scroll"). Model slugs per make, in order. Every other model follows, the ones
 * with the most parts first; a make without an entry goes by parts alone. A slug with no parts is skipped.
 */
export const popularCars: Record<string, string[]> = {
  'maruti-suzuki': ['swift', 'wagonr', 'dzire', 'baleno', 'alto', 'brezza', 'ertiga', 'ciaz', 'celerio', 'eeco', 'alto-k10', 'ignis'],
  hyundai: ['i20', 'creta', 'verna', 'grand-i10', 'i10', 'venue', 'santro', 'aura', 'xcent', 'eon'],
  tata: ['nexon', 'tiago', 'punch', 'harrier', 'safari', 'altroz', 'tigor', 'indica', 'sumo', 'nano'],
  mahindra: ['scorpio', 'bolero', 'thar', 'xuv500', 'xuv700', 'xuv300', 'scorpio-n', 'tuv300', 'kuv100', 'xylo'],
  toyota: ['innova', 'fortuner', 'innova-crysta', 'etios', 'corolla', 'glanza', 'urban-cruiser-hyryder', 'corolla-altis'],
  honda: ['city', 'amaze', 'jazz', 'wr-v', 'civic', 'brio', 'cr-v', 'elevate'],
};

/** Models of one make in that order. `parts` gives a model's part count. */
export function byPopularity<T extends { slug: string }>(make: string, models: readonly T[], parts: (m: T) => number): T[] {
  const first = popularCars[make] ?? [];
  const rank = (m: T) => { const i = first.indexOf(m.slug); return i < 0 ? first.length : i; };
  return models.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || parts(b.m) - parts(a.m) || a.i - b.i).map((x) => x.m);
}
