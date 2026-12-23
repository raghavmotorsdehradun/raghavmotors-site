/**
 * Builds an AdminStore from a small `Persist` (where the shop's rows live) and the auth/photo
 * pieces. The demo keeps rows in memory, Supabase keeps them in tables; every rule is in core.ts.
 */
import type { BaseCatalogue } from '../../lib/data/overlay-merge';
import type { CategoryChange, ProductDoc, ShopStatus } from '../../lib/data/overlay-types';
import { MAX_REVIEW_COUNT, isReviewCount, type ReviewCountFields } from '../../lib/review-counts';
import type { SiteTheme } from '../../lib/theme';
import { AppError } from '../data/errors';
import {
  binOf, catalogueOf, cleanInv, decode, invOf, planDocPatch, planCategoryCreate, planCategoryRemove, planCategoryUpdate, planReorder, planSave, planStatus, productForEdit, touch,
  type ProductRow, type Rows, type State, type StockRow,
} from './core';
import type { AdminStore, HistoryRow, ReviewCountPatch } from './types';

export interface NewHistory { entity: string; entityId: string; action: string; label: string }

export interface Persist {
  /** `base` is given so the demo can seed sample changes from real catalogue ids. */
  loadRows(base: BaseCatalogue): Promise<Rows>;
  putProducts(rows: ProductRow[]): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  putCategories(rows: CategoryChange[]): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  addBrand(name: string): Promise<void>;
  setFeatured(ids: string[]): Promise<void>;
  /** Insert or update one stock row; a row with everything null is deleted. */
  putStock(row: StockRow): Promise<void>;
  addHistory(rows: NewHistory[]): Promise<void>;
  listHistory(page: number, size: number): Promise<{ rows: HistoryRow[]; hasMore: boolean }>;
  /** shop_settings.site_theme */
  getTheme(): Promise<SiteTheme>;
  setTheme(theme: SiteTheme): Promise<void>;
  /** shop_settings review counts; null when the columns do not exist yet. */
  getReviewCounts(): Promise<ReviewCountFields | null>;
  setReviewCounts(patch: ReviewCountPatch): Promise<void>;
}

export const HISTORY_PAGE = 50;
const REFRESH_MS = 20_000;

/**
 * Base catalogue: the bundled file as a content-hashed /_astro chunk (a static file, cached a year by
 * the phone, no Worker call), with the site's /api/admin/base.json route as the fallback if the chunk
 * cannot be loaded. Both come from the same build, so they are always the same data.
 */
async function fetchBase(): Promise<unknown> {
  try {
    const m = await import('../../lib/data/catalogue.gen.json');
    return (m as { default?: unknown }).default ?? m;
  } catch { /* fall through */ }
  const r = await fetch('/api/admin/base.json');
  if (!r.ok) throw new Error(`catalogue: HTTP ${r.status}`);
  return await r.json();
}

export function makeStore(parts: {
  mode: 'demo' | 'supabase';
  auth: AdminStore['auth'];
  photos: AdminStore['photos'];
  persist: Persist;
}): AdminStore {
  const { persist } = parts;
  let state: State | null = null;
  let basePromise: Promise<State['base']> | null = null;
  let loadedAt = 0;

  const getBase = () => (basePromise ??= fetchBase().then(decode));

  async function ensure(): Promise<State> {
    if (!state) await store.load();
    return state!;
  }

  const nowIso = () => new Date().toISOString();

  async function applyRows(s: State, puts: ProductRow[], drops: string[]) {
    if (puts.length) await persist.putProducts(puts);
    for (const id of drops) await persist.deleteProduct(id);
    for (const r of puts) {
      const i = s.rows.products.findIndex((p) => p.id === r.id);
      if (i >= 0) s.rows.products[i] = r; else s.rows.products.push(r);
    }
    s.rows.products = s.rows.products.filter((p) => !drops.includes(p.id));
    touch(s);
  }

  async function writeStock(s: State, row: StockRow) {
    await persist.putStock(row);
    const empty = row.shelf === null && row.qty === null && row.lowAt === null && row.costPrice === null && row.sellPrice === null;
    s.rows.stock = s.rows.stock.filter((r) => r.productId !== row.productId);
    if (!empty) s.rows.stock.push(row);
    touch(s);
  }

  const store: AdminStore = {
    mode: parts.mode,
    auth: parts.auth,

    async load() {
      const base = await getBase();
      const rows = !state || Date.now() - loadedAt > REFRESH_MS ? await persist.loadRows(base) : state.rows;
      if (!state) state = { base, rows };
      else { state.rows = rows; touch(state); }
      loadedAt = Date.now();
      return catalogueOf(state);
    },

    products: {
      async get(id) {
        return productForEdit(await ensure(), id);
      },

      async save(id, doc: ProductDoc, status: ShopStatus) {
        const s = await ensure();
        const plan = planSave(s, id, doc, status, nowIso());
        const name = doc.name.trim();
        if (plan.row) {
          await persist.putProducts([plan.row]);
          const i = s.rows.products.findIndex((p) => p.id === plan.id);
          if (i >= 0) s.rows.products[i] = plan.row; else s.rows.products.push(plan.row);
        } else if (s.rows.products.some((p) => p.id === plan.id)) {
          await persist.deleteProduct(plan.id);
          s.rows.products = s.rows.products.filter((p) => p.id !== plan.id);
        }
        touch(s);
        await persist.addHistory([{ entity: 'product', entityId: plan.id, action: id === null ? 'Added' : 'Edited', label: name }]);
        return { id: plan.id, slug: plan.slug };
      },

      async setStatus(ids, status) {
        const s = await ensure();
        const now = nowIso();
        const puts: ProductRow[] = [];
        const drops: string[] = [];
        const hist: NewHistory[] = [];
        const names = new Map(catalogueOf(s).products.map((p) => [p.id, p.name]));
        for (const id of ids) {
          const r = planStatus(s, id, status, now);
          if (r === 'same') continue;
          if (r === null) drops.push(id); else puts.push(r);
          hist.push({ entity: 'product', entityId: id, action: status === 'published' ? 'Published' : status === 'hidden' ? 'Hidden' : 'Discontinued', label: names.get(id) ?? id });
        }
        if (puts.length) await persist.putProducts(puts);
        for (const id of drops) await persist.deleteProduct(id);
        for (const r of puts) {
          const i = s.rows.products.findIndex((p) => p.id === r.id);
          if (i >= 0) s.rows.products[i] = r; else s.rows.products.push(r);
        }
        s.rows.products = s.rows.products.filter((p) => !drops.includes(p.id));
        touch(s);
        if (hist.length) await persist.addHistory(hist);
      },

      async setStock(ids, stock) {
        const s = await ensure();
        const now = nowIso();
        const puts: ProductRow[] = [];
        const drops: string[] = [];
        const hist: NewHistory[] = [];
        const names = new Map(catalogueOf(s).products.map((p) => [p.id, p]));
        for (const id of ids) {
          const cur = names.get(id);
          if (!cur || cur.stock === stock) continue;
          const plan = planDocPatch(s, id, { stock }, now);
          if (plan.row) puts.push(plan.row); else drops.push(id);
          hist.push({ entity: 'product', entityId: id, action: 'Stock changed', label: cur.name });
        }
        await applyRows(s, puts, drops);
        if (hist.length) await persist.addHistory(hist);
      },

      async moveCategory(ids, categoryId) {
        const s = await ensure();
        const now = nowIso();
        if (!catalogueOf(s).categories.some((c) => c.id === categoryId)) throw new AppError('notfound', 'That category no longer exists.', 'P0002');
        const puts: ProductRow[] = [];
        const drops: string[] = [];
        const hist: NewHistory[] = [];
        const names = new Map(catalogueOf(s).products.map((p) => [p.id, p]));
        for (const id of ids) {
          const cur = names.get(id);
          if (!cur || cur.categoryId === categoryId) continue;
          const plan = planDocPatch(s, id, { categoryId }, now);
          if (plan.row) puts.push(plan.row); else drops.push(id);
          hist.push({ entity: 'product', entityId: id, action: 'Moved', label: cur.name });
        }
        await applyRows(s, puts, drops);
        if (hist.length) await persist.addHistory(hist);
      },

      async revert(id) {
        const s = await ensure();
        const row = s.rows.products.find((p) => p.id === id);
        if (!row || row.isNew) throw new AppError('invalid', 'Only catalogue products can go back to the catalogue version.', '23514');
        const name = catalogueOf(s).products.find((p) => p.id === id)?.name ?? id;
        await persist.deleteProduct(id);
        s.rows.products = s.rows.products.filter((p) => p.id !== id);
        touch(s);
        await persist.addHistory([{ entity: 'product', entityId: id, action: 'Undid changes', label: name }]);
      },

      async trash(id) {
        const s = await ensure();
        const row = s.rows.products.find((p) => p.id === id);
        if (!row || !row.isNew) throw new AppError('invalid', 'Only products the shop added can be deleted. Hide or discontinue this one instead.', '23514');
        const next = { ...row, deletedAt: nowIso(), updatedAt: nowIso() };
        await persist.putProducts([next]);
        s.rows.products = s.rows.products.map((p) => (p.id === id ? next : p));
        if (s.rows.featured.includes(id)) {
          s.rows.featured = s.rows.featured.filter((x) => x !== id);
          await persist.setFeatured(s.rows.featured);
        }
        touch(s);
        await persist.addHistory([{ entity: 'product', entityId: id, action: 'Deleted', label: (row.doc.name as string) || id }]);
      },

      async restore(id) {
        const s = await ensure();
        const row = s.rows.products.find((p) => p.id === id);
        if (!row || !row.deletedAt) throw new AppError('notfound', 'That product is not in Recently deleted.', 'P0002');
        const next = { ...row, deletedAt: null, updatedAt: nowIso() };
        await persist.putProducts([next]);
        s.rows.products = s.rows.products.map((p) => (p.id === id ? next : p));
        touch(s);
        await persist.addHistory([{ entity: 'product', entityId: id, action: 'Restored', label: (row.doc.name as string) || id }]);
      },

      async listDeleted() {
        return binOf(await ensure(), Date.now());
      },
    },

    inventory: {
      async set(id, v) {
        const s = await ensure();
        await writeStock(s, { productId: id, ...cleanInv(v) });
      },
      async adjust(id, delta) {
        const s = await ensure();
        const cur = invOf(s, id);
        const qty = Math.max(0, (cur.qty ?? 0) + Math.trunc(delta));
        await writeStock(s, { productId: id, ...cur, qty });
        return qty;
      },
    },

    categories: {
      async create(v) {
        const s = await ensure();
        const row = planCategoryCreate(s, v.name, v.parentId);
        await persist.putCategories([row]);
        s.rows.categories.push(row);
        touch(s);
        await persist.addHistory([{ entity: 'category', entityId: row.id, action: 'Added', label: row.name }]);
        return catalogueOf(s).categories.find((c) => c.id === row.id)!;
      },

      async update(id, v) {
        const s = await ensure();
        const before = catalogueOf(s).categories.find((c) => c.id === id);
        const row = planCategoryUpdate(s, id, v);
        await persist.putCategories([row]);
        const i = s.rows.categories.findIndex((c) => c.id === id);
        if (i >= 0) s.rows.categories[i] = row; else s.rows.categories.push(row);
        touch(s);
        const action = v.hidden !== undefined && v.hidden !== before?.hidden ? (v.hidden ? 'Hidden' : 'Shown') : v.name !== undefined && v.name.trim() !== before?.name ? 'Renamed' : 'Moved';
        await persist.addHistory([{ entity: 'category', entityId: id, action, label: row.name }]);
      },

      async reorder(ids) {
        const s = await ensure();
        const rows = planReorder(s, ids);
        await persist.putCategories(rows);
        for (const r of rows) {
          const i = s.rows.categories.findIndex((c) => c.id === r.id);
          if (i >= 0) s.rows.categories[i] = r; else s.rows.categories.push(r);
        }
        touch(s);
        const first = catalogueOf(s).categories.find((c) => c.id === ids[0]);
        await persist.addHistory([{ entity: 'category', entityId: ids[0] ?? '', action: 'Reordered', label: first?.parentId ? 'Subcategories' : 'Categories' }]);
      },

      async remove(id) {
        const s = await ensure();
        planCategoryRemove(s, id);
        const name = catalogueOf(s).categories.find((c) => c.id === id)?.name ?? id;
        await persist.deleteCategory(id);
        s.rows.categories = s.rows.categories.filter((c) => c.id !== id);
        touch(s);
        await persist.addHistory([{ entity: 'category', entityId: id, action: 'Deleted', label: name }]);
      },
    },

    brands: {
      async add(name) {
        const s = await ensure();
        const nm = name.trim();
        if (!nm) throw new AppError('invalid', 'Type the brand name.', '23514');
        if (nm.length > 60) throw new AppError('invalid', 'Brand name must be 1 to 60 characters.', '23514');
        const all = [...s.base.brands, ...s.rows.brands];
        if (all.some((b) => b.toLowerCase() === nm.toLowerCase())) return;
        await persist.addBrand(nm);
        s.rows.brands.push(nm);
        touch(s);
        await persist.addHistory([{ entity: 'brand', entityId: nm, action: 'Added', label: nm }]);
      },
    },

    featured: {
      async set(ids) {
        const s = await ensure();
        const clean = [...new Set(ids)];
        await persist.setFeatured(clean);
        s.rows.featured = clean;
        touch(s);
        await persist.addHistory([{ entity: 'featured', entityId: 'featured', action: 'Reordered', label: 'Bestsellers row' }]);
      },
    },

    settings: {
      getTheme: () => persist.getTheme(),
      async setTheme(theme) {
        if (theme !== 'dark' && theme !== 'light') throw new AppError('invalid', 'Pick Dark or Light.', '23514');
        await persist.setTheme(theme);
        await persist.addHistory([{ entity: 'settings', entityId: 'site_theme', action: 'Website look', label: theme === 'light' ? 'Light look' : 'Dark look' }]);
      },
      getReviewCounts: () => persist.getReviewCounts(),
      async setReviewCounts(patch) {
        const given = ([['Google', patch.google], ['Justdial', patch.justdial]] as const).filter(([, v]) => v !== undefined);
        if (!given.length) return;
        for (const [name, v] of given) {
          if (!isReviewCount(v)) throw new AppError('invalid', `${name}: type a whole number from 1 to ${MAX_REVIEW_COUNT}.`, '23514');
        }
        await persist.setReviewCounts(patch);
        await persist.addHistory([{ entity: 'settings', entityId: 'review_counts', action: 'Review counts', label: given.map(([name, v]) => `${name} ${v}`).join(', ') }]);
      },
    },

    history: {
      list: (page) => persist.listHistory(page, HISTORY_PAGE),
    },

    photos: {
      upload: (productId, full, thumb, ext) => parts.photos.upload(productId, full, thumb, ext),
      async remove(photo) {
        const s = await ensure();
        const owner = /\/shop\/([^/]+)\//.exec(photo.full)?.[1];
        const used = s.rows.products.some((p) => p.id !== owner && !p.deletedAt && (p.doc.photos ?? []).some((x) => x.full === photo.full || x.thumb === photo.thumb));
        if (used) return;
        await parts.photos.remove(photo);
      },
    },
  };
  return store;
}
