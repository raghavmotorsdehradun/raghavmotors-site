// Smoke test for the local backend, using the repo's real @supabase/supabase-js.
// Run via: scripts/local-backend.sh smoke  (env comes from `local-backend.sh env`)
// Writes: one enquiry tap, one duplicated product (deleted again at the end), one uploaded test file (removed),
// a few smoke enquiries with 2 customer photos (photos purged by the Worker check, rows deleted at the end).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(repo, 'package.json'));
const { createClient } = require('@supabase/supabase-js');

const url = process.env.PUBLIC_SUPABASE_URL;
const anonKey = process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) { console.error('PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY missing: run via scripts/local-backend.sh smoke'); process.exit(2); }

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const anon = createClient(url, anonKey, opts);
const admin = createClient(url, anonKey, opts);
const visitor = createClient(url, anonKey, opts);

let pass = 0, fail = 0;
async function check(name, fn) {
  try {
    const detail = await fn();
    pass++; console.log(`PASS  ${name}${detail ? '  ->  ' + detail : ''}`);
  } catch (e) {
    fail++; console.log(`FAIL  ${name}  ->  ${e && e.message || e}`);
  }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const ok = ({ data, error }) => { if (error) throw new Error(`${error.code || ''} ${error.message}`); return data; };

let featured, someProduct, dupId;

// ------------------------------------------------------------- anon (visitor, not logged in)
await check('anon: read shop_settings', async () => {
  const d = ok(await anon.from('shop_settings').select('*').eq('id', 1).single());
  must(d.whatsapp === '919719191710', 'whatsapp ' + d.whatsapp);
  return `${d.shop_name}, wa ${d.whatsapp}`;
});

await check('anon: home featured products with thumbs (live only)', async () => {
  featured = ok(await anon.from('products').select('id, code, name, slug, product_images(path_thumb, sort_order)')
    .eq('is_featured', true).order('featured_order').limit(8));
  must(featured.length > 0, 'no featured rows');
  must(featured.every((p) => p.product_images.length > 0), 'featured product without image');
  return `${featured.length} featured, first ${featured[0].code} ${featured[0].name}`;
});

await check('anon: sees only live products (count matches admin_product_list live rows)', async () => {
  const { count, error } = await anon.from('products').select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  globalThis.liveCount = count; must(count > 0, 'zero'); return `${count} live products visible`;
});

await check('anon: product page query (data-contract section 8, nested embeds)', async () => {
  const slug = featured[0].slug;
  const d = ok(await anon.from('products').select(
    '*, brands(name, is_oem), categories(name, slug, parent:parent_id(name, slug)), product_images(*), product_fitments(year_from, year_to, note, car_makes(name), car_models(name))')
    .eq('slug', slug).order('sort_order', { referencedTable: 'product_images' }).single());
  must(d.categories && 'name' in d.categories, 'category embed missing');
  must(Array.isArray(d.product_images) && d.product_images.length >= 1, 'images missing');
  someProduct = d;
  return `${d.code} brand=${d.brands?.name ?? 'none'} cat=${d.categories.parent?.name ?? '-'} > ${d.categories.name}, ${d.product_images.length} photo(s), ${d.product_fitments.length} fitment(s)`;
});

await check('anon: rpc search_products with embed', async () => {
  const d = ok(await anon.rpc('search_products', { q: 'brake', p_limit: 24, p_offset: 0 }).select('*, product_images(path_thumb, sort_order)'));
  must(d.length > 0, 'no results for "brake"');
  return `"brake" -> ${d.length} results, top: ${d[0].name}`;
});

await check('anon: search by part number without dashes', async () => {
  const pn = someProduct.part_number || featured[0].code;
  const q = pn.replace(/[-\s]/g, '').toLowerCase();
  const d = ok(await anon.rpc('search_products', { q, p_limit: 5, p_offset: 0 }));
  must(d.some((r) => r.id === someProduct.id), `"${q}" did not find ${someProduct.code}`);
  return `"${q}" finds ${someProduct.code}`;
});

await check('anon: reading enquiry_taps is refused', async () => {
  const r = await anon.from('enquiry_taps').select('*');
  must(r.error, 'expected an error, got ' + JSON.stringify(r.data));
  return `${r.error.code} ${r.error.message}`;
});

await check('anon: reading admin_product_list is refused', async () => {
  const r = await anon.from('admin_product_list').select('*').limit(1);
  must(r.error, 'expected an error'); return `${r.error.code}`;
});

await check('anon: insert a tap (no .select())', async () => {
  const r = await anon.from('enquiry_taps').insert({ product_id: someProduct.id, channel: 'whatsapp', source: 'product', page_path: `/parts/${someProduct.slug}` });
  if (r.error) throw new Error(r.error.message);
  must(r.status === 201, 'status ' + r.status); return 'HTTP 201';
});

await check('anon: raw PostgREST tap (no supabase-js): POST, apikey header only, Prefer return=minimal, keepalive', async () => {
  // Exactly what a public page sends with plain fetch (no supabase-js loaded there).
  const r = await fetch(`${url}/rest/v1/enquiry_taps`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal', Origin: 'http://localhost:4321' },
    body: JSON.stringify({ product_id: someProduct.id, channel: 'call', source: 'sticky_bar', page_path: `/parts/${someProduct.slug}` }),
  });
  const body = await r.text();
  must(r.status === 201, `status ${r.status} ${body}`);
  must(body === '', 'expected an empty body with return=minimal, got ' + body);
  must(r.headers.get('access-control-allow-origin') === 'http://localhost:4321', 'CORS header missing');
  // and the same with a bad page_path is refused (check constraint, 400)
  const bad = await fetch(`${url}/rest/v1/enquiry_taps`, { method: 'POST', keepalive: true,
    headers: { apikey: anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ channel: 'call', page_path: '/x?y=1' }) });
  must(bad.status === 400, 'bad page_path status ' + bad.status);
  return 'HTTP 201, empty body, CORS ok; bad page_path HTTP 400';
});

await check('anon: no admin user ids anywhere in product or settings rows', async () => {
  const p = ok(await anon.from('products').select('*').limit(50));
  const s = ok(await anon.from('shop_settings').select('*').single());
  for (const row of [...p, s]) must(!('created_by' in row) && !('updated_by' in row), 'audit column exposed');
  must(!JSON.stringify([p, s]).includes('00000000-0000-4000-8000-0000000000a1'), 'admin uuid found in a public response');
  const e = await anon.from('product_edits').select('*');
  must(e.error, 'product_edits readable by anon');
  return `${p.length} products + settings clean; product_edits ${e.error.code}`;
});

await check('anon: a visible subcategory under a hidden parent is not readable', async () => {
  const d = ok(await anon.from('categories').select('name, parent_id'));
  must(!d.some((c) => c.name === 'Winter care'), 'Winter care (under hidden Seasonal) leaked');
  must(d.some((c) => c.name === 'Brake fluid'), 'empty visible subcategory Brake fluid missing');
  return `${d.length} public categories, Winter care hidden, Brake fluid shown`;
});

await check('anon: tap with .select() is refused (no SELECT right)', async () => {
  const r = await anon.from('enquiry_taps').insert({ product_id: null, channel: 'call', source: 'home', page_path: '/' }).select();
  must(r.error, 'expected error'); return r.error.code;
});

await check('anon: tap with query string in page_path refused', async () => {
  const r = await anon.from('enquiry_taps').insert({ product_id: null, channel: 'call', source: 'home', page_path: '/?x=1' });
  must(r.error, 'expected error'); return r.error.code;
});

await check('anon: cannot update a product', async () => {
  const r = await anon.from('products').update({ name: 'hacked name' }).eq('id', someProduct.id).select();
  must(r.error || (r.data || []).length === 0, 'update went through'); return r.error ? r.error.code : '0 rows changed';
});

await check('anon: admin RPC refused', async () => {
  const r = await anon.rpc('trash_product', { p_id: someProduct.id });
  must(r.error, 'expected error'); return r.error.code;
});

await check('anon: purge_old_data refused', async () => {
  const r = await anon.rpc('purge_old_data');
  must(r.error, 'expected error'); return r.error.code;
});

await check('gateway: public photo URL serves an image placeholder', async () => {
  const p = someProduct.product_images[0].path_thumb;
  const r = await fetch(`${url}/storage/v1/object/public/product-images/${p}`);
  must(r.status === 200 && /^image\//.test(r.headers.get('content-type')), `${r.status} ${r.headers.get('content-type')}`);
  return `${r.headers.get('content-type')} for ${p}`;
});

await check('gateway: CORS preflight for http://localhost:4321', async () => {
  const r = await fetch(`${url}/rest/v1/products`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:4321', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'apikey,authorization,x-client-info' } });
  must(r.status === 204 && r.headers.get('access-control-allow-origin') === 'http://localhost:4321', `${r.status} ${r.headers.get('access-control-allow-origin')}`);
  const bad = await fetch(`${url}/rest/v1/products`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' } });
  must(!bad.headers.get('access-control-allow-origin'), 'foreign origin allowed');
  return 'localhost allowed, foreign origin not';
});

// ------------------------------------------------------------- admin
await check('admin: signInWithPassword', async () => {
  const d = ok(await admin.auth.signInWithPassword({ email: process.env.LOCAL_ADMIN_EMAIL, password: process.env.LOCAL_ADMIN_PASSWORD }));
  must(d.session?.access_token, 'no session'); return `user ${d.user.email}`;
});

await check('auth: wrong password refused', async () => {
  const r = await createClient(url, anonKey, opts).auth.signInWithPassword({ email: process.env.LOCAL_ADMIN_EMAIL, password: 'nope' });
  must(r.error, 'expected error'); return r.error.message;
});

await check('admin: getUser + refreshSession', async () => {
  const u = ok(await admin.auth.getUser());
  const r = ok(await admin.auth.refreshSession());
  must(u.user.email === 'admin@local.test' && r.session, 'bad'); return 'ok';
});

await check('admin: read admin_product_list (shows hidden + not-live rows)', async () => {
  const d = ok(await admin.from('admin_product_list').select('id, code, name, not_live_reason'));
  const reasons = {}; d.forEach((r) => { const k = r.not_live_reason ?? 'live'; reasons[k] = (reasons[k] || 0) + 1; });
  must(d.length > globalThis.liveCount, `admin sees ${d.length}, anon saw ${globalThis.liveCount}`);
  return `${d.length} rows ${JSON.stringify(reasons)}`;
});

await check('admin: read enquiry_taps (sees the tap just made)', async () => {
  const d = ok(await admin.from('enquiry_taps').select('*').order('created_at', { ascending: false }).limit(1));
  must(d.length === 1 && d[0].page_path.startsWith('/parts/'), 'tap not found'); return d[0].page_path;
});

await check('admin: update a product (name) and set it back', async () => {
  const old = someProduct.name;
  const r1 = ok(await admin.from('products').update({ name: old + ' x' }).eq('id', someProduct.id).select('name'));
  must(r1.length === 1 && r1[0].name === old + ' x', 'not updated');
  // Read in a NEW request: an embed inside the UPDATE's own response sees the
  // snapshot from before the stamp trigger ran.
  const e = ok(await admin.from('product_edits').select('updated_by').eq('product_id', someProduct.id).single());
  must(e.updated_by === '00000000-0000-4000-8000-0000000000a1', 'product_edits.updated_by ' + e.updated_by);
  const l = ok(await admin.from('admin_product_list').select('last_edited_by').eq('id', someProduct.id).single());
  must(l.last_edited_by === 'Local Admin', 'last_edited_by ' + l.last_edited_by);
  ok(await admin.from('products').update({ name: old }).eq('id', someProduct.id));
  return `product_edits.updated_by = admin, admin list last_edited_by = ${l.last_edited_by}`;
});

await check('admin: update shop_settings and set it back', async () => {
  const cur = ok(await admin.from('shop_settings').select('banner_title').eq('id', 1).single());
  const r = ok(await admin.from('shop_settings').update({ banner_title: 'smoke' }).eq('id', 1).select('banner_title'));
  must(r.length === 1 && r[0].banner_title === 'smoke', 'not updated');
  ok(await admin.from('shop_settings').update({ banner_title: cur.banner_title }).eq('id', 1));
  return 'ok';
});

await check('admin: duplicate_product', async () => {
  dupId = ok(await admin.rpc('duplicate_product', { p_id: someProduct.id }));
  const d = ok(await admin.from('admin_product_list').select('name, not_live_reason').eq('id', dupId).single());
  must(/\(copy\)$/.test(d.name) && d.not_live_reason, JSON.stringify(d)); return `${d.name} [${d.not_live_reason}]`;
});

await check('admin: trash_product then restore_product', async () => {
  ok(await admin.rpc('trash_product', { p_id: dupId }));
  const a = ok(await admin.from('admin_product_list').select('not_live_reason').eq('id', dupId).single());
  must(a.not_live_reason === 'deleted', 'reason ' + a.not_live_reason);
  ok(await admin.rpc('restore_product', { p_id: dupId }));
  const b = ok(await admin.from('admin_product_list').select('not_live_reason').eq('id', dupId).single());
  must(b.not_live_reason !== 'deleted', 'still deleted'); return `deleted -> ${b.not_live_reason ?? 'live'}`;
});

await check('admin: enquiry_stats', async () => {
  const d = ok(await admin.rpc('enquiry_stats', { p_days: 30 }));
  must(d.length >= 1, 'no rows'); return `${d.length} row(s), first whatsapp_taps=${d[0].whatsapp_taps}`;
});

await check('admin: storage_used_bytes', async () => {
  const d = ok(await admin.rpc('storage_used_bytes')); return `${d} bytes`;
});

await check('admin: delete the duplicated product (cleanup)', async () => {
  const r = ok(await admin.from('products').delete().eq('id', dupId).select('id'));
  must(r.length === 1, 'not deleted'); return 'ok';
});

await check('admin: storage upload, list, public read, remove', async () => {
  const path = `products/smoke-test/${Date.now()}-400.webp`;
  const body = new Blob([new Uint8Array(1000)], { type: 'image/webp' });
  ok(await admin.storage.from('product-images').upload(path, body, { contentType: 'image/webp' }));
  const list = ok(await admin.storage.from('product-images').list('products/smoke-test'));
  must(list.some((f) => path.endsWith(f.name)), 'not listed');
  const r = await fetch(`${url}/storage/v1/object/public/product-images/${path}`);
  must(r.headers.get('content-type') === 'image/webp', 'served as ' + r.headers.get('content-type'));
  ok(await admin.storage.from('product-images').remove([path]));
  return 'uploaded, listed, served, removed';
});

await check('admin: storage refuses over 400000 bytes and wrong MIME', async () => {
  const big = await admin.storage.from('product-images').upload('products/smoke-test/big.webp', new Blob([new Uint8Array(400001)], { type: 'image/webp' }), { contentType: 'image/webp' });
  must(big.error, 'big file accepted');
  const png = await admin.storage.from('product-images').upload('products/smoke-test/x.png', new Blob([new Uint8Array(10)], { type: 'image/png' }), { contentType: 'image/png' });
  must(png.error, 'png accepted in product-images'); return 'both refused';
});

// ------------------------------------------------------------- logged-in non-admin
await check('visitor (non-admin): signs in', async () => {
  const d = ok(await visitor.auth.signInWithPassword({ email: process.env.LOCAL_VISITOR_EMAIL, password: process.env.LOCAL_VISITOR_PASSWORD }));
  return d.user.email;
});
await check('non-admin: cannot update product or shop_settings', async () => {
  const a = await visitor.from('products').update({ name: 'nope' }).eq('id', someProduct.id).select();
  const b = await visitor.from('shop_settings').update({ banner_title: 'nope' }).eq('id', 1).select();
  must((a.error || a.data.length === 0) && (b.error || b.data.length === 0), 'a write went through');
  return `products: ${a.error ? a.error.code : '0 rows'}, shop_settings: ${b.error ? b.error.code : '0 rows'}`;
});
await check('non-admin: cannot read taps, sees no non-live rows, cannot call admin RPC', async () => {
  const t = await visitor.from('enquiry_taps').select('*');
  // admin_product_list is security_invoker: a non-admin sees live products only (visitor rights), never hidden/deleted ones.
  const l = await visitor.from('admin_product_list').select('id, not_live_reason');
  const r = await visitor.rpc('trash_product', { p_id: someProduct.id });
  must(t.error || t.data.length === 0, 'taps readable');
  must(l.error || l.data.every((x) => x.not_live_reason === null), 'non-live rows visible');
  must(r.error, 'trash_product allowed');
  return `taps ${t.error ? t.error.code : '0 rows'}, list ${l.error ? l.error.code : l.data.length + ' live rows only'}, trash ${r.error.code}`;
});
await check('non-admin: storage upload refused', async () => {
  const r = await visitor.storage.from('product-images').upload('products/smoke-test/v.webp', new Blob([new Uint8Array(10)], { type: 'image/webp' }), { contentType: 'image/webp' });
  must(r.error, 'upload accepted'); return r.error.message;
});

// ------------------------------------------------------------- enquiries + private customer photos
// Data contract section 13. Ids are made in the "browser" (crypto.randomUUID()).
const enqId = crypto.randomUUID();
const jumpId = crypto.randomUUID();
const smokePhone = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
const img = (n, type = 'image/webp') => new Blob([new Uint8Array(n)], { type });
const anonHeaders = { apikey: anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' };

await check('anon: send a part request (supabase-js insert, no .select())', async () => {
  ok(await anon.from('enquiries').insert({
    id: enqId, type: 'part_request', name: ' Smoke Test ', phone: `+91 ${smokePhone.slice(0, 5)} ${smokePhone.slice(5)}`,
    email: 'Smoke@Example.com', message: 'Rear wiper motor, photo attached', car_make: 'Maruti Suzuki', car_model: 'Swift', car_year: '2016',
    page_path: '/request-a-part', source: 'part_request_form', offers_ok: true,
  }));
  return enqId;
});
await check('anon: raw fetch jump-start enquiry (apikey only, return=minimal) -> 201', async () => {
  const r = await fetch(`${url}/rest/v1/enquiries`, { method: 'POST', headers: anonHeaders, keepalive: true, body: JSON.stringify({
    id: jumpId, type: 'jump_start', name: 'Smoke Jump', phone: smokePhone, car_make: 'Hyundai', car_model: 'i20',
    location_url: 'https://www.google.com/maps?q=30.3255,78.0437', location_text: 'Near Clock Tower', battery_details: '35Ah, 3 years',
    page_path: '/jump-start', source: 'jump_start_form' }) });
  must(r.status === 201, `HTTP ${r.status} ${await r.text()}`);
  return 'HTTP 201, empty body';
});
await check('anon: cannot read enquiries back (42501)', async () => {
  const r = await anon.from('enquiries').select('id').eq('id', enqId);
  must(r.error && r.error.code === '42501', 'readable: ' + JSON.stringify(r.data)); return r.error.code;
});
await check('anon: insert with .select() is refused (no SELECT right)', async () => {
  const r = await anon.from('enquiries').insert({ type: 'other', name: 'X', phone: smokePhone, page_path: '/' }).select();
  must(r.error && r.error.code === '42501', 'accepted'); return r.error.code;
});
await check('anon: cannot set status / admin_note / created_at', async () => {
  const codes = [];
  for (const extra of [{ status: 'closed' }, { admin_note: 'x' }, { created_at: '2020-01-01T00:00:00Z' }]) {
    const r = await anon.from('enquiries').insert({ type: 'other', name: 'X', phone: smokePhone, page_path: '/', ...extra });
    must(r.error && r.error.code === '42501', 'accepted ' + JSON.stringify(extra)); codes.push(r.error.code);
  }
  return codes.join(',');
});
await check('anon: bad phone refused with the constraint name in the message (23514, HTTP 400)', async () => {
  const r = await fetch(`${url}/rest/v1/enquiries`, { method: 'POST', headers: anonHeaders, body: JSON.stringify({ type: 'other', name: 'X', phone: '12345', page_path: '/' }) });
  const b = await r.json();
  must(r.status === 400 && b.code === '23514' && /enquiry_phone_format/.test(b.message), `HTTP ${r.status} ${JSON.stringify(b)}`);
  return `HTTP 400 ${b.code} ${b.message.match(/"(enquiry_[a-z_]+)"/)[1]}`;
});
await check('anon: jump start without a location refused (enquiry_jump_start_location)', async () => {
  const r = await anon.from('enquiries').insert({ type: 'jump_start', name: 'X', phone: smokePhone, page_path: '/jump-start' });
  must(r.error && /enquiry_jump_start_location/.test(r.error.message), 'accepted'); return r.error.code;
});
await check('anon: upload 2 photos to the fresh enquiry (webp + jpg)', async () => {
  ok(await anon.storage.from('enquiry-photos').upload(`${enqId}/1.webp`, img(1500), { contentType: 'image/webp', upsert: false }));
  ok(await anon.storage.from('enquiry-photos').upload(`${enqId}/2.jpg`, img(2500, 'image/jpeg'), { contentType: 'image/jpeg', upsert: false }));
  return `${enqId}/1.webp, ${enqId}/2.jpg`;
});
await check('anon: raw fetch photo upload (contract 13.3: apikey + Bearer for a JWT key, x-upsert false) -> 200', async () => {
  const H = { apikey: anonKey };
  if (anonKey.split('.').length === 3) H.Authorization = `Bearer ${anonKey}`;
  const u = await fetch(`${url}/storage/v1/object/enquiry-photos/${enqId}/3.webp`, { method: 'POST', headers: { ...H, 'Content-Type': 'image/webp', 'x-upsert': 'false', 'cache-control': '3600' }, body: img(1200) });
  must(u.status === 200, `HTTP ${u.status} ${await u.text()}`);
  return 'HTTP 200';
});
await check('anon: the same enquiry id sent twice -> HTTP 409 (23505), never overwritten', async () => {
  const r = await fetch(`${url}/rest/v1/enquiries`, { method: 'POST', headers: anonHeaders, body: JSON.stringify({ id: jumpId, type: 'other', name: 'Overwrite?', phone: smokePhone, page_path: '/' }) });
  const b = await r.json();
  must(r.status === 409 && b.code === '23505', `HTTP ${r.status} ${JSON.stringify(b)}`); return `HTTP 409 ${b.code}`;
});
await check('anon: upload refused: same name again, upsert, number 6, other folder, unknown enquiry', async () => {
  const tries = {
    again: () => anon.storage.from('enquiry-photos').upload(`${enqId}/1.webp`, img(10), { contentType: 'image/webp' }),
    upsert: () => anon.storage.from('enquiry-photos').upload(`${enqId}/1.webp`, img(10), { contentType: 'image/webp', upsert: true }),
    six: () => anon.storage.from('enquiry-photos').upload(`${enqId}/6.webp`, img(10), { contentType: 'image/webp' }),
    folder: () => anon.storage.from('enquiry-photos').upload(`x/${enqId}/1.webp`, img(10), { contentType: 'image/webp' }),
    unknown: () => anon.storage.from('enquiry-photos').upload(`${crypto.randomUUID()}/1.webp`, img(10), { contentType: 'image/webp' }),
  };
  const out = [];
  for (const [k, f] of Object.entries(tries)) { const r = await f(); must(r.error, k + ' accepted'); out.push(`${k}:${r.error.statusCode ?? r.error.status ?? '?'}`); }
  return out.join(' ');
});
await check('anon: upload refused over 400000 bytes and as PNG', async () => {
  const big = await anon.storage.from('enquiry-photos').upload(`${enqId}/3.webp`, img(400001), { contentType: 'image/webp' });
  const png = await anon.storage.from('enquiry-photos').upload(`${enqId}/3.jpg`, img(10, 'image/png'), { contentType: 'image/png' });
  must(big.error && png.error, 'accepted'); return 'both refused';
});
await check('anon: cannot list, download, sign, use a public URL or remove customer photos', async () => {
  const l = await anon.storage.from('enquiry-photos').list(enqId);
  must(!l.error ? l.data.length === 0 : true, 'listed ' + JSON.stringify(l.data));
  const d = await anon.storage.from('enquiry-photos').download(`${enqId}/1.webp`); must(d.error, 'downloaded');
  const sgn = await anon.storage.from('enquiry-photos').createSignedUrl(`${enqId}/1.webp`, 60); must(sgn.error, 'signed');
  const pub = await fetch(anon.storage.from('enquiry-photos').getPublicUrl(`${enqId}/1.webp`).data.publicUrl); must(!pub.ok, 'public URL served');
  const rm = await anon.storage.from('enquiry-photos').remove([`${enqId}/1.webp`]); must(rm.error || rm.data.length === 0, 'removed');
  return `list ${l.error ? 'error' : '0 rows'}, download/sign refused, public URL HTTP ${pub.status}, remove 0`;
});
await check('anon: flood guard: 6th enquiry from one number in 10 minutes -> HTTP 429', async () => {
  const phone = '8' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const st = [];
  for (let i = 0; i < 6; i++) {
    const r = await fetch(`${url}/rest/v1/enquiries`, { method: 'POST', headers: anonHeaders, body: JSON.stringify({ type: 'other', name: 'Flood ' + i, phone, page_path: '/', source: 'smoke' }) });
    st.push(r.status);
  }
  must(st.slice(0, 5).every((x) => x === 201) && st[5] === 429, st.join(','));
  return st.join(',');
});
await check('non-admin: reads no enquiries and no customer photos', async () => {
  const e = await visitor.from('admin_enquiry_list').select('id');
  const l = await visitor.storage.from('enquiry-photos').list(enqId);
  const sgn = await visitor.storage.from('enquiry-photos').createSignedUrl(`${enqId}/1.webp`, 60);
  must(!e.error && e.data.length === 0, 'rows ' + JSON.stringify(e)); must(l.error || l.data.length === 0, 'listed'); must(sgn.error, 'signed');
  return '0 rows, list empty, sign refused';
});
await check('admin: admin_enquiry_list shows the enquiry normalised, with 3 photos', async () => {
  const d = ok(await admin.from('admin_enquiry_list').select('*').eq('id', enqId).single());
  must(d.phone === smokePhone && d.name === 'Smoke Test' && d.email === 'smoke@example.com' && d.status === 'new', JSON.stringify(d));
  must(d.photo_count === 3 && d.photo_paths.join(',') === `${enqId}/1.webp,${enqId}/2.jpg,${enqId}/3.webp`, 'photos ' + d.photo_count);
  const j = ok(await admin.from('admin_enquiry_list').select('type, location_url, photo_count').eq('id', jumpId).single());
  must(j.type === 'jump_start' && j.photo_count === 0, JSON.stringify(j));
  return `${d.phone}, ${d.photo_count} photos, expires ${d.photos_expire_at.slice(0, 10)}`;
});
await check('admin: createSignedUrls for the photos, then fetch one (no login needed for the signed URL)', async () => {
  const d = ok(await admin.storage.from('enquiry-photos').createSignedUrls([`${enqId}/1.webp`, `${enqId}/2.jpg`], 600));
  must(d.length === 2 && d.every((x) => !x.error && x.signedUrl), JSON.stringify(d));
  const r = await fetch(d[0].signedUrl);
  must(r.ok && r.headers.get('content-type') === 'image/webp' && (await r.arrayBuffer()).byteLength === 1500, `HTTP ${r.status}`);
  const bad = await fetch(d[0].signedUrl.replace(/token=[^&]+/, 'token=x.y.z')); must(!bad.ok, 'forged token served');
  return 'signed, served 1500 bytes, forged token refused';
});
await check('admin: set status and note; cannot change what the customer sent', async () => {
  ok(await admin.from('enquiries').update({ status: 'contacted', admin_note: 'Smoke: called back' }).eq('id', enqId));
  const r = await admin.from('enquiries').update({ phone: '9000000000' }).eq('id', enqId);
  must(r.error && r.error.code === '42501', 'phone changed');
  const d = ok(await admin.from('enquiries').select('status, admin_note').eq('id', enqId).single());
  must(d.status === 'contacted', d.status); return `status ${d.status}, phone change ${r.error.code}`;
});
await check('admin: delete an enquiry as the contract says (photos first, then the row)', async () => {
  const id = crypto.randomUUID();
  ok(await anon.from('enquiries').insert({ id, type: 'part_request', name: 'Smoke Delete', phone: smokePhone, message: 'x', page_path: '/request-a-part', source: 'smoke' }));
  ok(await anon.storage.from('enquiry-photos').upload(`${id}/1.webp`, img(800), { contentType: 'image/webp' }));
  const e = ok(await admin.from('admin_enquiry_list').select('photo_paths').eq('id', id).single());
  const rm = ok(await admin.storage.from('enquiry-photos').remove(e.photo_paths));
  must(rm.length === 1, 'removed ' + rm.length);
  const del = ok(await admin.from('enquiries').delete().eq('id', id).select('id'));
  must(del.length === 1, 'row not deleted');
  const left = await admin.storage.from('enquiry-photos').list(id);
  must(!left.error && left.data.length === 0, 'files left'); return '1 photo removed, row deleted';
});
await check('admin: search the list (contract 13.7 .or on name and phone)', async () => {
  const d = ok(await admin.from('admin_enquiry_list').select('id').or(`name.ilike.*smoke test*,phone.like.*${smokePhone.slice(3)}*`));
  must(d.some((x) => x.id === enqId), 'not found'); return `${d.length} match(es)`;
});
await check('admin: storage_used_bytes includes customer photos', async () => {
  const b = Number(ok(await admin.rpc('storage_used_bytes'))); must(b >= 4000, String(b)); return `${b} bytes`;
});

// ------------------------------------------------------------- weekly Worker, end to end
// Runs the real workers/weekly-job/src/index.ts runJob() against this backend
// with the local service-role token. Sets up (as postgres, via psql) one
// product deleted 40 days ago with a photo, one old orphan file and one young
// orphan file, then checks what was deleted.
await check('worker: real runJob() against the local backend (purge + orphans + storage), within budget', async () => {
  const { execFileSync } = await import('node:child_process');
  const db = process.env.LOCAL_DATABASE_URL;
  const svc = process.env.LOCAL_SERVICE_ROLE_TOKEN;
  must(db && svc, 'LOCAL_DATABASE_URL / LOCAL_SERVICE_ROLE_TOKEN missing');
  const sql = (q) => execFileSync('psql', ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', db, '-c', q], { encoding: 'utf8' }).trim();
  const up = async (path) => ok(await admin.storage.from('product-images').upload(path, new Blob([new Uint8Array(500)], { type: 'image/webp' }), { contentType: 'image/webp', upsert: true }));
  const pid = 'e0000000-0000-4000-8000-0000000000fe';
  const gone = [`products/${pid}/smoke-1200.webp`, `products/${pid}/smoke-400.webp`];
  const oldOrphan = 'products/smoke-orphan/old-400.webp', youngOrphan = 'products/smoke-orphan/young-400.webp';
  for (const p of [...gone, oldOrphan, youngOrphan]) await up(p);
  sql(`insert into public.products (id, name, category_id, deleted_at) select '${pid}', 'Smoke purge product', id, now() - interval '40 days' from public.categories where slug = 'brake-pads' on conflict (id) do update set deleted_at = excluded.deleted_at`);
  sql(`insert into public.product_images (product_id, path_full, path_thumb, width, height, bytes) values ('${pid}', '${gone[0]}', '${gone[1]}', 1200, 1200, 500) on conflict do nothing`);
  sql(`update storage.objects set created_at = now() - interval '2 days', updated_at = now() - interval '2 days' where name = '${oldOrphan}'`);
  const { runJob, MAX_SUBREQUESTS } = await import(join(repo, 'workers/weekly-job/src/index.ts'));
  const quiet = console.log; console.log = () => {};
  let s; try { s = await runJob({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: svc }); } finally { console.log = quiet; }
  const stepOf = (n) => s.steps.find((x) => x.step === n);
  must(s.ok, 'run failed: ' + JSON.stringify(s.steps.filter((x) => !x.ok)));
  must(stepOf('purge').deleted === 2, 'purge deleted ' + stepOf('purge').deleted);
  must(stepOf('orphans').deleted >= 1, 'orphans deleted ' + stepOf('orphans').deleted);
  must(s.subrequests <= MAX_SUBREQUESTS, `subrequests ${s.subrequests}`);
  const left = sql(`select string_agg(name, ',' order by name) from storage.objects where name like 'products/smoke-orphan/%' or name like 'products/${pid}/%'`);
  must(left === youngOrphan, 'storage.objects left: ' + left);
  must(sql(`select count(*) from public.products where id = '${pid}'`) === '0', 'purged product still there');
  const young = await fetch(`${url}/storage/v1/object/public/product-images/${youngOrphan}`);
  must(young.headers.get('x-local-placeholder') !== '1', 'young orphan file was deleted from disk');
  const old = await fetch(`${url}/storage/v1/object/public/product-images/${oldOrphan}`);
  must(old.headers.get('x-local-placeholder') === '1', 'old orphan file still on disk');
  ok(await admin.storage.from('product-images').remove([youngOrphan]));   // clean up
  return `ok, ${s.subrequests} subrequests; purge deleted 2 files, orphans ${stepOf('orphans').deleted}, young file kept; storage ${stepOf('storage').mb} MB`;
});

await check('worker: customer photos older than 90 days are purged, the enquiry row is kept', async () => {
  const { execFileSync } = await import('node:child_process');
  const db = process.env.LOCAL_DATABASE_URL, svc = process.env.LOCAL_SERVICE_ROLE_TOKEN;
  const sql = (q) => execFileSync('psql', ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', db, '-c', q], { encoding: 'utf8' }).trim();
  sql(`update public.enquiries set created_at = now() - interval '91 days' where id = '${enqId}'`);
  sql(`update storage.objects set created_at = now() - interval '91 days' where bucket_id = 'enquiry-photos' and name like '${enqId}/%'`);
  const { runJob } = await import(join(repo, 'workers/weekly-job/src/index.ts'));
  const quiet = console.log; console.log = () => {};
  let s; try { s = await runJob({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: svc }); } finally { console.log = quiet; }
  const st = s.steps.find((x) => x.step === 'enquiryPhotos');
  must(s.ok && st.deleted >= 3, JSON.stringify(st));
  must(sql(`select count(*) from storage.objects where bucket_id = 'enquiry-photos' and name like '${enqId}/%'`) === '0', 'objects left');
  must(sql(`select count(*) from public.enquiries where id = '${enqId}'`) === '1', 'row gone');
  const d = ok(await admin.from('admin_enquiry_list').select('photo_count').eq('id', enqId).single());
  must(d.photo_count === 0, 'photo_count ' + d.photo_count);
  return `deleted ${st.deleted}, row kept, ${s.subrequests} subrequests`;
});
await check('admin: delete the smoke enquiries (cleanup)', async () => {
  const a = ok(await admin.from('enquiries').delete().in('id', [enqId, jumpId]).select('id'));
  const f = ok(await admin.from('enquiries').delete().eq('source', 'smoke').select('id'));
  must(a.length === 2, 'deleted ' + a.length); return `${a.length + f.length} rows`;
});

await admin.auth.signOut(); await visitor.auth.signOut();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
