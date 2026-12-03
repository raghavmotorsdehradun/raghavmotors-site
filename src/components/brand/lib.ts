/** Brand page helpers. routes.brands / routes.brand live in src/lib/routes.ts (lead-owned); these mirror them until merged. */
import type { BrandRow, CategoryNode, DataSource } from '../../lib/data/types';

import { routes } from '../../lib/routes';
export const brandsPath = routes.brands;
export const brandPath = routes.brand;

/** Brands with at least one product, with their part count, in the order of the brand list. */
export async function brandsWithParts(data: DataSource, brands: BrandRow[]): Promise<{ brand: BrandRow; count: number }[]> {
  const facets = await data.getFacets({ q: '' });
  const counted = new Map(facets.brands.map((f) => [f.id, f.count]));
  const rows = await Promise.all(brands.map(async (brand) => {
    let count = counted.get(brand.id);
    if (count === undefined) return null; // not in the facet list: no products
    if (count === null) { // source cannot count: probe for at least one
      const r = await data.listProducts({ q: '', brandIds: [brand.id], limit: 1 });
      count = r.items.length > 0 ? (typeof r.total === 'number' ? r.total : 1) : 0;
    }
    return count > 0 ? { brand, count } : null;
  }));
  return rows.filter((r): r is { brand: BrandRow; count: number } => !!r);
}

/** "Hella, Bosch and Philips" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export interface BrandInGroup { brand: BrandRow; count: number; types: string[]; href: string }
export interface BrandGroup { cat: CategoryNode; brands: BrandInGroup[]; count: number }

/**
 * The /brands page's groups: each main category with the brands that have parts in it.
 * A brand shows in its biggest category always, and in any other where it has at least MIN parts
 * (so a stray one or two parts don't put a lighting brand under Wipers). "More Parts" is left out.
 */
export async function brandGroups(data: DataSource, tree: CategoryNode[], list: { brand: BrandRow; count: number }[], min = 5): Promise<BrandGroup[]> {
  const perBrand = await Promise.all(list.map(async ({ brand }) => {
    const f = await data.getFacets({ q: '', brandIds: [brand.id] });
    return { brand, tops: f.tops };
  }));
  const groups: BrandGroup[] = [];
  for (const cat of tree) {
    if (cat.slug === 'more-parts') continue;
    const inCat = perBrand.filter(({ tops }) => {
      const n = tops[cat.id] ?? 0;
      if (n <= 0) return false;
      const biggest = Math.max(...Object.values(tops));
      return n >= min || n === biggest;
    });
    if (!inCat.length) continue;
    const brands = await Promise.all(inCat.map(async ({ brand, tops }) => {
      const f = cat.children.length > 1 ? await data.getFacets({ q: '', brandIds: [brand.id], typeParentId: cat.id }) : null;
      const types = f ? cat.children.filter((k) => (f.types[k.id] ?? 0) > 0).sort((a, b) => (f.types[b.id] ?? 0) - (f.types[a.id] ?? 0)).map((k) => k.name) : cat.children.map((k) => k.name);
      // A brand with parts in one category only: its own page already is that view.
      const only = Object.values(tops).filter((n) => n > 0).length <= 1;
      return { brand, count: tops[cat.id] ?? 0, types, href: only ? brandPath(brand.slug) : `${brandPath(brand.slug)}?category=${encodeURIComponent(cat.slug)}` };
    }));
    brands.sort((a, b) => b.count - a.count);
    groups.push({ cat, brands, count: brands.reduce((s, b) => s + b.count, 0) });
  }
  return groups;
}
