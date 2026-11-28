-- 4. A logged-in user who is NOT an admin has exactly visitor rights.

begin;
-- a tap inserted as superuser first, so "cannot read taps" is meaningful
insert into public.enquiry_taps (channel, page_path) values ('whatsapp', '/seed-tap');
select tests.as_user();
select tests.eq(tests.scalar('select public.is_admin()'), 'false', 'non-admin: is_admin() is false');
select tests.eq(tests.scalar('select count(*) from public.products'), '4', 'non-admin sees only the 4 live products');
select tests.eq(tests.scalar('select count(*) from public.product_images'), '4', 'non-admin sees only photos of live products');
select tests.eq(tests.scalar('select count(*) from public.product_fitments'), '3', 'non-admin sees only fitments of live products');
select tests.eq(tests.scalar('select count(*) from public.categories'), '7', 'non-admin sees only public categories');
select tests.eq(tests.scalar($$select count(*) from public.categories where id = 'c0000000-0000-0000-0000-000000000007'$$), '0', 'non-admin cannot read a visible subcategory under a hidden parent');
select tests.eq(tests.scalar($$select count(*) from public.search_products('')$$), '4', 'non-admin search lists only live products');
select tests.eq(tests.scalar('select count(*) from public.admin_users'), '0', 'non-admin sees no admin_users rows');
select tests.eq(tests.scalar('select count(*) from public.enquiry_taps'), '0', 'non-admin sees no enquiry_taps rows');
select tests.eq(tests.scalar('select count(*) from public.admin_product_list'), '4', 'non-admin admin_product_list shows only live products (RLS applies)');
select tests.eq(tests.scalar('select count(*) from public.enquiry_stats(30)'), '0', 'non-admin enquiry_stats returns 0 rows');
rollback;

begin;
select tests.as_user();
select tests.throws($$insert into public.categories (name) values ('X')$$, '42501', 'non-admin cannot insert categories (RLS)');
select tests.throws($$insert into public.brands (name) values ('X')$$, '42501', 'non-admin cannot insert brands (RLS)');
select tests.throws($$insert into public.car_makes (name) values ('X')$$, '42501', 'non-admin cannot insert car_makes (RLS)');
select tests.throws($$insert into public.car_models (make_id, name) values ('e0000000-0000-0000-0000-000000000001', 'X')$$, '42501', 'non-admin cannot insert car_models (RLS)');
select tests.throws($$insert into public.products (name, category_id) values ('Xx', 'c0000000-0000-0000-0000-000000000002')$$, '42501', 'non-admin cannot insert products (RLS)');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000001', 'a', 'b', 1, 1)$$, '42501', 'non-admin cannot insert product_images (RLS)');
select tests.throws($$insert into public.product_fitments (product_id, make_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001')$$, '42501', 'non-admin cannot insert product_fitments (RLS)');
select tests.throws($$insert into public.admin_users (user_id, display_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Me')$$, '42501', 'non-admin cannot make themselves admin');
select tests.throws($$insert into public.shop_settings (id, phone, whatsapp, address) values (2, '09719191710', '919719191710', 'x')$$, '42501', 'non-admin cannot insert shop_settings');
select tests.eq(tests.rows($$update public.products set name = 'Hacked' where id = '90000000-0000-0000-0000-000000000001'$$)::text, '0', 'non-admin update of a visible product changes 0 rows');
select tests.eq(tests.rows($$update public.categories set name = 'Hacked'$$)::text, '0', 'non-admin update of categories changes 0 rows');
select tests.eq(tests.rows($$update public.brands set name = 'Hacked'$$)::text, '0', 'non-admin update of brands changes 0 rows');
select tests.eq(tests.rows($$update public.car_makes set name = 'Hacked'$$)::text, '0', 'non-admin update of car_makes changes 0 rows');
select tests.eq(tests.rows($$update public.car_models set name = 'Hacked'$$)::text, '0', 'non-admin update of car_models changes 0 rows');
select tests.eq(tests.rows($$update public.product_images set alt = 'Hacked'$$)::text, '0', 'non-admin update of product_images changes 0 rows');
select tests.eq(tests.rows($$update public.product_fitments set note = 'Hacked'$$)::text, '0', 'non-admin update of product_fitments changes 0 rows');
select tests.eq(tests.rows($$update public.shop_settings set phone = '09999999999'$$)::text, '0', 'non-admin update of shop_settings changes 0 rows');
select tests.eq(tests.rows($$delete from public.products$$)::text, '0', 'non-admin delete of products removes 0 rows');
select tests.eq(tests.rows($$delete from public.categories$$)::text, '0', 'non-admin delete of categories removes 0 rows');
select tests.eq(tests.rows($$delete from public.product_images$$)::text, '0', 'non-admin delete of product_images removes 0 rows');
select tests.throws($$delete from public.admin_users$$, '42501', 'non-admin cannot delete admin_users');
select tests.throws($$update public.enquiry_taps set channel = 'call'$$, '42501', 'non-admin cannot update enquiry_taps');
select tests.throws($$delete from public.enquiry_taps$$, '42501', 'non-admin cannot delete enquiry_taps');
select tests.throws(format('truncate public.%I cascade', t), '42501', 'non-admin cannot TRUNCATE ' || t)
  from unnest(array['admin_users','categories','brands','car_makes','car_models','products','product_images','product_fitments','shop_settings','enquiry_taps']) t;
rollback;

begin;
select tests.as_user();
select tests.throws($$select public.duplicate_product('90000000-0000-0000-0000-000000000001')$$, '42501', 'non-admin cannot duplicate_product');
select tests.throws($$select public.reorder_product_images('90000000-0000-0000-0000-000000000001', array[]::uuid[])$$, '42501', 'non-admin cannot reorder_product_images');
select tests.throws($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', '[]'::jsonb)$$, '42501', 'non-admin cannot set_product_fitments');
select tests.throws($$select public.trash_product('90000000-0000-0000-0000-000000000001')$$, '42501', 'non-admin cannot trash_product');
select tests.throws($$select public.restore_product('90000000-0000-0000-0000-000000000006')$$, '42501', 'non-admin cannot restore_product');
select tests.throws('select public.storage_used_bytes()', '42501', 'non-admin cannot call storage_used_bytes');
select tests.throws('select * from public.purge_old_data()', '42501', 'non-admin cannot call purge_old_data');
select tests.throws($$select public.refresh_product_search('90000000-0000-0000-0000-000000000001')$$, '42501', 'non-admin cannot call refresh_product_search');
rollback;

begin;
select tests.as_user();
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, page_path) values ('call', '/x')$$)::text, '1', 'non-admin can log a tap');
select tests.throws($$insert into public.enquiry_taps (product_id, channel, page_path) values ('90000000-0000-0000-0000-000000000005', 'call', '/x')$$, '42501', 'non-admin tap with hidden product refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path, created_at) values ('call', '/x', now())$$, '42501', 'non-admin tap with created_at refused');
rollback;
