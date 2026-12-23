/**
 * Real store: supabase-js v2 with the anon key; RLS lets only admin_users write.
 * Tables (see the report for the exact columns this code expects):
 *   shop_products(id, is_new, status, doc jsonb, slug, deleted_at, updated_at)
 *   shop_categories(id, parent_id, name, slug, sort_order, hidden, is_new)
 *   shop_brands(name)    shop_featured(position, product_id)
 *   shop_history(id, at, by_name, entity, entity_id, action, label)    admin_users(user_id)
 *   shop_stock(product_id, shelf, qty, low_at, cost_price, sell_price, updated_at, updated_by)   (private; migration 20261203000100)
 *   shop_settings(id = 1, site_theme 'dark' | 'light')   (column from migration 20261208000100)
 *   shop_settings(google_review_count, justdial_rating_count and their _date columns)   (migration 20261223000100)
 */
import type { CategoryChange } from '../../lib/data/overlay-types';
import { NO_SAVED_COUNTS } from '../../lib/review-counts';
import { asSiteTheme } from '../../lib/theme';
import { AppError, MSG, run, toAppError } from '../data/errors';
import { put, remove, bucketPath, sitePath } from '../photos/storage';
import { getClient, type Client } from './client';
import type { ProductRow, Rows, StockRow } from './core';
import { makeStore, type Persist } from './make';
import type { AdminStore, HistoryRow } from './types';

const PAGE = 1000;

/** shop_settings.site_theme does not exist yet (migration 20261208000100 not applied): 42703 from Postgres, PGRST204 from PostgREST's schema cache. */
const missingColumn = (e: { code?: string; message?: string }) => e.code === '42703' || e.code === 'PGRST204' || /site_theme/.test(e.message ?? '');
/** The same for the review count columns (migration 20261223000100 not applied). */
const missingCounts = (e: { code?: string }) => e.code === '42703' || e.code === 'PGRST204';

async function all<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await run(() => q(from, from + PAGE - 1));
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

/** A write by a non-admin changes 0 rows and raises nothing: ask for the rows back and check. */
function mustChange(rows: unknown[] | null, expected = 1) {
  if (!rows || rows.length < expected) throw new AppError('denied', `Not saved. ${MSG.denied}`, '42501');
}

/* ----------------------------------------------------------------------------------------------------
 * Loading rows without re-reading everything (free-tier review, 7 Dec 2026).
 *
 * The admin reloads after every save (store.load(), at most every 20 s). Reading all of shop_products
 * and all of shop_stock each time costs ~1 MB once the ~9.6k private price rows are in, which at a busy
 * day's saves would use most of Supabase's 5 GB/month egress. So after the first full read:
 *  - shop_products/categories/brands/featured are read again only when get_site_version() moved (every
 *    save to those tables bumps it), and then shop_products only for rows changed since the last read;
 *  - shop_stock (private, no version) only for rows changed since the last read;
 *  - a head-only row count per table catches rows deleted (or added with an old timestamp) by the other
 *    admin, and then that table is read in full; everything is read in full every 10 minutes anyway.
 * shop_stock times are always the server's (stamp trigger), so only strictly newer rows are read. New
 * shop_products rows carry the browser's time, so that window starts 5 minutes early; rows merge by id.
 * -------------------------------------------------------------------------------------------------- */
const FULL_EVERY_MS = 10 * 60_000;
const SKEW_MS = 5 * 60_000;
const PRODUCT_COLS = 'id,is_new,status,doc,slug,deleted_at,updated_at';
const STOCK_COLS = 'product_id,shelf,qty,low_at,cost_price,sell_price,updated_at';

const toProduct = (r: Record<string, any>): ProductRow => ({ id: r.id, isNew: !!r.is_new, status: r.status, doc: r.doc ?? {}, slug: r.slug ?? null, updatedAt: r.updated_at, deletedAt: r.deleted_at ?? null });
const toStock = (r: Record<string, any>): StockRow => ({ productId: r.product_id, shelf: r.shelf ?? null, qty: r.qty ?? null, lowAt: r.low_at ?? null, costPrice: r.cost_price == null ? null : Number(r.cost_price), sellPrice: r.sell_price == null ? null : Number(r.sell_price) });

/** Latest timestamp among rows, minus the skew window, as an ISO string ('' = none). */
function sinceOf(times: (string | null | undefined)[]): string {
  let max = 0;
  for (const t of times) { const n = t ? Date.parse(t) : NaN; if (n > max) max = n; }
  return max ? new Date(max - SKEW_MS).toISOString() : '';
}

/** The newest server timestamp string among rows ('' = none). */
function latestOf(times: string[]): string {
  let best = '', bestN = 0;
  for (const t of times) {
    const n = t ? Date.parse(t) : NaN;
    if (n > bestN || (n === bestN && t > best)) { bestN = n; best = t; }
  }
  return best;
}

function mergeBy<T>(rows: T[], changed: T[], key: (r: T) => string): T[] {
  if (!changed.length) return rows;
  const m = new Map(rows.map((r) => [key(r), r]));
  for (const r of changed) m.set(key(r), r);
  return [...m.values()];
}

interface Cache {
  at: number;
  version: string | null;
  products: ProductRow[];
  stock: StockRow[];
  stockTimes: Map<string, string>;
  categories: CategoryChange[];
  brands: string[];
  featured: string[];
}

interface Loader {
  load(): Promise<Rows>;
  /** This admin deleted a row: drop it from the held copy, so the row count still matches. */
  forget(table: 'shop_products' | 'shop_stock', id: string): void;
}

function incrementalLoader(sb: Client): Loader {
  let cache: Cache | null = null;

  const version = async (): Promise<string | null> => {
    try { const r = await sb.rpc('get_site_version'); return r.error ? null : String(r.data); } catch { return null; }
  };
  const count = async (table: 'shop_products' | 'shop_stock'): Promise<number | null> => {
    try { const r = await sb.from(table).select(table === 'shop_stock' ? 'product_id' : 'id', { count: 'exact', head: true }); return r.error ? null : r.count ?? null; } catch { return null; }
  };
  const allProducts = () => all<Record<string, any>>((a, b) => sb.from('shop_products').select(PRODUCT_COLS).order('id').range(a, b));
  // shop_stock may not exist yet on an older database: no stock then
  const allStock = () => all<Record<string, any>>((a, b) => sb.from('shop_stock').select(STOCK_COLS).order('product_id').range(a, b)).catch(() => [] as Record<string, any>[]);
  const small = () => Promise.all([
    run(() => sb.from('shop_categories').select('id,parent_id,name,slug,sort_order,hidden,is_new').order('id')),
    run(() => sb.from('shop_brands').select('name').order('name')),
    run(() => sb.from('shop_featured').select('position,product_id').order('position')),
  ]).then(([categories, brands, featured]) => ({
    categories: (categories as Record<string, any>[]).map((r): CategoryChange => ({ id: r.id, parentId: r.parent_id ?? null, name: r.name, slug: r.slug, sortOrder: r.sort_order ?? null, hidden: !!r.hidden, isNew: !!r.is_new })),
    brands: (brands as { name: string }[]).map((r) => r.name),
    featured: (featured as { product_id: string }[]).map((r) => r.product_id),
  }));
  const stockOf = (raw: Record<string, any>[]) => ({ stock: raw.map(toStock), stockTimes: new Map(raw.map((r) => [String(r.product_id), String(r.updated_at ?? '')])) });

  async function full(): Promise<Cache> {
    const v = await version(); // read first: a save during the read shows as a version change next time
    const [products, rest, stockRaw] = await Promise.all([allProducts(), small(), allStock()]);
    return { at: Date.now(), version: v, products: products.map(toProduct), ...rest, ...stockOf(stockRaw) };
  }

  async function update(c: Cache): Promise<Cache> {
    const v = await version();
    const next: Cache = { ...c };
    const jobs: Promise<void>[] = [];
    if (v === null || v !== c.version) {
      next.version = v;
      jobs.push(small().then((r) => { Object.assign(next, r); }));
      jobs.push((async () => {
        const since = sinceOf(c.products.map((p) => p.updatedAt));
        const changed = since
          ? await all<Record<string, any>>((a, b) => sb.from('shop_products').select(PRODUCT_COLS).gte('updated_at', since).order('id').range(a, b))
          : await allProducts();
        let products = mergeBy(c.products, changed.map(toProduct), (p) => p.id);
        const n = await count('shop_products');
        if (n === null || n !== products.length) products = (await allProducts()).map(toProduct);
        next.products = products;
      })());
    }
    jobs.push((async () => {
      // stock times are always the server's (stamp trigger on insert and update): rows strictly newer than
      // the newest one held, compared as the server's own string (microseconds; Date would round to ms)
      const since = latestOf([...c.stockTimes.values()]);
      let raw: Record<string, any>[] = [];
      if (since) {
        raw = await all<Record<string, any>>((a, b) => sb.from('shop_stock').select(STOCK_COLS).gt('updated_at', since).order('product_id').range(a, b)).catch(() => []);
      }
      let stock = mergeBy(c.stock, raw.map(toStock), (r) => r.productId);
      const times = new Map(c.stockTimes);
      for (const r of raw) times.set(String(r.product_id), String(r.updated_at ?? ''));
      const n = await count('shop_stock');
      if (n !== null && n !== stock.length) {
        const s = stockOf(await allStock());
        stock = s.stock; next.stockTimes = s.stockTimes;
      } else next.stockTimes = times;
      next.stock = stock;
    })());
    await Promise.all(jobs);
    return next;
  }

  return {
    async load(): Promise<Rows> {
      cache = !cache || Date.now() - cache.at > FULL_EVERY_MS ? await full() : await update(cache);
      // copies: the store patches its own arrays after saves
      return { products: [...cache.products], categories: [...cache.categories], brands: [...cache.brands], featured: [...cache.featured], stock: [...cache.stock] };
    },
    forget(table, id) {
      if (!cache) return;
      if (table === 'shop_products') cache = { ...cache, products: cache.products.filter((p) => p.id !== id) };
      else {
        const stockTimes = new Map(cache.stockTimes);
        stockTimes.delete(id);
        cache = { ...cache, stock: cache.stock.filter((r) => r.productId !== id), stockTimes };
      }
    },
  };
}

function persistFor(sb: Client): Persist {
  const loader = incrementalLoader(sb);
  const who = async () => (await sb.auth.getSession()).data.session?.user.email ?? null;
  return {
    loadRows: () => loader.load(),
    async putProducts(rows) {
      const payload = rows.map((r) => ({ id: r.id, is_new: r.isNew, status: r.status, doc: r.doc, slug: r.slug, deleted_at: r.deletedAt, updated_at: r.updatedAt }));
      for (let i = 0; i < payload.length; i += 200) {
        const part = payload.slice(i, i + 200);
        const got = await run(() => sb.from('shop_products').upsert(part, { onConflict: 'id' }).select('id'));
        mustChange(got, part.length);
      }
    },
    async deleteProduct(id) {
      await run(() => sb.from('shop_products').delete().eq('id', id).select('id'));
      loader.forget('shop_products', id);
    },
    async putCategories(rows) {
      const payload = rows.map((r) => ({ id: r.id, parent_id: r.parentId, name: r.name, slug: r.slug, sort_order: r.sortOrder, hidden: r.hidden, is_new: r.isNew }));
      const got = await run(() => sb.from('shop_categories').upsert(payload, { onConflict: 'id' }).select('id'));
      mustChange(got, payload.length);
    },
    async deleteCategory(id) {
      const got = await run(() => sb.from('shop_categories').delete().eq('id', id).select('id'));
      mustChange(got);
    },
    async addBrand(name) {
      const got = await run(() => sb.from('shop_brands').upsert({ name }, { onConflict: 'name' }).select('name'));
      mustChange(got);
    },
    async setFeatured(ids) {
      // One transaction in the database: the list is never left half written.
      await run(() => sb.rpc('set_shop_featured', { ids }));
    },
    async putStock(row) {
      if (row.shelf === null && row.qty === null && row.lowAt === null && row.costPrice === null && row.sellPrice === null) {
        await run(() => sb.from('shop_stock').delete().eq('product_id', row.productId).select('product_id'));
        loader.forget('shop_stock', row.productId);
        return;
      }
      const got = await run(() => sb.from('shop_stock').upsert({ product_id: row.productId, shelf: row.shelf, qty: row.qty, low_at: row.lowAt, cost_price: row.costPrice, sell_price: row.sellPrice }, { onConflict: 'product_id' }).select('product_id'));
      mustChange(got);
    },
    async addHistory(rows) {
      const by_name = await who();
      // History is a convenience: a failure here must never undo or block the change itself.
      try { await sb.from('shop_history').insert(rows.map((r) => ({ by_name, entity: r.entity, entity_id: r.entityId, action: r.action, label: r.label }))); } catch { /* ignore */ }
    },
    async getTheme() {
      // Readable by everyone. Before migration 20261208000100 the column is missing: the default look, light.
      const { data, error } = await sb.from('shop_settings').select('site_theme').eq('id', 1).maybeSingle();
      if (error) {
        if (missingColumn(error)) return 'light';
        throw toAppError(error);
      }
      return asSiteTheme((data as { site_theme?: unknown } | null)?.site_theme);
    },
    async setTheme(theme) {
      const { data, error } = await sb.from('shop_settings').update({ site_theme: theme }).eq('id', 1).select('site_theme');
      if (error) {
        if (missingColumn(error)) {
          throw new AppError('other', 'The website look cannot be saved yet: the database needs a small update first. Ask the person who set up the site.', '42703');
        }
        throw toAppError(error);
      }
      mustChange(data);
    },
    async getReviewCounts() {
      const { data, error } = await sb.from('shop_settings').select('google_review_count,google_review_count_date,justdial_rating_count,justdial_rating_count_date').eq('id', 1).maybeSingle();
      if (error) {
        if (missingCounts(error)) return null;
        throw toAppError(error);
      }
      return data ?? { ...NO_SAVED_COUNTS };
    },
    async setReviewCounts(patch) {
      // the database stamps each count's date (trigger in migration 20261223000100)
      const change = {
        ...(patch.google !== undefined && { google_review_count: patch.google }),
        ...(patch.justdial !== undefined && { justdial_rating_count: patch.justdial }),
      };
      const { data, error } = await sb.from('shop_settings').update(change).eq('id', 1).select('google_review_count,justdial_rating_count');
      if (error) {
        if (missingCounts(error)) {
          throw new AppError('other', 'Review counts cannot be saved yet: the database needs a small update first. Ask the person who set up the site.', '42703');
        }
        throw toAppError(error);
      }
      mustChange(data);
    },
    async listHistory(page, size) {
      const from = page * size;
      const rows = await run(() => sb.from('shop_history').select('id,at,by_name,entity,entity_id,action,label').order('at', { ascending: false }).order('id', { ascending: false }).range(from, from + size));
      const list = (rows as Record<string, any>[]).map((r): HistoryRow => ({ id: r.id, at: r.at, by: r.by_name ?? null, entity: r.entity, entityId: r.entity_id, action: r.action, label: r.label }));
      return { rows: list.slice(0, size), hasMore: list.length > size };
    },
  };
}

export async function createSupabaseStore(): Promise<AdminStore> {
  const sb = await getClient();
  return makeStore({
    mode: 'supabase',
    persist: persistFor(sb),
    auth: {
      async session() {
        try {
          const { data, error } = await sb.auth.getSession();
          if (error) throw error;
          return data.session ? { email: data.session.user.email || '' } : null;
        } catch (e) {
          const err = toAppError(e);
          if (err.kind === 'network') throw err;
          return null;
        }
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw toAppError(error);
      },
      async signOut() {
        await sb.auth.signOut().catch(() => {});
      },
      async isAdmin() {
        const res = await sb.from('admin_users').select('user_id', { count: 'exact', head: true });
        if (res.error) throw toAppError(res.error);
        return (res.count ?? 0) > 0;
      },
      async sendReset(email) {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/admin/reset-password' });
        if (error) throw toAppError(error);
      },
      async setPassword(password) {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw toAppError(error);
      },
      async waitForRecoverySession() {
        if (/error_code=|error=/.test(location.hash)) return false;
        for (let i = 0; i < 25; i++) {
          const { data } = await sb.auth.getSession();
          if (data.session) return true;
          await new Promise((r) => setTimeout(r, 200));
        }
        return false;
      },
      onSignedOut(cb) {
        const { data } = sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') cb(); });
        return () => data.subscription.unsubscribe();
      },
    },
    photos: {
      async upload(productId, full, thumb, ext) {
        const id = crypto.randomUUID();
        const ct = ext === 'webp' ? 'image/webp' : 'image/jpeg';
        const fullPath = `shop/${productId}/${id}-1200.${ext}`;
        const thumbPath = `shop/${productId}/${id}-400.${ext}`;
        await put(fullPath, full, ct);
        try { await put(thumbPath, thumb, ct); } catch (e) { await remove([fullPath]); throw e; }
        return { full: sitePath(fullPath), thumb: sitePath(thumbPath) };
      },
      async remove(photo) {
        await remove([bucketPath(photo.full), bucketPath(photo.thumb)]);
      },
    },
  });
}

