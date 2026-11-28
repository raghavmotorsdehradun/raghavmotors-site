-- 19. Fixes from the backend review (28 Nov 2026): admin ids not exposed,
-- hidden-parent subcategories, photo order default, fitment note clash,
-- weekly-job functions (find_orphan_files, storage_used_bytes for service_role).

-- ---------------------------------------------------------------------
-- Admin user ids are not readable by visitors
-- ---------------------------------------------------------------------
select tests.eq((select count(*) from information_schema.columns
                  where table_schema = 'public' and table_name in ('products', 'shop_settings')
                    and column_name in ('created_by', 'updated_by'))::text,
                '0', 'products and shop_settings carry no created_by/updated_by columns');
select tests.eq((select string_agg(c.relname || '.' || a.attname, ',')
                   from pg_constraint k
                   join pg_class c on c.oid = k.conrelid
                   join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
                   join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey)
                  where k.contype = 'f' and k.confrelid = 'auth.users'::regclass
                    and has_table_privilege('anon', c.oid, 'SELECT')),
                null, 'no table readable by anon has a column pointing at auth.users');

begin;
insert into public.product_edits (product_id, created_by, updated_by)
values ('90000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001')
on conflict (product_id) do update set updated_by = excluded.updated_by;
select tests.as_anon();
select tests.throws('select * from public.product_edits', '42501', 'anon cannot read product_edits');
select tests.reset();
select tests.as_user();
select tests.eq(tests.scalar('select count(*) from public.product_edits'), '0', 'non-admin reads 0 product_edits rows');
select tests.ok((select bool_and(last_edited_by is null) from public.admin_product_list), 'non-admin sees last_edited_by as null in the admin list');
select tests.throws($$insert into public.product_edits (product_id) values ('90000000-0000-0000-0000-000000000002')$$, '42501', 'non-admin cannot write product_edits');
select tests.reset();
select tests.as_admin();
select tests.eq(tests.scalar($$select updated_by from public.product_edits where product_id = '90000000-0000-0000-0000-000000000001'$$), 'aaaaaaaa-0000-0000-0000-000000000001', 'admin reads product_edits');
rollback;

begin;
-- product_edits rows go with the product (purge)
select tests.as_admin();
insert into public.products (id, name, category_id, deleted_at) values ('93000000-0000-0000-0000-000000000001', 'Edit stamp purge', 'c0000000-0000-0000-0000-00000000000a', now() - interval '40 days');
select tests.reset();
select tests.eq((select count(*) from public.product_edits where product_id = '93000000-0000-0000-0000-000000000001')::text, '1', 'insert by admin writes a product_edits row');
select tests.as_service();
select count(*) from public.purge_old_data();
select tests.reset();
select tests.eq((select count(*) from public.product_edits where product_id = '93000000-0000-0000-0000-000000000001')::text, '0', 'purge removes the product_edits row too (cascade)');
rollback;

-- ---------------------------------------------------------------------
-- Visible subcategory under a hidden parent
-- ---------------------------------------------------------------------
begin;
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.categories where parent_id = 'c0000000-0000-0000-0000-000000000006'$$), '0', 'anon: children of a hidden parent are not listed');
select tests.eq(tests.scalar($$select count(*) from public.categories where id = 'c0000000-0000-0000-0000-000000000002'$$), '1', 'anon: a visible subcategory under a visible parent is readable');
select tests.eq(tests.scalar($$select c.name from public.products p join public.categories c on c.id = p.category_id where p.id = '90000000-0000-0000-0000-000000000001'$$), 'Brake pads', 'anon: the category of a live product is readable (product page embed)');
rollback;
begin;
select tests.as_admin();
select tests.eq(tests.scalar($$select count(*) from public.categories where id = 'c0000000-0000-0000-0000-000000000007'$$), '1', 'admin still reads the subcategory under a hidden parent');
select tests.reset();
update public.categories set is_visible = true where id = 'c0000000-0000-0000-0000-000000000006';
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.categories where id = 'c0000000-0000-0000-0000-000000000007'$$), '1', 'showing the parent again makes the subcategory public again');
rollback;

-- ---------------------------------------------------------------------
-- New photos land after the existing ones
-- ---------------------------------------------------------------------
begin;
select tests.as_admin();
insert into public.product_images (product_id, path_full, path_thumb, width, height) values
  ('90000000-0000-0000-0000-000000000007', 'o/1-1200.webp', 'o/1-400.webp', 1200, 1200);
select tests.eq((select sort_order::text from public.product_images where path_full = 'o/1-1200.webp'), '0', 'first photo without sort_order becomes 0 (cover)');
insert into public.product_images (product_id, path_full, path_thumb, width, height) values
  ('90000000-0000-0000-0000-000000000007', 'o/2-1200.webp', 'o/2-400.webp', 1200, 1200),
  ('90000000-0000-0000-0000-000000000007', 'o/3-1200.webp', 'o/3-400.webp', 1200, 1200);
select tests.eq((select string_agg(sort_order::text, ',' order by path_full) from public.product_images where product_id = '90000000-0000-0000-0000-000000000007'),
                '0,1,2', 'photos added later (also several in one insert) go to the end: 0,1,2');
insert into public.product_images (product_id, path_full, path_thumb, width, height, sort_order) values
  ('90000000-0000-0000-0000-000000000007', 'o/4-1200.webp', 'o/4-400.webp', 1200, 1200, null);
select tests.eq((select sort_order::text from public.product_images where path_full = 'o/4-1200.webp'), '3', 'explicit null sort_order also goes to the end (bulk insert with missing keys)');
insert into public.product_images (product_id, path_full, path_thumb, width, height, sort_order) values
  ('90000000-0000-0000-0000-000000000007', 'o/5-1200.webp', 'o/5-400.webp', 1200, 1200, 9);
select tests.eq((select sort_order::text from public.product_images where path_full = 'o/5-1200.webp'), '9', 'an explicit sort_order is kept');
select tests.eq((select cover_thumb from public.admin_product_list where id = '90000000-0000-0000-0000-000000000007'), 'o/1-400.webp', 'the cover stays the first photo');
rollback;

-- ---------------------------------------------------------------------
-- set_product_fitments: same car and years with different notes is refused
-- ---------------------------------------------------------------------
begin;
select tests.as_admin();
select tests.throws($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000001', 'year_from', 2011, 'note', 'Petrol'),
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000001', 'year_from', 2011, 'note', 'Diesel')))$$,
  '23505', 'same car and years with different notes is refused (23505)');
select tests.eq(tests.scalar($$select note from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000001'$$), 'Petrol only', 'old fitments are kept after the refusal');
do $$
begin
  perform public.set_product_fitments('90000000-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000002', 'note', 'A'),
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000002', 'note', null)));
  perform tests.ok(false, 'note vs no note on the same car is refused');
exception when unique_violation then
  perform tests.ok(sqlerrm like 'The same car and years are listed twice%', 'the refusal message is readable: ' || sqlerrm);
end $$;
select tests.lives($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000001', 'year_from', 2011, 'note', 'Petrol'),
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000001', 'year_from', 2018, 'note', 'Diesel')))$$,
  'same car with different years and notes is accepted');
select tests.eq(tests.scalar($$select count(*) from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000001'$$), '2', 'both year ranges saved');
rollback;

-- ---------------------------------------------------------------------
-- Weekly job: storage_used_bytes and find_orphan_files
-- ---------------------------------------------------------------------
begin;
select tests.as_service();
select tests.eq(tests.scalar('select public.storage_used_bytes()'), '9000', 'service_role can read storage_used_bytes (9 fixture photos x 1000 bytes)');
select tests.reset();
rollback;

begin;
-- storage objects: name, created_at, updated_at
insert into storage.objects (bucket_id, name, created_at, updated_at) values
  ('product-images', 'products/p1/orphan-old-1200.webp',  now() - interval '3 days',  now() - interval '3 days'),   -- orphan: returned
  ('product-images', 'products/p1/orphan-25h-400.webp',   now() - interval '25 hours', now() - interval '25 hours'), -- orphan: returned
  ('product-images', 'products/p1/orphan-young.webp',     now() - interval '23 hours', now() - interval '23 hours'), -- too young
  ('product-images', 'products/p1/touched-recently.webp', now() - interval '5 days',  now() - interval '1 hour'),    -- updated recently
  ('product-images', 'products/p1/no-dates.webp',         null, null),                                              -- unknown age
  ('product-images', 'products/90000000-0000-0000-0000-000000000001/img-1200.webp', now() - interval '9 days', now() - interval '9 days'), -- has a row (path_full)
  ('product-images', 'products/90000000-0000-0000-0000-000000000001/img-400.webp',  now() - interval '9 days', now() - interval '9 days'), -- has a row (path_thumb)
  ('product-images', 'elsewhere/old.webp',                now() - interval '9 days',  now() - interval '9 days'),    -- outside products/
  ('site-images',    'products/looks-like-it.webp',       now() - interval '9 days',  now() - interval '9 days');    -- other bucket
select tests.as_service();
create temp table orphans as select * from public.find_orphan_files();
select tests.reset();
select tests.eq((select string_agg(storage_path, ',' order by storage_path) from orphans),
                'products/p1/orphan-25h-400.webp,products/p1/orphan-old-1200.webp',
                'find_orphan_files returns exactly the old, unreferenced files under products/ in product-images');
select tests.as_service();
select tests.eq(tests.scalar('select count(*) from public.find_orphan_files(1)'), '1', 'p_limit limits the result');
select tests.eq(tests.scalar('select storage_path from public.find_orphan_files(1)'), 'products/p1/orphan-old-1200.webp', 'oldest orphan comes first');
select tests.eq(tests.scalar('select count(*) from public.find_orphan_files(0)'), '1', 'p_limit below 1 is clamped to 1');
select tests.eq(tests.scalar('select count(*) from public.find_orphan_files(null)'), '2', 'p_limit null means the default (500)');
select tests.reset();
insert into storage.objects (bucket_id, name, created_at, updated_at)
select 'product-images', 'products/bulk/' || g || '.webp', now() - interval '2 days', now() - interval '2 days' from generate_series(1, 1005) g;
select tests.as_service();
select tests.eq(tests.scalar('select count(*) from public.find_orphan_files(5000)'), '1000', 'p_limit is capped at 1000');
select tests.reset();
select tests.as_anon();
select tests.throws('select * from public.find_orphan_files()', '42501', 'anon cannot call find_orphan_files');
select tests.reset();
select tests.as_user();
select tests.throws('select * from public.find_orphan_files()', '42501', 'non-admin cannot call find_orphan_files');
select tests.reset();
select tests.as_admin();
select tests.throws('select * from public.find_orphan_files()', '42501', 'even an admin cannot call find_orphan_files (weekly job only)');
rollback;
