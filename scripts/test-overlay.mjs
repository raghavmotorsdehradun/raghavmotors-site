// Tests for src/lib/data/overlay-merge.ts on the real bundled catalogue.
// Run: node --experimental-strip-types scripts/test-overlay.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { decodeBase, mergeProducts, mergeCategories, diffDoc, applyOverlayToRaw, buildRawProduct } from '../src/lib/data/overlay-merge.ts';

const raw = JSON.parse(readFileSync(new URL('../src/lib/data/catalogue.gen.json', import.meta.url), 'utf8'));
const EMPTY = { version: '0', products: [], categories: [], brands: [], featured: [] };
let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('ok   ', name); } catch (e) { console.error('FAIL ', name, '\n', e.message); process.exitCode = 1; } };

const base = decodeBase(raw);
const p0 = base.products[0];
const doc = (o = {}) => ({ name: 'New thing', brand: null, categoryId: 'c-engine-oil', partNumber: 'X-1', altPartNumbers: [], description: 'Nice', stock: 'in_stock', specs: [['capacity', '35 Ah'], ['Terminal type', 'Left']], options: null, universal: false, fits: [{ modelId: base.makes[0].models[0].id, yearFrom: 2010, yearTo: null, note: 'Petrol' }], fitNote: null, packLabel: '1 L', photos: [], ...o });
const change = (id, status, d = {}, extra = {}) => ({ id, isNew: false, status, doc: d, slug: null, updatedAt: '2026-12-02T00:00:00Z', ...extra });

t('decode: product count and a known product', () => {
  assert.equal(base.products.length, raw.products.length);
  // compare against the raw tuple, so the test survives catalogue rebuilds
  const r0 = raw.products[0];
  assert.equal(p0.id, r0[0]);
  assert.equal(p0.slug, r0[1]);
  assert.equal(p0.name, r0[2]);
  assert.equal(p0.brand, raw.brands[r0[3]]);
  assert.equal(p0.partNumber, r0[5]);
  assert.equal(p0.stock, 'on_order');
  assert.equal(p0.specs.length, Object.values(r0[15] ?? {}).filter((v) => v !== null && v !== '').length);
  // the first product may fit no car (universal or unknown), so check the id shape on one that does
  assert.match(base.products.find((p) => p.fits.length).fits[0].modelId, /^md-[a-z0-9-]+-[a-z0-9-]+$/);
  assert.equal(p0.fits.length, raw.products[0][12].length);
  assert.equal(p0.index, 0);
  assert.equal(p0.universal, false);
});
t('decode: category ids follow catalogue.ts (including the -all rule)', () => {
  const ids = new Set(base.categories.map((c) => c.id));
  assert.ok(ids.has('c-engine-oil-fluids') && ids.has('c-engine-oil'));
  for (const [, s, kids] of raw.cats) for (const [, ks] of kids) assert.ok(ids.has(ks === s ? `c-${ks}-all` : `c-${ks}`), ks);
  for (const p of base.products) assert.ok(ids.has(p.categoryId), p.id);
});
t('decode: every fit resolves to a model id and photos/family flag decode', () => {
  const models = new Set(base.makes.flatMap((m) => m.models.map((x) => x.id)));
  for (const p of base.products) for (const f of p.fits) assert.ok(models.has(f.modelId));
  const fam = raw.products.filter((r) => r[14] && r[14][2] === 1).length;
  assert.equal(base.products.filter((p) => p.familyPhoto).length, fam);
});

t('merge: no overlay changes nothing', () => {
  const m = mergeProducts(base, EMPTY);
  assert.equal(m.length, base.products.length);
  assert.ok(m.every((p) => p.status === 'published' && !p.changed));
});
t('merge: hide and discontinue set the status', () => {
  const m = mergeProducts(base, { ...EMPTY, products: [change(p0.id, 'hidden'), change(base.products[1].id, 'discontinued')] });
  assert.equal(m[0].status, 'hidden');
  assert.equal(m[1].status, 'discontinued');
  assert.equal(m[2].status, 'published');
  assert.equal(m[0].name, p0.name);
});
t('merge: edit name, specs, photos replace; empty photos keep the catalogue photo', () => {
  const photo = { full: '/img/product-images/shop/x/a-1200.webp', thumb: '/img/product-images/shop/x/a-400.webp' };
  const m = mergeProducts(base, { ...EMPTY, products: [change(p0.id, 'published', { name: 'Renamed', specs: [['capacity', '60 Ah']], photos: [photo] }), change(base.products[1].id, 'published', { photos: [] })] });
  assert.equal(m[0].name, 'Renamed');
  assert.deepEqual(m[0].specs, [['capacity', '60 Ah']]);
  assert.deepEqual(m[0].photos, [photo]);
  assert.equal(m[0].familyPhoto, false);
  assert.deepEqual(m[1].photos, base.products[1].photos);
  assert.equal(m[0].brand, p0.brand);
});
t('merge: a new product is appended with the next index', () => {
  const m = mergeProducts(base, { ...EMPTY, products: [{ id: 'shop-1a2b3c4d', isNew: true, status: 'published', doc: doc(), slug: 'new-thing', updatedAt: 'x' }] });
  assert.equal(m.length, base.products.length + 1);
  const last = m.at(-1);
  assert.equal(last.index, base.products.length);
  assert.equal(last.slug, 'new-thing');
  assert.equal(last.isNew, true);
});
t('categories: renamed keeps slug, new one added, hidden flagged, sorted', () => {
  const ov = { ...EMPTY, categories: [
    { id: 'c-engine-oil', parentId: 'c-engine-oil-fluids', name: 'Motor Oils', slug: 'engine-oil', sortOrder: null, hidden: false, isNew: false },
    { id: 'c-tyres', parentId: null, name: 'Tyres', slug: 'tyres', sortOrder: null, hidden: false, isNew: true },
    { id: 'c-alloys', parentId: 'c-tyres', name: 'Alloys', slug: 'alloys', sortOrder: 1, hidden: true, isNew: true },
  ] };
  const c = mergeCategories(base, ov);
  const eo = c.find((x) => x.id === 'c-engine-oil');
  assert.equal(eo.name, 'Motor Oils'); assert.equal(eo.slug, 'engine-oil');
  const tyres = c.findIndex((x) => x.id === 'c-tyres');
  assert.equal(tyres, c.findIndex((x) => x.parentId === null && x.isNew));
  assert.equal(c[tyres + 1].id, 'c-alloys'); assert.equal(c[tyres + 1].hidden, true);
  assert.equal(c.filter((x) => !x.parentId).at(-1).id, 'c-tyres');
});
t('diffDoc: only changed fields', () => {
  const d = { ...p0, name: 'Other', specs: p0.specs };
  assert.deepEqual(diffDoc(p0, d), { name: 'Other' });
  assert.deepEqual(diffDoc(p0, { ...p0 }), {});
});
t('applyOverlayToRaw: patches, appends, remaps categories, keeps untouched tuples', () => {
  const ov = { ...EMPTY, brands: ['Bosch'], featured: ['b', 'a'],
    categories: [
      { id: 'c-tyres', parentId: null, name: 'Tyres', slug: 'tyres', sortOrder: -1, hidden: false, isNew: true },
      { id: 'c-alloys', parentId: 'c-tyres', name: 'Alloys', slug: 'alloys', sortOrder: null, hidden: false, isNew: true },
    ],
    products: [
      change(p0.id, 'discontinued', { name: 'Renamed', stock: 'in_stock', brand: 'Bosch', categoryId: 'c-alloys', universal: true }),
      { id: 'shop-aaaa1111', isNew: true, status: 'published', doc: doc({ categoryId: 'c-alloys', brand: 'Brand Z' }), slug: 'new-thing', updatedAt: 'x' },
    ] };
  const out = applyOverlayToRaw(raw, ov);
  assert.equal(out.products.length, raw.products.length + 1);
  assert.equal(out.cats[0][1], 'tyres');                        // sortOrder -1 first
  assert.equal(out.cats.length, raw.cats.length + 1);
  const dec = decodeBase(out);
  const q = dec.products[0];
  assert.equal(q.name, 'Renamed'); assert.equal(q.stock, 'in_stock'); assert.equal(q.brand, 'Bosch'); assert.equal(q.categoryId, 'c-alloys');
  assert.equal(q.universal, true); assert.equal(q.anyCar, p0.anyCar);
  assert.equal(out.shop.status[p0.id], 'discontinued');
  // an untouched product keeps its content though category indexes moved
  const k = 500;
  assert.equal(dec.products[k].categoryId, base.products[k].categoryId);
  assert.equal(dec.products[k].name, base.products[k].name);
  const nw = dec.products.at(-1);
  assert.equal(nw.id, 'shop-aaaa1111'); assert.equal(nw.brand, 'Brand Z'); assert.equal(nw.categoryId, 'c-alloys');
  assert.deepEqual(nw.specs, [['capacity', '35 Ah'], ['Terminal type', 'Left']]);
  assert.equal(nw.universal, false); assert.equal(nw.anyCar, false);
  assert.equal(nw.fits.length, 1); assert.equal(nw.packLabel, '1 L'); assert.equal(nw.stock, 'in_stock');
  assert.ok(out.brands.includes('Bosch') && out.brands.includes('Brand Z'));
  assert.deepEqual(out.shop.featured, ['b', 'a']);
});
t('applyOverlayToRaw: hidden top category hides its subcategories; unknown category drops a new product', () => {
  const out = applyOverlayToRaw(raw, { ...EMPTY, categories: [{ id: 'c-engine-oil-fluids', parentId: null, name: 'Engine Oil & Fluids', slug: 'engine-oil-fluids', sortOrder: null, hidden: true, isNew: false }],
    products: [{ id: 'shop-bbbb2222', isNew: true, status: 'published', doc: doc({ categoryId: 'c-nope' }), slug: 'x', updatedAt: 'x' }] });
  assert.ok(out.shop.hiddenCategoryIds.includes('c-engine-oil-fluids') && out.shop.hiddenCategoryIds.includes('c-engine-oil'));
  assert.equal(out.products.length, raw.products.length);
});
t('buildRawProduct: photos, options and fits encode', () => {
  const ctx = { brand: () => 3, sub: () => 4, model: (id) => (id === 'md-x' ? 7 : undefined), note: () => null };
  const r = buildRawProduct(null, { id: 'shop-cccc3333', isNew: true, status: 'published', slug: 's', updatedAt: '', doc: doc({ categoryId: 'c', fits: [{ modelId: 'md-x', yearFrom: null, yearTo: null, note: null }, { modelId: 'md-gone', yearFrom: null, yearTo: null, note: null }], photos: [{ full: '/a', thumb: '/b' }, { full: '/c', thumb: '/d' }], options: { name: 'Size', values: [{ label: '1 L', partNumber: 'A' }] } }) }, ctx);
  assert.deepEqual(r[14], ['/a', '/b', 0]); assert.deepEqual(r[17], [['/c', '/d']]); assert.equal(r[12].length, 1); assert.deepEqual(r[8], [['1 L', 'A']]); assert.equal(r[7], 'Size');
});
t('timing: full applyOverlayToRaw with 50 changes', () => {
  const ch = base.products.slice(0, 50).map((p, i) => change(p.id, i % 3 ? 'published' : 'hidden', { name: p.name + ' x', stock: 'in_stock' }));
  const t0 = performance.now(); applyOverlayToRaw(raw, { ...EMPTY, products: ch }); const ms = performance.now() - t0;
  console.log(`      full rebuild ${ms.toFixed(1)} ms`);
});
console.log(`${n} passed${process.exitCode ? ', SOME FAILED' : ''}`);
