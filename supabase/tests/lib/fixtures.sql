-- Fixed catalogue used by most tests. Loaded once as superuser; tests that
-- change data do so inside begin; ... rollback;
-- Ids are readable: c0..=categories d0..=brands e0..=makes f0..=models
-- 90..=products 80..=images.

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'user@test.local');
insert into public.admin_users (user_id, display_name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Test Admin');

insert into public.categories (id, parent_id, name, is_visible) values
  ('c0000000-0000-0000-0000-000000000001', null, 'Brakes',      true),
  ('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Brake pads', true),
  ('c0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Brake discs', true),
  ('c0000000-0000-0000-0000-000000000004', null, 'Filters',     true),
  ('c0000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000004', 'Oil filters', true),
  ('c0000000-0000-0000-0000-000000000006', null, 'Hidden parent', false),
  ('c0000000-0000-0000-0000-000000000007', 'c0000000-0000-0000-0000-000000000006', 'Sub of hidden', true),
  ('c0000000-0000-0000-0000-000000000008', null, 'Lighting',    true),
  ('c0000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000008', 'Hidden bulbs', false),
  ('c0000000-0000-0000-0000-00000000000a', null, 'Accessories', true);

insert into public.brands (id, name, is_oem) values
  ('d0000000-0000-0000-0000-000000000001', 'Bosch', false),
  ('d0000000-0000-0000-0000-000000000002', 'Genuine (OEM)', true),
  ('d0000000-0000-0000-0000-000000000003', 'Minda', false);

insert into public.car_makes (id, name) values
  ('e0000000-0000-0000-0000-000000000001', 'Maruti Suzuki'),
  ('e0000000-0000-0000-0000-000000000002', 'Hyundai');
insert into public.car_models (id, make_id, name, year_from, year_to) values
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Swift',  2005, null),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'Baleno', 2015, null),
  ('f0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', 'Creta',  2015, null);

-- Products P01..P10, inserted in this order so codes are RM1001..RM1010.
--  01 live (featured, Bosch, pads, fits Swift 2011-2017)   02 live (Minda, discs, fits all Maruti)
--  03 live (Genuine, oil filters, fits Creta)              04 live universal accessory, no brand
--  05 hidden   06 deleted   07 no photo   08 in sub of hidden parent
--  09 in hidden subcategory   10 in hidden top-level category
insert into public.products (id, name, category_id, brand_id, part_number, alt_part_numbers, description, stock, is_universal, is_featured, featured_order, is_visible, deleted_at) values
 ('90000000-0000-0000-0000-000000000001', 'Front Brake Pad Set', 'c0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', '55810-M68K00', array['SDP-1234'], 'SAMPLE', 'in_stock', false, true, 1, true, null),
 ('90000000-0000-0000-0000-000000000002', 'Brake Disc Rotor',     'c0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', 'BD 7788', '{}', null, 'on_order', false, false, 0, true, null),
 ('90000000-0000-0000-0000-000000000003', 'Oil Filter',           'c0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000002', 'OF-100', '{}', null, 'in_stock', false, false, 0, true, null),
 ('90000000-0000-0000-0000-000000000004', 'Universal Seat Cover', 'c0000000-0000-0000-0000-00000000000a', null, null, '{}', null, 'in_stock', true, false, 0, true, null),
 ('90000000-0000-0000-0000-000000000005', 'Hidden Product',       'c0000000-0000-0000-0000-000000000002', null, 'HID-1', '{}', null, 'in_stock', false, false, 0, false, null),
 ('90000000-0000-0000-0000-000000000006', 'Deleted Product',      'c0000000-0000-0000-0000-000000000002', null, 'DEL-1', '{}', null, 'in_stock', false, false, 0, true, now()),
 ('90000000-0000-0000-0000-000000000007', 'No Photo Product',     'c0000000-0000-0000-0000-000000000002', null, 'NOP-1', '{}', null, 'in_stock', false, false, 0, true, null),
 ('90000000-0000-0000-0000-000000000008', 'Product In Hidden Parent', 'c0000000-0000-0000-0000-000000000007', null, 'HPC-1', '{}', null, 'in_stock', false, false, 0, true, null),
 ('90000000-0000-0000-0000-000000000009', 'Product In Hidden Sub',    'c0000000-0000-0000-0000-000000000009', null, 'HSC-1', '{}', null, 'in_stock', false, false, 0, true, null),
 ('90000000-0000-0000-0000-00000000000a', 'Product In Hidden Category','c0000000-0000-0000-0000-000000000006', null, 'HCT-1', '{}', null, 'in_stock', false, false, 0, true, null);

-- One photo each (bytes 1000), except product 07.
insert into public.product_images (id, product_id, path_full, path_thumb, width, height, bytes)
select ('80000000-0000-0000-0000-0000000000' || right(p.id::text, 2))::uuid, p.id,
       'products/' || p.id || '/img-1200.webp', 'products/' || p.id || '/img-400.webp', 1200, 1200, 1000
  from public.products p
 where p.id <> '90000000-0000-0000-0000-000000000007';

-- Fitments: 01 Swift 2011-2017, 02 all Maruti, 03 Creta; every non-live product fits all Maruti.
insert into public.product_fitments (product_id, make_id, model_id, year_from, year_to, note) values
 ('90000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 2011, 2017, 'Petrol only'),
 ('90000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', null, null, null),
 ('90000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-000000000008', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000001', null, null, null, null),
 ('90000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', null, null, null, null);

-- Test fixtures only touch rows above; the stand-in row of shop_settings already exists (id 1).
