/**
 * Demo store: everything in memory, seeded from the real base catalogue plus a few sample changes so
 * every state shows (hidden, discontinued, edited, shop-made, featured, recently deleted). Any email
 * and password logs in. Nothing is saved: reloading the page puts everything back.
 */
import type { BaseCatalogue } from '../../lib/data/overlay-merge';
import type { CategoryChange, ProductDoc } from '../../lib/data/overlay-types';
import { NO_SAVED_COUNTS, type ReviewCountFields } from '../../lib/review-counts';
import type { SiteTheme } from '../../lib/theme';
import { AppError } from '../data/errors';
import { rememberedTheme } from '../theme';
import type { ProductRow, Rows, StockRow } from './core';
import { makeStore, type NewHistory, type Persist } from './make';
import type { AdminStore, HistoryRow } from './types';

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const ago = (days: number, hours = 0) => new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function seed(base: BaseCatalogue): Rows {
  const sub = (base.categories.find((c) => c.parentId) ?? base.categories[0])!;
  const mk = (n: number, name: string, extra: Partial<ProductDoc> = {}): ProductDoc => ({
    name, brand: base.brands[0] ?? null, categoryId: sub.id, partNumber: `DEMO-${n}`, altPartNumbers: [], description: 'Demo product made in the admin. Nothing is saved.',
    stock: 'in_stock', specs: [['Pack', '1 piece']], options: null, universal: true, fits: [], fitNote: null, packLabel: null, photos: [], ...extra,
  });
  const P = base.products;
  const pick = (i: number) => P[Math.min(i, P.length - 1)]!.id;
  const products: ProductRow[] = [
    { id: pick(3), isNew: false, status: 'hidden', doc: {}, slug: null, updatedAt: ago(0, 3), deletedAt: null },
    { id: pick(7), isNew: false, status: 'discontinued', doc: {}, slug: null, updatedAt: ago(1), deletedAt: null },
    { id: pick(11), isNew: false, status: 'published', doc: { description: 'Edited by the shop in the demo.' }, slug: null, updatedAt: ago(2), deletedAt: null },
    { id: 'shop-0d3a11c2', isNew: true, status: 'published', doc: mk(1, 'Demo wiper blade set', { packLabel: 'Pair' }), slug: 'demo-wiper-blade-set', updatedAt: ago(0, 1), deletedAt: null },
    { id: 'shop-5be2f9a7', isNew: true, status: 'published', doc: mk(2, 'Demo cabin air filter'), slug: 'demo-cabin-air-filter', updatedAt: ago(3), deletedAt: ago(2) },
  ];
  return { products, categories: [], brands: [], featured: [], stock: seedStock(base) };
}

/** SAMPLE counts on a few catalogue products, some at or below their "running low" number. */
function seedStock(base: BaseCatalogue): StockRow[] {
  const P = base.products;
  const at = (i: number) => P[Math.min(i, P.length - 1)]!.id;
  return [
    { productId: at(1), shelf: 'Rack B3', qty: 1, lowAt: 2, costPrice: 450, sellPrice: 620 },
    { productId: at(5), shelf: 'Rack A1', qty: 0, lowAt: 3, costPrice: 1180.5, sellPrice: 1450 },
    { productId: at(9), shelf: 'Rack B3', qty: 2, lowAt: 2, costPrice: null, sellPrice: 299 },
    { productId: at(14), shelf: 'Drawer 4', qty: 12, lowAt: 4, costPrice: 85, sellPrice: 120 },
    { productId: at(21), shelf: 'Rack C2', qty: 6, lowAt: 5, costPrice: null, sellPrice: null },
    { productId: at(30), shelf: 'Rack C2', qty: 3, lowAt: 3, costPrice: 2200, sellPrice: 2750 },
    { productId: at(44), shelf: 'Back shelf', qty: 25, lowAt: null, costPrice: null, sellPrice: null },
    { productId: 'shop-0d3a11c2', shelf: 'Rack A1', qty: 8, lowAt: 2, costPrice: 320, sellPrice: 450 },
  ];
}

function demoHistory(): HistoryRow[] {
  return [
    { id: 3, at: ago(0, 1), by: 'you@demo', entity: 'product', entityId: 'shop-0d3a11c2', action: 'Added', label: 'Demo wiper blade set' },
    { id: 2, at: ago(0, 3), by: 'you@demo', entity: 'product', entityId: '', action: 'Hidden', label: 'Demo product' },
    { id: 1, at: ago(2), by: 'you@demo', entity: 'featured', entityId: 'featured', action: 'Reordered', label: 'Bestsellers row' },
  ];
}

export function createDemoStore(): AdminStore {
  let rows: Rows | null = null;
  // starts from the look this browser last showed, so a demo reload does not flash back to dark
  let theme: SiteTheme = rememberedTheme();
  let counts: ReviewCountFields = { ...NO_SAVED_COUNTS };
  let history = demoHistory();
  let nextId = 100;
  const objectUrls = new Set<string>();
  const KEY = 'rm-demo-in';
  const flag = (v?: boolean) => {
    try { if (v === undefined) return sessionStorage.getItem(KEY) === '1'; if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    return !!v;
  };
  let signedIn = flag();
  const listeners = new Set<() => void>();

  const R = () => rows!;
  const persist: Persist = {
    async loadRows(base) {
      if (!rows) rows = seed(base);
      await wait();
      return clone(rows);
    },
    async putProducts(list) {
      await wait();
      for (const r of list) { const i = R().products.findIndex((p) => p.id === r.id); if (i >= 0) R().products[i] = clone(r); else R().products.push(clone(r)); }
    },
    async deleteProduct(id) { await wait(); R().products = R().products.filter((p) => p.id !== id); },
    async putCategories(list) {
      await wait();
      for (const r of list as CategoryChange[]) { const i = R().categories.findIndex((c) => c.id === r.id); if (i >= 0) R().categories[i] = clone(r); else R().categories.push(clone(r)); }
    },
    async deleteCategory(id) { await wait(); R().categories = R().categories.filter((c) => c.id !== id); },
    async addBrand(name) { await wait(); R().brands.push(name); },
    async setFeatured(ids) { await wait(); R().featured = [...ids]; },
    async putStock(row) {
      await wait(60);
      R().stock = R().stock.filter((r) => r.productId !== row.productId);
      if (row.shelf !== null || row.qty !== null || row.lowAt !== null || row.costPrice !== null || row.sellPrice !== null) R().stock.push({ ...row });
    },
    async addHistory(list: NewHistory[]) {
      for (const h of list) history.unshift({ id: nextId++, at: new Date().toISOString(), by: 'you@demo', entity: h.entity, entityId: h.entityId, action: h.action, label: h.label });
    },
    async listHistory(page, size) {
      await wait();
      const from = page * size;
      return { rows: history.slice(from, from + size), hasMore: history.length > from + size };
    },
    async getTheme() { return theme; },
    async setTheme(t) { await wait(); theme = t; },
    async getReviewCounts() { await wait(); return { ...counts }; },
    async setReviewCounts(patch) {
      await wait();
      // like the database trigger: a count's date (India time) moves only when that count changes
      const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
      if (patch.google !== undefined && patch.google !== counts.google_review_count) counts = { ...counts, google_review_count: patch.google, google_review_count_date: day };
      if (patch.justdial !== undefined && patch.justdial !== counts.justdial_rating_count) counts = { ...counts, justdial_rating_count: patch.justdial, justdial_rating_count_date: day };
    },
  };

  return makeStore({
    mode: 'demo',
    persist,
    auth: {
      async session() { return signedIn ? { email: 'you@demo' } : null; },
      async signIn(email, password) {
        await wait(250);
        if (!email.trim() || !password) throw new AppError('login', 'Wrong email or password. Check them and try again.');
        signedIn = flag(true);
      },
      async signOut() { signedIn = flag(false); listeners.forEach((cb) => cb()); },
      async isAdmin() { return true; },
      async sendReset() { await wait(300); },
      async setPassword() { await wait(300); },
      async waitForRecoverySession() { return true; },
      onSignedOut(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    },
    photos: {
      async upload(productId, full, thumb) {
        await wait(300);
        const f = URL.createObjectURL(full), t = URL.createObjectURL(thumb);
        objectUrls.add(f); objectUrls.add(t);
        void productId;
        return { full: f, thumb: t };
      },
      async remove(photo) {
        for (const u of [photo.full, photo.thumb]) if (objectUrls.delete(u)) URL.revokeObjectURL(u);
      },
    },
  });
}
