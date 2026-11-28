-- 5. An admin can do everything the app needs. Also product_edits (who) and updated_at behaviour.

begin;
select tests.as_admin();
select tests.eq(tests.scalar('select public.is_admin()'), 'true', 'admin: is_admin() is true');
select tests.eq(tests.scalar('select count(*) from public.products'), '10', 'admin sees all 10 products (hidden, deleted, photo-less too)');
select tests.eq(tests.scalar('select count(*) from public.categories'), '10', 'admin sees all 10 categories');
select tests.eq(tests.scalar('select count(*) from public.product_images'), '9', 'admin sees all 9 photos');
select tests.eq(tests.scalar('select count(*) from public.product_fitments'), '9', 'admin sees all 9 fitments');
select tests.eq(tests.scalar('select count(*) from public.admin_users'), '1', 'admin reads admin_users');
select tests.eq(tests.scalar('select count(*) from public.admin_product_list'), '10', 'admin reads the full admin_product_list');
select tests.eq(tests.scalar($$select count(*) from public.search_products('') $$), '9', 'admin search lists non-deleted products (9)');
rollback;

begin;
select tests.as_admin();
-- create one of everything
select tests.eq(tests.rows($$insert into public.categories (id, name) values ('c1000000-0000-0000-0000-000000000001', 'New cat')$$)::text, '1', 'admin inserts category');
select tests.eq(tests.rows($$insert into public.categories (parent_id, name) values ('c1000000-0000-0000-0000-000000000001', 'New sub')$$)::text, '1', 'admin inserts subcategory');
select tests.eq(tests.rows($$insert into public.brands (name) values ('NewBrand')$$)::text, '1', 'admin inserts brand');
select tests.eq(tests.rows($$insert into public.car_makes (id, name) values ('e1000000-0000-0000-0000-000000000001', 'NewMake')$$)::text, '1', 'admin inserts make');
select tests.eq(tests.rows($$insert into public.car_models (make_id, name, year_from) values ('e1000000-0000-0000-0000-000000000001', 'NewModel', 2020)$$)::text, '1', 'admin inserts model');
select tests.eq(tests.rows($$insert into public.products (id, name, category_id) values ('91000000-0000-0000-0000-000000000001', 'Admin Product', 'c1000000-0000-0000-0000-000000000001')$$)::text, '1', 'admin inserts product');
select tests.eq(tests.rows($$insert into public.product_images (product_id, path_full, path_thumb, width, height, bytes) values ('91000000-0000-0000-0000-000000000001', 'products/91/a-1200.webp', 'products/91/a-400.webp', 1200, 1200, 100)$$)::text, '1', 'admin inserts photo');
select tests.eq(tests.rows($$insert into public.product_fitments (product_id, make_id) values ('91000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001')$$)::text, '1', 'admin inserts fitment');
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, page_path) values ('call', '/x')$$)::text, '1', 'admin inserts tap');
select tests.eq(tests.scalar('select count(*) from public.enquiry_taps'), '1', 'admin reads taps');
-- update one of everything
select tests.eq(tests.rows($$update public.categories set name = 'Renamed cat' where id = 'c1000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin updates category');
select tests.eq(tests.rows($$update public.brands set name = 'NewBrand2' where name = 'NewBrand'$$)::text, '1', 'admin updates brand');
select tests.eq(tests.rows($$update public.car_makes set name = 'NewMake2' where name = 'NewMake'$$)::text, '1', 'admin updates make');
select tests.eq(tests.rows($$update public.car_models set name = 'NewModel2' where name = 'NewModel'$$)::text, '1', 'admin updates model');
select tests.eq(tests.rows($$update public.products set description = 'edited' where id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin updates product');
select tests.eq(tests.rows($$update public.product_images set alt = 'alt' where product_id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin updates photo');
select tests.eq(tests.rows($$update public.product_fitments set note = 'n' where product_id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin updates fitment');
select tests.eq(tests.rows($$update public.shop_settings set map_url = 'https://maps.example/x', banner_title = 'Hello'$$)::text, '1', 'admin updates shop_settings');
select tests.eq(tests.scalar('select banner_title from public.shop_settings'), 'Hello', 'shop_settings change is stored');
-- delete one of everything (children first)
select tests.eq(tests.rows($$delete from public.product_fitments where product_id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin deletes fitment');
select tests.eq(tests.rows($$delete from public.product_images where product_id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin deletes photo');
select tests.eq(tests.rows($$delete from public.products where id = '91000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin deletes product');
select tests.eq(tests.rows($$delete from public.car_models where name = 'NewModel2'$$)::text, '1', 'admin deletes model');
select tests.eq(tests.rows($$delete from public.car_makes where name = 'NewMake2'$$)::text, '1', 'admin deletes make');
select tests.eq(tests.rows($$delete from public.brands where name = 'NewBrand2'$$)::text, '1', 'admin deletes brand');
select tests.eq(tests.rows($$delete from public.categories where parent_id = 'c1000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin deletes subcategory');
select tests.eq(tests.rows($$delete from public.categories where id = 'c1000000-0000-0000-0000-000000000001'$$)::text, '1', 'admin deletes category');
rollback;

-- Things even an admin cannot do from the app
begin;
select tests.as_admin();
select tests.throws('truncate public.products cascade', '42501', 'admin cannot TRUNCATE products');
select tests.throws('truncate public.enquiry_taps', '42501', 'admin cannot TRUNCATE enquiry_taps');
select tests.throws($$insert into public.admin_users (user_id, display_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Me')$$, '42501', 'admin cannot add admins from the app');
select tests.throws($$update public.enquiry_taps set channel = 'call'$$, '42501', 'admin cannot edit taps');
select tests.throws($$delete from public.enquiry_taps$$, '42501', 'admin cannot delete taps');
select tests.throws($$insert into public.shop_settings (id, phone, whatsapp, address) values (2, '09719191710', '919719191710', 'x')$$, '42501', 'admin cannot insert a second shop_settings row (no INSERT grant)');
select tests.throws($$delete from public.shop_settings$$, '42501', 'admin cannot delete shop_settings');
select tests.throws('select * from public.purge_old_data()', '42501', 'admin (browser) cannot call purge_old_data');
rollback;

-- Admin RPCs all run
begin;
select tests.as_admin();
select tests.lives($$select public.duplicate_product('90000000-0000-0000-0000-000000000001')$$, 'admin: duplicate_product');
select tests.lives($$select public.reorder_product_images('90000000-0000-0000-0000-000000000001', array['80000000-0000-0000-0000-000000000001']::uuid[])$$, 'admin: reorder_product_images');
select tests.lives($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', '[]'::jsonb)$$, 'admin: set_product_fitments');
select tests.lives($$select public.trash_product('90000000-0000-0000-0000-000000000001')$$, 'admin: trash_product');
select tests.lives($$select public.restore_product('90000000-0000-0000-0000-000000000001')$$, 'admin: restore_product');
select tests.lives($$select * from public.enquiry_stats(30)$$, 'admin: enquiry_stats');
select tests.lives($$select public.storage_used_bytes()$$, 'admin: storage_used_bytes');
select tests.lives($$select * from public.search_products('brake')$$, 'admin: search_products');
rollback;

-- product_edits (who added / last changed) and updated_at
begin;
select tests.as_admin();
insert into public.products (id, name, category_id) values ('91000000-0000-0000-0000-000000000001', 'Audit Product', 'c0000000-0000-0000-0000-000000000004');
select tests.eq(tests.scalar($$select created_by from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'$$), 'aaaaaaaa-0000-0000-0000-000000000001', 'product_edits.created_by is the admin who inserted the product');
select tests.eq(tests.scalar($$select updated_by from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'$$), 'aaaaaaaa-0000-0000-0000-000000000001', 'product_edits.updated_by is the admin on insert');
select tests.eq(tests.scalar($$select last_edited_by from public.admin_product_list where id = '91000000-0000-0000-0000-000000000001'$$), 'Test Admin', 'admin list shows last_edited_by as the admin display name');
select tests.throws($$insert into public.product_edits (product_id) values ('90000000-0000-0000-0000-000000000002')$$, '42501', 'admin cannot write product_edits directly (trigger only)');
select tests.reset();
-- pretend a superuser changed it long ago (disable triggers so the values stay as written)
set local session_replication_role = replica;
update public.products set updated_at = '2020-01-01 00:00+00' where id = '91000000-0000-0000-0000-000000000001';
update public.product_edits set updated_by = null, updated_at = '2020-01-01 00:00+00' where product_id = '91000000-0000-0000-0000-000000000001';
set local session_replication_role = origin;
insert into auth.users (id, email) values ('cccccccc-0000-0000-0000-000000000001', 'brother@test.local');
insert into public.admin_users (user_id, display_name) values ('cccccccc-0000-0000-0000-000000000001', 'Brother');
select tests.as_('authenticated', 'cccccccc-0000-0000-0000-000000000001');
update public.products set description = 'edited by admin' where id = '91000000-0000-0000-0000-000000000001';
select tests.ok((select updated_at from public.products where id = '91000000-0000-0000-0000-000000000001') > now() - interval '1 minute', 'updated_at moves on a real edit');
select tests.eq(tests.scalar($$select updated_by from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'$$), 'cccccccc-0000-0000-0000-000000000001', 'product_edits.updated_by becomes the second admin who edited it');
select tests.eq(tests.scalar($$select created_by from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'$$), 'aaaaaaaa-0000-0000-0000-000000000001', 'product_edits.created_by stays the first admin');
select tests.eq(tests.scalar($$select last_edited_by from public.admin_product_list where id = '91000000-0000-0000-0000-000000000001'$$), 'Brother', 'admin list last_edited_by follows the latest editor');
select tests.reset();
set local session_replication_role = replica;
update public.products set updated_at = '2020-01-01 00:00+00' where id = '91000000-0000-0000-0000-000000000001';
update public.product_edits set updated_at = '2020-01-01 00:00+00' where product_id = '91000000-0000-0000-0000-000000000001';
set local session_replication_role = origin;
-- rename the category: search_text of the product is refreshed, updated_at must not move
update public.categories set name = 'Filters renamed' where id = 'c0000000-0000-0000-0000-000000000004';
select tests.ok((select search_text from public.products where id = '91000000-0000-0000-0000-000000000001') like '%filters renamed%', 'search_text was refreshed after category rename');
select tests.eq((select updated_at::text from public.products where id = '91000000-0000-0000-0000-000000000001'), '2020-01-01 00:00:00+00', 'updated_at does NOT move on a search-index refresh');
select tests.eq((select updated_at::text from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'), '2020-01-01 00:00:00+00', 'product_edits is NOT stamped by a search-index refresh');
rollback;

begin;
select tests.as_admin();
update public.shop_settings set hours_text = 'Counter 10 to 8';
select tests.eq((select hours_text from public.shop_settings), 'Counter 10 to 8', 'admin updates shop_settings');
select tests.ok((select updated_at from public.shop_settings) > now() - interval '1 minute', 'shop_settings.updated_at moves on a real edit');
select tests.reset();
set local session_replication_role = replica;
update public.shop_settings set updated_at = '2020-01-01 00:00+00';
set local session_replication_role = origin;
select tests.as_admin();
update public.shop_settings set hours_text = hours_text;   -- nothing really changes
select tests.eq((select updated_at::text from public.shop_settings), '2020-01-01 00:00:00+00', 'a no-op update leaves updated_at alone');
rollback;
