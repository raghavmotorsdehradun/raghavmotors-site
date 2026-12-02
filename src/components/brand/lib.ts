/** Brand page helpers. routes.brands / routes.brand live in src/lib/routes.ts (lead-owned); these mirror them until merged. */
import type { BrandRow, DataSource } from '../../lib/data/types';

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
