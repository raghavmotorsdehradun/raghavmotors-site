/**
 * Real store: supabase-js v2 with the anon key; RLS lets only admin_users write.
 * Tables (see the report for the exact columns this code expects):
 *   shop_products(id, is_new, status, doc jsonb, slug, deleted_at, updated_at)
 *   shop_categories(id, parent_id, name, slug, sort_order, hidden, is_new)
 *   shop_brands(name)    shop_featured(position, product_id)
 *   shop_history(id, at, by_name, entity, entity_id, action, label)    admin_users(user_id)
 *   shop_stock(product_id, shelf, qty, low_at, cost_price, sell_price, updated_at, updated_by)   (private; migration 20261203000100)
 */
import type { CategoryChange } from '../../lib/data/overlay-types';
import { AppError, MSG, run, toAppError } from '../data/errors';
import { put, remove, bucketPath, sitePath } from '../photos/storage';
import { getClient, type Client } from './client';
import type { ProductRow, Rows } from './core';
import { makeStore, type Persist } from './make';
import type { AdminStore, HistoryRow } from './types';

const PAGE = 1000;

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

function persistFor(sb: Client): Persist {
  const who = async () => (await sb.auth.getSession()).data.session?.user.email ?? null;
  return {
    async loadRows(): Promise<Rows> {
      const [products, categories, brands, featured, stock] = await Promise.all([
        all<Record<string, any>>((a, b) => sb.from('shop_products').select('id,is_new,status,doc,slug,deleted_at,updated_at').order('id').range(a, b)),
        run(() => sb.from('shop_categories').select('id,parent_id,name,slug,sort_order,hidden,is_new').order('id')),
        run(() => sb.from('shop_brands').select('name').order('name')),
        run(() => sb.from('shop_featured').select('position,product_id').order('position')),
        all<Record<string, any>>((a, b) => sb.from('shop_stock').select('product_id,shelf,qty,low_at,cost_price,sell_price').order('product_id').range(a, b)).catch(() => [] as Record<string, any>[]),
      ]);
      return {
        products: products.map((r): ProductRow => ({ id: r.id, isNew: !!r.is_new, status: r.status, doc: r.doc ?? {}, slug: r.slug ?? null, updatedAt: r.updated_at, deletedAt: r.deleted_at ?? null })),
        categories: (categories as Record<string, any>[]).map((r): CategoryChange => ({ id: r.id, parentId: r.parent_id ?? null, name: r.name, slug: r.slug, sortOrder: r.sort_order ?? null, hidden: !!r.hidden, isNew: !!r.is_new })),
        brands: (brands as { name: string }[]).map((r) => r.name),
        featured: (featured as { product_id: string }[]).map((r) => r.product_id),
        stock: stock.map((r) => ({ productId: r.product_id, shelf: r.shelf ?? null, qty: r.qty ?? null, lowAt: r.low_at ?? null, costPrice: r.cost_price == null ? null : Number(r.cost_price), sellPrice: r.sell_price == null ? null : Number(r.sell_price) })),
      };
    },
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

