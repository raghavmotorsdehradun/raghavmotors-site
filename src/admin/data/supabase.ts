/** Real implementation: supabase-js v2, anon key, RLS decides. Session in localStorage. */
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../lib/database.types';
import { SUPABASE_ANON_KEY, SUPABASE_URL, imageUrl } from '../../lib/config';
import { AppError, MSG, run, toAppError } from './errors';
import { PAGE_SIZE } from './types';
import type { AdminData, ListRow, ProductFull, ProductInput, Settings, TapStat } from './types';
import type { FitmentInput } from '../../lib/database.types';
import { makeEnquiries } from './enquiries-supabase';

const LIST_COLS =
  'id, code, name, slug, part_number, stock, is_visible, is_featured, deleted_at, category_id, category_name, parent_category_id, parent_category_name, brand_id, brand_name, photo_count, cover_thumb, not_live_reason, updated_at, last_edited_by';
const SETTINGS_COLS =
  'shop_name, phone, phone_alt, whatsapp, address, map_url, hours_text, supply_note, instagram_url, facebook_url, google_profile_url, banner_title, banner_text, banner_image_path, banner_link, stock_label_in, stock_label_order, whatsapp_template';

const escLike = (s: string) => s.replace(/[\\%_]/g, (m) => '\\' + m);

export function createSupabaseData(): AdminData {
  const sb = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'rm-admin-auth' },
  });

  /** An update by a non-admin changes 0 rows and raises nothing: ask for the rows back. */
  const mustChange = (rows: unknown[] | null, msg: string = MSG.denied) => {
    if (!rows || rows.length === 0) throw new AppError('denied', msg === MSG.denied ? `Not saved. ${MSG.denied}` : msg, '42501');
  };

  async function count(table: 'products' | 'product_fitments', col: string, id: string): Promise<number> {
    const res = await sb.from(table).select('id', { count: 'exact', head: true }).eq(col, id);
    if (res.error) throw toAppError(res.error);
    return res.count ?? 0;
  }

  async function reorder(table: 'categories' | 'car_makes' | 'car_models', ids: string[]) {
    const results = await Promise.all(ids.map((id, i) => sb.from(table).update({ sort_order: i }).eq('id', id).select('id')));
    for (const r of results) if (r.error) throw toAppError(r.error);
    results.forEach((r) => mustChange(r.data));
  }

  const data: AdminData = {
    mode: 'supabase',

    auth: {
      async session() {
        try {
          const { data: d, error } = await sb.auth.getSession();
          if (error) throw error;
          return d.session ? { email: d.session.user.email || '' } : null;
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
          const { data: d } = await sb.auth.getSession();
          if (d.session) return true;
          await new Promise((r) => setTimeout(r, 200));
        }
        return false;
      },
      onSignedOut(cb) {
        const { data: d } = sb.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') cb();
        });
        return () => d.subscription.unsubscribe();
      },
    },

    products: {
      async list(q) {
        let qb = sb.from('admin_product_list').select(LIST_COLS, { count: 'exact' });
        qb = q.deleted ? qb.not('deleted_at', 'is', null) : qb.is('deleted_at', null);
        for (const w of q.search.toLowerCase().split(/\s+/).filter(Boolean)) qb = qb.ilike('search_text', `%${escLike(w)}%`);
        if (q.categoryIds) qb = qb.in('category_id', q.categoryIds);
        if (q.visibility === 'shown') qb = qb.eq('is_visible', true);
        if (q.visibility === 'hidden') qb = qb.eq('is_visible', false);
        qb = q.deleted ? qb.order('deleted_at', { ascending: false }) : qb.order('updated_at', { ascending: false });
        const from = q.page * PAGE_SIZE;
        const res = await qb.range(from, from + PAGE_SIZE - 1);
        if (res.error) throw toAppError(res.error);
        const rows = (res.data ?? []) as unknown as ListRow[];
        const total = res.count ?? rows.length;
        return { rows, total, hasMore: from + rows.length < total };
      },
      async row(id) {
        const res = await sb.from('admin_product_list').select(LIST_COLS).eq('id', id).maybeSingle();
        if (res.error) throw toAppError(res.error);
        return (res.data as unknown as ListRow) ?? null;
      },
      async get(id): Promise<ProductFull> {
        const [p, row] = await Promise.all([
          run(() =>
            sb
              .from('products')
              .select('*, product_fitments(make_id, model_id, year_from, year_to, note, created_at), product_images(id, path_thumb, path_full, sort_order)')
              .eq('id', id)
              .single(),
          ),
          data.products.row(id),
        ]);
        const fits = [...p.product_fitments].sort((a, b) => a.created_at.localeCompare(b.created_at));
        return {
          id: p.id,
          code: p.code,
          slug: p.slug,
          deleted_at: p.deleted_at,
          input: {
            name: p.name,
            category_id: p.category_id,
            brand_id: p.brand_id,
            part_number: p.part_number,
            alt_part_numbers: p.alt_part_numbers ?? [],
            description: p.description,
            stock: p.stock,
            is_universal: p.is_universal,
            is_featured: p.is_featured,
            featured_order: p.featured_order ?? 0,
            is_visible: p.is_visible,
          },
          fitments: fits.map((f) => ({ make_id: f.make_id, model_id: f.model_id, year_from: f.year_from, year_to: f.year_to, note: f.note })),
          images: [...p.product_images].sort((a, b) => a.sort_order - b.sort_order),
          notLive: row?.not_live_reason ?? null,
          lastEditedBy: row?.last_edited_by ?? null,
        };
      },
      async create(input) {
        return run(() => sb.from('products').insert(input).select('id, code, slug').single());
      },
      async update(id, input: ProductInput) {
        const rows = await run(() => sb.from('products').update(input).eq('id', id).select('id'));
        mustChange(rows);
      },
      async setFitments(id, fits: FitmentInput[]) {
        await run(() => sb.rpc('set_product_fitments', { p_product: id, p_fitments: fits as unknown as never }));
      },
      async setVisible(id, visible) {
        const rows = await run(() => sb.from('products').update({ is_visible: visible }).eq('id', id).select('id'));
        mustChange(rows);
      },
      async duplicate(id) {
        return run(() => sb.rpc('duplicate_product', { p_id: id }));
      },
      async trash(id) {
        await run(() => sb.rpc('trash_product', { p_id: id }));
      },
      async restore(id) {
        await run(() => sb.rpc('restore_product', { p_id: id }));
      },
    },

    categories: {
      list: () => run(() => sb.from('categories').select('*').order('sort_order').order('name')),
      async create(v) {
        const siblings = await run(() => sb.from('categories').select('sort_order').order('sort_order', { ascending: false }).limit(1));
        const next = (siblings[0]?.sort_order ?? 0) + 1;
        return run(() => sb.from('categories').insert({ name: v.name, parent_id: v.parent_id, description: v.description ?? null, sort_order: next }).select('*').single());
      },
      async update(id, v) {
        mustChange(await run(() => sb.from('categories').update(v).eq('id', id).select('id')));
      },
      async remove(id) {
        mustChange(await run(() => sb.from('categories').delete().eq('id', id).select('id')));
      },
      reorder: (ids) => reorder('categories', ids),
      productCount: (id) => count('products', 'category_id', id),
    },

    brands: {
      list: () => run(() => sb.from('brands').select('*').order('sort_order').order('name')),
      create: (v) => run(() => sb.from('brands').insert({ name: v.name, is_oem: v.is_oem ?? false }).select('*').single()),
      async update(id, v) {
        mustChange(await run(() => sb.from('brands').update(v).eq('id', id).select('id')));
      },
      async remove(id) {
        mustChange(await run(() => sb.from('brands').delete().eq('id', id).select('id')));
      },
      productCount: (id) => count('products', 'brand_id', id),
    },

    makes: {
      list: () => run(() => sb.from('car_makes').select('*').order('sort_order').order('name')),
      async create(v) {
        const last = await run(() => sb.from('car_makes').select('sort_order').order('sort_order', { ascending: false }).limit(1));
        return run(() => sb.from('car_makes').insert({ name: v.name, sort_order: (last[0]?.sort_order ?? 0) + 1 }).select('*').single());
      },
      async update(id, v) {
        mustChange(await run(() => sb.from('car_makes').update(v).eq('id', id).select('id')));
      },
      async remove(id) {
        mustChange(await run(() => sb.from('car_makes').delete().eq('id', id).select('id')));
      },
      reorder: (ids) => reorder('car_makes', ids),
      fitmentCount: (id) => count('product_fitments', 'make_id', id),
    },

    models: {
      list: () => run(() => sb.from('car_models').select('*').order('sort_order').order('name')),
      async create(v) {
        const last = await run(() => sb.from('car_models').select('sort_order').eq('make_id', v.make_id).order('sort_order', { ascending: false }).limit(1));
        return run(() =>
          sb
            .from('car_models')
            .insert({ make_id: v.make_id, name: v.name, year_from: v.year_from ?? null, year_to: v.year_to ?? null, sort_order: (last[0]?.sort_order ?? 0) + 1 })
            .select('*')
            .single(),
        );
      },
      async update(id, v) {
        mustChange(await run(() => sb.from('car_models').update(v).eq('id', id).select('id')));
      },
      async remove(id) {
        mustChange(await run(() => sb.from('car_models').delete().eq('id', id).select('id')));
      },
      reorder: (ids) => reorder('car_models', ids),
      fitmentCount: (id) => count('product_fitments', 'model_id', id),
    },

    settings: {
      async get() {
        const s = await run(() => sb.from('shop_settings').select(SETTINGS_COLS).eq('id', 1).single());
        return s as unknown as Settings;
      },
      async save(v) {
        mustChange(await run(() => sb.from('shop_settings').update(v).eq('id', 1).select('id')));
      },
    },

    stats: {
      async taps(days): Promise<TapStat[]> {
        const rows = await run(() => sb.rpc('enquiry_stats', { p_days: days }));
        return rows as TapStat[];
      },
      async storageBytes() {
        const n = await run(() => sb.rpc('storage_used_bytes'));
        return Number(n) || 0;
      },
    },

    enquiries: makeEnquiries(sb),

    photos: {
      async upload(productId, file, sortOrder) {
        const id = crypto.randomUUID();
        const base = `products/${productId}/${id}`;
        const path_full = `${base}-1200.${file.ext}`;
        const path_thumb = `${base}-400.${file.ext}`;
        const type = file.ext === 'webp' ? 'image/webp' : 'image/jpeg';
        const bucket = sb.storage.from('product-images');
        const opts = { cacheControl: '31536000', upsert: false, contentType: type };
        const cleanup = () => bucket.remove([path_full, path_thumb]).catch(() => {});
        try {
          const a = await bucket.upload(path_full, file.full, opts);
          if (a.error) throw a.error;
          const b = await bucket.upload(path_thumb, file.thumb, opts);
          if (b.error) throw b.error;
          const row = await sb
            .from('product_images')
            .insert({ id, product_id: productId, path_full, path_thumb, width: file.width, height: file.height, bytes: file.bytes, sort_order: sortOrder })
            .select('id');
          if (row.error) throw row.error;
        } catch (e) {
          await cleanup();
          throw toAppError(e);
        }
        return { id, path_thumb, path_full };
      },
      async remove(imageId) {
        const row = await run(() => sb.from('product_images').select('path_full, path_thumb').eq('id', imageId).maybeSingle());
        const del = await run(() => sb.from('product_images').delete().eq('id', imageId).select('id'));
        mustChange(del);
        if (row) await sb.storage.from('product-images').remove([row.path_full, row.path_thumb]).catch(() => {});
      },
      async reorder(productId, imageIds) {
        await run(() => sb.rpc('reorder_product_images', { p_product: productId, p_image_ids: imageIds }));
      },
      url: (path) => imageUrl(path, 'product-images'),
    },
  };
  return data;
}
