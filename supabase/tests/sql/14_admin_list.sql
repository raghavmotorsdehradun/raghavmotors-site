-- 14. admin_product_list.not_live_reason, storage_used_bytes
begin;
select tests.as_admin();
select tests.eq((select string_agg(right(id::text, 2) || '=' || coalesce(not_live_reason, 'live'), ',' order by id) from public.admin_product_list),
  '01=live,02=live,03=live,04=live,05=hidden,06=deleted,07=needs_photo,08=category_hidden,09=category_hidden,0a=category_hidden',
  'not_live_reason for every fixture case');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000005'), 'hidden', 'hidden product -> hidden');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000006'), 'deleted', 'deleted product -> deleted');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000007'), 'needs_photo', 'photo-less product -> needs_photo');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000008'), 'category_hidden', 'hidden PARENT category -> category_hidden');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000009'), 'category_hidden', 'hidden subcategory -> category_hidden');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-00000000000a'), 'category_hidden', 'hidden top-level category -> category_hidden');
select tests.reset();
-- precedence: deleted > hidden > needs_photo > category_hidden
update public.products set is_visible = false, deleted_at = now() where id = '90000000-0000-0000-0000-000000000009';
update public.products set is_visible = false where id = '90000000-0000-0000-0000-000000000008';
delete from public.product_images where product_id = '90000000-0000-0000-0000-00000000000a';
select tests.as_admin();
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000009'), 'deleted', 'deleted wins over hidden and category_hidden');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000008'), 'hidden', 'hidden wins over category_hidden');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-00000000000a'), 'needs_photo', 'needs_photo wins over category_hidden');
rollback;

begin;
select tests.as_admin();
select tests.eq((select photo_count::text || '|' || cover_thumb || '|' || category_name || '|' || parent_category_name || '|' || brand_name from public.admin_product_list where id = '90000000-0000-0000-0000-000000000001'),
  '1|products/90000000-0000-0000-0000-000000000001/img-400.webp|Brake pads|Brakes|Bosch', 'list row carries photo count, cover, category, parent category and brand');
select tests.ok((select cover_thumb is null and photo_count = 0 and brand_name is null from public.admin_product_list where id = '90000000-0000-0000-0000-000000000007'), 'photo-less product: no cover, 0 photos');
select tests.ok((select parent_category_name is null and parent_category_id is null from public.admin_product_list where id = '90000000-0000-0000-0000-000000000004'), 'top-level category product: no parent category');
rollback;

begin;
select tests.as_admin();
select tests.eq(tests.scalar('select public.storage_used_bytes()'), '9000', 'storage_used_bytes sums fixture photos (9 x 1000)');
insert into public.product_images (product_id, path_full, path_thumb, width, height, bytes) values
  ('90000000-0000-0000-0000-000000000001', 'sb/1-1200.webp', 'sb/1-400.webp', 1200, 1200, 123456),
  ('90000000-0000-0000-0000-000000000001', 'sb/2-1200.webp', 'sb/2-400.webp', 1200, 1200, null);
select tests.eq(tests.scalar('select public.storage_used_bytes()'), '132456', 'storage_used_bytes adds new photos and ignores null bytes');
select tests.eq(tests.scalar('select pg_typeof(public.storage_used_bytes())::text'), 'bigint', 'storage_used_bytes returns bigint');
select tests.reset();
delete from public.product_images;
select tests.as_admin();
select tests.eq(tests.scalar('select public.storage_used_bytes()'), '0', 'storage_used_bytes is 0 with no photos (not null)');
rollback;
