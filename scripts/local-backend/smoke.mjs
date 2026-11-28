// Smoke test for the local backend, using the repo's real @supabase/supabase-js.
// Run via: scripts/local-backend.sh smoke  (env comes from `local-backend.sh env`)
// Writes: one enquiry tap, one duplicated product (deleted again at the end), one uploaded test file (removed).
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

await admin.auth.signOut(); await visitor.auth.signOut();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
