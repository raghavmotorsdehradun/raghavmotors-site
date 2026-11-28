-- 12. Weekly purge (service_role only)
begin;
-- A: deleted 31 days ago (2 photos, 1 fitment, 1 tap)   B: deleted 29 days ago (1 photo)   C: live, not deleted
insert into public.products (id, name, category_id, deleted_at) values
 ('92000000-0000-0000-0000-00000000000a', 'Purge A', 'c0000000-0000-0000-0000-00000000000a', now() - interval '31 days'),
 ('92000000-0000-0000-0000-00000000000b', 'Purge B', 'c0000000-0000-0000-0000-00000000000a', now() - interval '29 days'),
 ('92000000-0000-0000-0000-00000000000c', 'Purge C', 'c0000000-0000-0000-0000-00000000000a', null);
insert into public.product_images (product_id, path_full, path_thumb, width, height) values
 ('92000000-0000-0000-0000-00000000000a', 'products/A/1-1200.webp', 'products/A/1-400.webp', 1200, 1200),
 ('92000000-0000-0000-0000-00000000000a', 'products/A/2-1200.webp', 'products/A/2-400.webp', 1200, 1200),
 ('92000000-0000-0000-0000-00000000000b', 'products/B/1-1200.webp', 'products/B/1-400.webp', 1200, 1200),
 ('92000000-0000-0000-0000-00000000000c', 'products/C/1-1200.webp', 'products/C/1-400.webp', 1200, 1200);
insert into public.product_fitments (product_id, make_id) values
 ('92000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001'),
 ('92000000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-000000000001');
-- taps: 401 days (purged), 399 days (kept), now (kept); one tap points at purged product A
insert into public.enquiry_taps (product_id, channel, page_path, created_at) values
 (null, 'call', '/old', now() - interval '401 days'),
 (null, 'call', '/keep399', now() - interval '399 days'),
 (null, 'call', '/now', now()),
 ('92000000-0000-0000-0000-00000000000a', 'call', '/a', now() - interval '1 day');

select tests.as_service();
create temp table purged as select * from public.purge_old_data();
select tests.reset();
select tests.eq((select count(*) from purged)::text, '4', 'purge returns 4 storage paths (2 photos x full+thumb of product A)');
select tests.eq((select string_agg(storage_path, ',' order by storage_path) from purged),
  'products/A/1-1200.webp,products/A/1-400.webp,products/A/2-1200.webp,products/A/2-400.webp', 'purge returns both file paths of each photo');
select tests.eq((select count(*) from public.products where id = '92000000-0000-0000-0000-00000000000a')::text, '0', 'product deleted 31 days ago is removed');
select tests.eq((select count(*) from public.products where id = '92000000-0000-0000-0000-00000000000b')::text, '1', 'product deleted 29 days ago is kept');
select tests.eq((select count(*) from public.products where id = '92000000-0000-0000-0000-00000000000c')::text, '1', 'live product is kept');
select tests.eq((select count(*) from public.product_images where product_id = '92000000-0000-0000-0000-00000000000a')::text, '0', 'photo rows of the purged product cascade away');
select tests.eq((select count(*) from public.product_fitments where product_id = '92000000-0000-0000-0000-00000000000a')::text, '0', 'fitments of the purged product cascade away');
select tests.eq((select count(*) from public.product_images where product_id = '92000000-0000-0000-0000-00000000000b')::text, '1', 'photos of the 29-day product are kept');
select tests.eq((select count(*) from public.product_fitments where product_id = '92000000-0000-0000-0000-00000000000b')::text, '1', 'fitments of the 29-day product are kept');
select tests.eq((select count(*) from public.enquiry_taps where page_path = '/old')::text, '0', 'tap older than 400 days is removed');
select tests.eq((select count(*) from public.enquiry_taps where page_path in ('/keep399', '/now'))::text, '2', 'taps newer than 400 days are kept');
select tests.ok((select product_id is null from public.enquiry_taps where page_path = '/a'), 'a tap of a purged product stays, with product_id set to null');
select tests.eq((select count(*) from public.products where id in ('90000000-0000-0000-0000-000000000006'))::text, '1', 'a product deleted just now (fixture 06) is kept');
rollback;

begin;
-- nothing to purge: empty result, no error
select tests.as_service();
select tests.eq(tests.scalar('select count(*) from public.purge_old_data()'), '0', 'purge with nothing old returns no paths');
select tests.eq(tests.scalar('select count(*) from public.products'), '10', 'and deletes no products');
rollback;

begin;
-- service_role bypasses RLS and may use the tables directly
select tests.as_service();
select tests.eq(tests.scalar('select count(*) from public.products'), '10', 'service_role reads every product (bypasses RLS)');
select tests.eq(tests.scalar('select count(*) from public.enquiry_taps'), '0', 'service_role can read enquiry_taps');
select tests.lives('select * from public.shop_settings', 'service_role reads shop_settings (keep-alive job)');
rollback;
