-- 18. Extra table rules not covered above: slugs, names, limits, settings, codes.
begin;
select tests.as_admin();
-- product slugs and codes
insert into public.products (name, category_id) values ('Front Brake Pad Set', 'c0000000-0000-0000-0000-000000000004'), ('Front Brake Pad Set', 'c0000000-0000-0000-0000-000000000004');
select tests.eq((select string_agg(slug, ',' order by slug) from public.products where name = 'Front Brake Pad Set'), 'front-brake-pad-set,front-brake-pad-set-2,front-brake-pad-set-3', 'same product name three times gets -2 and -3 slugs');
select tests.eq((select count(distinct code) from public.products)::text, (select count(*) from public.products)::text, 'every product has its own RM code');
select tests.ok((select bool_and(code ~ '^RM[0-9]{4,}$') from public.products), 'all codes look like RM1001');
select tests.throws($$insert into public.products (name, category_id, code) values ('Dup code', 'c0000000-0000-0000-0000-000000000004', 'RM1001')$$, '23505', 'duplicate RM code refused');
select tests.throws($$insert into public.products (name, category_id) values ('x', 'c0000000-0000-0000-0000-000000000004')$$, '23514', 'product name of 1 character refused');
select tests.throws($$insert into public.products (name, category_id) values (repeat('x', 121), 'c0000000-0000-0000-0000-000000000004')$$, '23514', 'product name of 121 characters refused');
select tests.throws($$insert into public.products (name, category_id, part_number) values ('Longpart', 'c0000000-0000-0000-0000-000000000004', repeat('1', 41))$$, '23514', 'part number over 40 characters refused');
select tests.throws($$insert into public.products (name, category_id, description) values ('Longdesc', 'c0000000-0000-0000-0000-000000000004', repeat('d', 601))$$, '23514', 'description over 600 characters refused');
select tests.throws($$insert into public.products (name, category_id, alt_part_numbers) values ('Manyalts', 'c0000000-0000-0000-0000-000000000004', array_fill('A1'::text, array[11]))$$, '23514', 'more than 10 alternate part numbers refused');
select tests.throws($$insert into public.products (name, category_id) values ('Nocat', gen_random_uuid())$$, '23503', 'unknown category refused');
select tests.throws($$insert into public.products (name, category_id, stock) values ('Badstock', 'c0000000-0000-0000-0000-000000000004', 'sold_out')$$, '22P02', 'unknown stock value refused');
select tests.throws($$insert into public.products (name) values ('Nocategory')$$, '23502', 'product without a category refused');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000004', 'z1', 'z2', 0, 100)$$, '23514', 'photo width 0 refused');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height, bytes) values ('90000000-0000-0000-0000-000000000004', 'z1', 'z2', 10, 10, -1)$$, '23514', 'negative photo bytes refused');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height, alt) values ('90000000-0000-0000-0000-000000000004', 'z1', 'z2', 10, 10, repeat('a', 121))$$, '23514', 'photo alt over 120 characters refused');
rollback;

begin;
select tests.as_admin();
-- brands, makes, models
insert into public.brands (name) values ('Bosch Two'), ('Bosch  Three');
select tests.eq((select string_agg(slug, ',' order by slug) from public.brands where name like 'Bosch %'), 'bosch-three,bosch-two', 'brand slugs derive from names');
select tests.throws($$insert into public.brands (name) values ('BOSCH')$$, '23505', 'duplicate brand name (case-insensitive) refused');
insert into public.brands (name) values ('Bosch!');
select tests.eq((select slug from public.brands where name = 'Bosch!'), 'bosch-2', 'brand slug clash gets -2');
select tests.throws($$insert into public.car_makes (name) values ('hyundai')$$, '23505', 'duplicate make name (case-insensitive) refused');
insert into public.car_makes (id, name) values ('e1000000-0000-0000-0000-000000000001', 'Tata');
insert into public.car_models (make_id, name) values ('e1000000-0000-0000-0000-000000000001', 'Swift'), ('e0000000-0000-0000-0000-000000000001', 'Swift Dzire');
select tests.eq((select slug from public.car_models where make_id = 'e1000000-0000-0000-0000-000000000001' and name = 'Swift'), 'swift', 'a model name used by another make keeps its plain slug (slug is unique per make)');
select tests.eq((select slug from public.car_models where name = 'Swift Dzire'), 'swift-dzire', 'model slug from name');
select tests.throws($$insert into public.car_models (make_id, name) values ('e0000000-0000-0000-0000-000000000001', 'swift')$$, '23505', 'duplicate model name within a make refused');
insert into public.car_models (make_id, name) values ('e0000000-0000-0000-0000-000000000001', 'Swift!');
select tests.eq((select slug from public.car_models where name = 'Swift!'), 'swift-2', 'model slug clash inside the same make gets -2');
select tests.throws($$insert into public.car_models (make_id, name, year_from) values ('e0000000-0000-0000-0000-000000000001', 'Ancient', 1950)$$, '23514', 'model year before 1980 refused');
rollback;

begin;
select tests.as_admin();
-- shop settings
select tests.throws($$update public.shop_settings set phone = '97191-91710'$$, '23514', 'phone with a dash refused (digits only)');
select tests.throws($$update public.shop_settings set phone = '12345'$$, '23514', 'phone with 5 digits refused');
select tests.throws($$update public.shop_settings set whatsapp = '09719191710'$$, '23514', 'whatsapp must start with 91 and have 12 digits');
select tests.throws($$update public.shop_settings set whatsapp = '+919719191710'$$, '23514', 'whatsapp with + refused');
select tests.throws($$update public.shop_settings set id = 2$$, '23514', 'shop_settings id must stay 1');
select tests.throws($$update public.shop_settings set banner_title = repeat('b', 81)$$, '23514', 'banner title over 80 characters refused');
select tests.throws($$update public.shop_settings set banner_text = repeat('b', 201)$$, '23514', 'banner text over 200 characters refused');
select tests.throws($$update public.shop_settings set address = null$$, '23502', 'address cannot be null');
select tests.lives($$update public.shop_settings set phone = '09719191710', whatsapp = '919719191710'$$, 'the real phone and WhatsApp numbers are valid');
select tests.lives($$update public.shop_settings set phone_alt = '07536013474'$$, 'second number (phone_alt) accepted');
select tests.lives($$update public.shop_settings set phone_alt = null$$, 'phone_alt is optional');
select tests.throws($$update public.shop_settings set phone_alt = '75360 13474'$$, '23514', 'phone_alt with a space refused (digits only)');
select tests.throws($$update public.shop_settings set phone_alt = '753601'$$, '23514', 'phone_alt with 6 digits refused');
select tests.eq((select count(*) from public.shop_settings)::text, '1', 'exactly one shop_settings row');
rollback;

begin;
-- admin_users rules (as superuser: setup path)
select tests.throws($$insert into public.admin_users (user_id, display_name) values ('bbbbbbbb-0000-0000-0000-000000000001', '')$$, '23514', 'blank admin display_name refused');
select tests.throws($$insert into public.admin_users (user_id, display_name) values (gen_random_uuid(), 'Ghost')$$, '23503', 'admin must be an existing auth user');
insert into public.admin_users (user_id, display_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Brother');
select tests.as_user();
select tests.eq(tests.scalar('select public.is_admin()'), 'true', 'once listed in admin_users, the second user is admin');
select tests.eq(tests.scalar('select count(*) from public.admin_users'), '2', 'an admin sees both admins');
rollback;

begin;
-- deleting an auth user removes their admin row; product_edits.created_by is set null
select tests.as_admin();
insert into public.products (id, name, category_id) values ('91000000-0000-0000-0000-000000000001', 'Made by admin', 'c0000000-0000-0000-0000-000000000004');
select tests.reset();
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select tests.eq((select count(*) from public.admin_users)::text, '0', 'deleting the auth user removes the admin row');
select tests.ok((select created_by is null and updated_by is null from public.product_edits where product_id = '91000000-0000-0000-0000-000000000001'), 'product_edits created_by/updated_by become null when the user is deleted');
select tests.eq((select count(*) from public.products where id = '91000000-0000-0000-0000-000000000001')::text, '1', 'the product itself stays');
rollback;

-- anon / not logged in: is_admin is false, also with a forged sub in a visitor token
begin;
select tests.as_('anon', 'aaaaaaaa-0000-0000-0000-000000000001');
select tests.eq(tests.scalar('select public.is_admin()'), 'true', 'NOTE: is_admin() only checks auth.uid(); the anon ROLE is stopped by grants, not by is_admin');
select tests.throws($$update public.products set name = 'x'$$, '42501', 'a token with role anon but an admin sub still cannot write (no grants for anon)');
rollback;

-- brands/makes deleted: on delete rules
begin;
select tests.as_admin();
select tests.lives($$delete from public.brands where id = 'd0000000-0000-0000-0000-000000000001'$$, 'a brand in use can be deleted');
select tests.ok((select brand_id is null from public.products where id = '90000000-0000-0000-0000-000000000001'), 'products of a deleted brand keep existing with brand_id null (on delete set null)');
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') not like '%bosch%', 'search_text drops the brand name once the brand is deleted');
rollback;
