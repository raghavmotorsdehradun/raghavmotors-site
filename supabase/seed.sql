-- =====================================================================
-- Raghav Motors catalogue: seed data.
-- Load with: psql -f supabase/seed.sql   (as the postgres superuser, after
-- the migrations). Safe to run more than once.
--
-- PART 1 is REAL shop facts: keep at launch.
-- PART 2 is SAMPLE data: placeholders only, wipe before launch. The wipe
-- statement is at the very end of this file.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PART 1: REAL SHOP FACTS (keep at launch)
-- Banner fields are left null: not known.
-- ---------------------------------------------------------------------
insert into public.shop_settings (
  id, shop_name, phone, phone_alt, whatsapp, address, hours_text, supply_note,
  stock_label_in, stock_label_order, whatsapp_template,
  map_url, google_profile_url, instagram_url, facebook_url
) values (
  1,
  'Raghav Motors',
  '09719191710',
  '07536013474',   -- second number (owner, review round 2); calls only
  '919719191710',
  '87 Rajpur Road, Dilaram Bazaar, opposite Pantaloons Showroom, Dehradun, Uttarakhand 248001',
  'Open 10 AM to 8 PM, all 7 days',
  'Parts supplied 24x7 on call or WhatsApp',
  'In stock',
  'Available on order',
  'Hi Raghav Motors, I''m interested in {name} (Part no. {part_number}, code {code}) for my {car}. {link}',
  -- Links given by the owner on 28 Nov 2026 (map link updated in review round 2).
  'https://maps.app.goo.gl/DxaD2XCvkRdXesK8A',
  'https://share.google/Of6qn0ZFUJcKalFS8',
  'https://www.instagram.com/raghav_motors/',
  'https://www.facebook.com/Raghavmotors1/'
)
on conflict (id) do update set
  shop_name         = excluded.shop_name,
  phone             = excluded.phone,
  phone_alt         = excluded.phone_alt,
  whatsapp          = excluded.whatsapp,
  address           = excluded.address,
  hours_text        = excluded.hours_text,
  supply_note       = excluded.supply_note,
  stock_label_in    = excluded.stock_label_in,
  stock_label_order = excluded.stock_label_order,
  whatsapp_template = excluded.whatsapp_template,
  map_url            = excluded.map_url,
  google_profile_url = excluded.google_profile_url,
  instagram_url      = excluded.instagram_url,
  facebook_url       = excluded.facebook_url;

-- =====================================================================
-- SAMPLE DATA: placeholders only, wipe before launch (statement below)
-- =====================================================================
-- Everything below is invented for design and testing. Names, brands, part
-- numbers and fitments are NOT real stock and imply no partnership. Part
-- numbers are plainly fake on purpose: SAMPLE-PN-0NN, alternates SAMPLE-ALT-0NN-k.
-- Fixed UUIDs keep supabase/sample-data.json and test fixtures stable.
-- Re-running is harmless: rows that already exist are skipped.
-- No prices anywhere. No enquiry_taps rows.
-- =====================================================================

-- SAMPLE: categories (parents first)
insert into public.categories (id, parent_id, name, description, sort_order, is_visible, created_at, updated_at) values
  ('c0000000-0000-4000-8000-000000000001', null, 'Brakes', 'Pads, discs and related brake parts', 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000004', null, 'Filters', 'Oil, air and cabin filters', 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000008', null, 'Lighting', 'Headlamps and bulbs', 3, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000012', null, 'Suspension', 'Shock absorbers and linkages', 4, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000015', null, 'Electrical', 'Batteries, plugs and wiring', 5, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000018', null, 'Accessories', 'Mats, covers and everyday extras', 6, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000021', null, 'Seasonal', null, 7, false, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00')
on conflict do nothing;

insert into public.categories (id, parent_id, name, description, sort_order, is_visible, created_at, updated_at) values
  ('c0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Brake pads', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Brake discs', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  -- visible but EMPTY subcategory (no products), for the "nothing here yet" state
  ('c0000000-0000-4000-8000-000000000023', 'c0000000-0000-4000-8000-000000000001', 'Brake fluid', null, 3, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000004', 'Oil filters', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000004', 'Air filters', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000004', 'Cabin filters', null, 3, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000008', 'Headlamps', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000008', 'Bulbs', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000008', 'Fog lamps', null, 3, false, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000013', 'c0000000-0000-4000-8000-000000000012', 'Shock absorbers', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000014', 'c0000000-0000-4000-8000-000000000012', 'Stabiliser links and bushes', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000016', 'c0000000-0000-4000-8000-000000000015', 'Batteries', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000017', 'c0000000-0000-4000-8000-000000000015', 'Spark plugs', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000019', 'c0000000-0000-4000-8000-000000000018', 'Floor mats', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000020', 'c0000000-0000-4000-8000-000000000018', 'Seat and body covers', null, 2, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('c0000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000021', 'Winter care', null, 1, true, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00')
on conflict do nothing;

-- SAMPLE: parts brands (names only, no partnership implied)
insert into public.brands (id, name, is_oem, sort_order, created_at, updated_at) values
  ('b0000000-0000-4000-8000-000000000001', 'Bosch', false, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000002', 'Minda', false, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000003', 'Valeo', false, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000004', 'Mann-Filter', false, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000005', 'Exide', false, 5, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000006', 'NGK', false, 6, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000007', 'Gabriel', false, 7, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('b0000000-0000-4000-8000-000000000008', 'Genuine (OEM)', true, 8, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00')
on conflict do nothing;

-- SAMPLE: car makes
insert into public.car_makes (id, name, show_on_home, sort_order, created_at, updated_at) values
  ('a0000000-0000-4000-8000-000000000001', 'Maruti Suzuki', true, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000002', 'Hyundai', true, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000003', 'Tata', true, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000004', 'Mahindra', true, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000005', 'Honda', false, 5, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000006', 'Toyota', true, 6, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('a0000000-0000-4000-8000-000000000007', 'Kia', false, 7, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00')
on conflict do nothing;

-- SAMPLE: car models (year_to null = still made)
insert into public.car_models (id, make_id, name, year_from, year_to, sort_order, created_at, updated_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Swift', 2005, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Baleno', 2015, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Dzire', 2008, null, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'WagonR', 1999, null, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'Brezza', 2016, null, 5, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000002', 'i20', 2008, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000002', 'Creta', 2015, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000002', 'Venue', 2019, null, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000002', 'Grand i10', 2013, null, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000010', 'a0000000-0000-4000-8000-000000000002', 'Verna', 2006, null, 5, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000003', 'Nexon', 2017, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000003', 'Tiago', 2016, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000003', 'Harrier', 2019, null, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000014', 'a0000000-0000-4000-8000-000000000003', 'Punch', 2021, null, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000004', 'Scorpio', 2002, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000016', 'a0000000-0000-4000-8000-000000000004', 'Thar', 2010, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000017', 'a0000000-0000-4000-8000-000000000004', 'XUV700', 2021, null, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000018', 'a0000000-0000-4000-8000-000000000004', 'Bolero', 2000, null, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000019', 'a0000000-0000-4000-8000-000000000005', 'City', 1998, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000020', 'a0000000-0000-4000-8000-000000000005', 'Amaze', 2013, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000005', 'Jazz', 2009, 2020, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000006', 'Innova Crysta', 2016, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000023', 'a0000000-0000-4000-8000-000000000006', 'Fortuner', 2009, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000024', 'a0000000-0000-4000-8000-000000000006', 'Etios', 2010, 2020, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000025', 'a0000000-0000-4000-8000-000000000006', 'Glanza', 2019, null, 4, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000026', 'a0000000-0000-4000-8000-000000000007', 'Seltos', 2019, null, 1, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000027', 'a0000000-0000-4000-8000-000000000007', 'Sonet', 2020, null, 2, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00'),
  ('d0000000-0000-4000-8000-000000000028', 'a0000000-0000-4000-8000-000000000007', 'Carens', 2022, null, 3, '2026-11-28 10:00:00+00', '2026-11-28 10:00:00+00')
on conflict do nothing;

-- SAMPLE: products. Codes are set explicitly (RM1000 + ord), so they never
-- depend on the sequence: RM1001..RM1031, plus RM1099 for the long-name
-- edge case. The sequence is moved past the highest code afterwards.
-- Triggers fill slug and search text.
-- Missing part number, universal fit, hidden and photo-less rows are on purpose.
insert into public.products (id, code, name, category_id, brand_id, part_number, alt_part_numbers, description, stock, is_universal, is_featured, featured_order, is_visible, created_at, updated_at)
select v.id, 'RM' || (1000 + v.ord), v.name, v.category_id, v.brand_id, v.part_number, v.alt_part_numbers, v.description, v.stock, v.is_universal, v.is_featured, v.featured_order, v.is_visible, v.created_at, v.updated_at
from (values
  ('e0000000-0000-4000-8000-000000000001'::uuid, 'Front brake pad set', 'c0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid, 'SAMPLE-PN-001', array['SAMPLE-ALT-001-1']::text[], 'Front disc brake pads, set of 4. Low dust, low noise.', 'in_stock'::public.stock_status, false, true, 1, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 1),
  ('e0000000-0000-4000-8000-000000000002'::uuid, 'Rear brake pad set', 'c0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-002', '{}'::text[], 'Rear disc brake pads, set of 4.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 2),
  ('e0000000-0000-4000-8000-000000000003'::uuid, 'Front brake pad set, ceramic', 'c0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000003'::uuid, 'SAMPLE-PN-003', array['SAMPLE-ALT-003-1']::text[], 'Ceramic compound front pads for quiet daily driving.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 3),
  ('e0000000-0000-4000-8000-000000000004'::uuid, 'Genuine front brake pads', 'c0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000008'::uuid, 'SAMPLE-PN-004', array['SAMPLE-ALT-004-1']::text[], 'Original-spec front pads in the maker''s box.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 4),
  ('e0000000-0000-4000-8000-000000000005'::uuid, 'Front brake disc, vented', 'c0000000-0000-4000-8000-000000000003'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid, 'SAMPLE-PN-005', '{}'::text[], 'Vented front brake disc, sold each.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 5),
  ('e0000000-0000-4000-8000-000000000006'::uuid, 'Rear brake disc, solid', 'c0000000-0000-4000-8000-000000000003'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-006', '{}'::text[], 'Solid rear brake disc, sold each.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 6),
  ('e0000000-0000-4000-8000-000000000007'::uuid, 'Engine oil filter, spin-on', 'c0000000-0000-4000-8000-000000000005'::uuid, 'b0000000-0000-4000-8000-000000000004'::uuid, 'SAMPLE-PN-007', array['SAMPLE-ALT-007-1']::text[], 'Spin-on oil filter with anti-drain valve.', 'in_stock'::public.stock_status, false, true, 2, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 7),
  ('e0000000-0000-4000-8000-000000000008'::uuid, 'Oil filter cartridge', 'c0000000-0000-4000-8000-000000000005'::uuid, 'b0000000-0000-4000-8000-000000000008'::uuid, 'SAMPLE-PN-008', '{}'::text[], 'Cartridge element for cars with a housing-type filter.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 8),
  ('e0000000-0000-4000-8000-000000000009'::uuid, 'Air filter element, panel', 'c0000000-0000-4000-8000-000000000006'::uuid, 'b0000000-0000-4000-8000-000000000004'::uuid, 'SAMPLE-PN-009', array['SAMPLE-ALT-009-1']::text[], 'Panel air filter element.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 9),
  ('e0000000-0000-4000-8000-000000000010'::uuid, 'Air filter element, round', 'c0000000-0000-4000-8000-000000000006'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-010', '{}'::text[], 'Round air filter element.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 10),
  ('e0000000-0000-4000-8000-000000000011'::uuid, 'Cabin filter, carbon', 'c0000000-0000-4000-8000-000000000007'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid, 'SAMPLE-PN-011', '{}'::text[], 'Activated carbon cabin filter, helps with dust and odours.', 'in_stock'::public.stock_status, false, true, 3, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 11),
  ('e0000000-0000-4000-8000-000000000012'::uuid, 'Cabin filter, standard', 'c0000000-0000-4000-8000-000000000007'::uuid, 'b0000000-0000-4000-8000-000000000003'::uuid, 'SAMPLE-PN-012', '{}'::text[], 'Standard particle cabin filter.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 12),
  ('e0000000-0000-4000-8000-000000000013'::uuid, 'Headlamp assembly, left', 'c0000000-0000-4000-8000-000000000009'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-013', '{}'::text[], 'Left headlamp assembly with bulb holders.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 13),
  ('e0000000-0000-4000-8000-000000000014'::uuid, 'Headlamp assembly, right', 'c0000000-0000-4000-8000-000000000009'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-014', '{}'::text[], 'Right headlamp assembly with bulb holders.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 14),
  ('e0000000-0000-4000-8000-000000000015'::uuid, 'Halogen bulb H4, 12 V', 'c0000000-0000-4000-8000-000000000010'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid, 'SAMPLE-PN-015', array['SAMPLE-ALT-015-1']::text[], 'Twin-filament H4 headlamp bulb, 12 V 60/55 W.', 'in_stock'::public.stock_status, false, true, 4, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 15),
  ('e0000000-0000-4000-8000-000000000016'::uuid, 'Halogen bulb H7, 12 V', 'c0000000-0000-4000-8000-000000000010'::uuid, 'b0000000-0000-4000-8000-000000000003'::uuid, 'SAMPLE-PN-016', '{}'::text[], 'H7 headlamp bulb, 12 V 55 W.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 16),
  ('e0000000-0000-4000-8000-000000000017'::uuid, 'Fog lamp kit, pair', 'c0000000-0000-4000-8000-000000000011'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-017', '{}'::text[], 'Pair of fog lamps with switch (hidden category sample).', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 17),
  ('e0000000-0000-4000-8000-000000000018'::uuid, 'Front shock absorber', 'c0000000-0000-4000-8000-000000000013'::uuid, 'b0000000-0000-4000-8000-000000000007'::uuid, 'SAMPLE-PN-018', array['SAMPLE-ALT-018-1']::text[], 'Gas-charged front shock absorber, sold each.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 18),
  ('e0000000-0000-4000-8000-000000000019'::uuid, 'Rear shock absorber', 'c0000000-0000-4000-8000-000000000013'::uuid, 'b0000000-0000-4000-8000-000000000007'::uuid, 'SAMPLE-PN-019', '{}'::text[], 'Gas-charged rear shock absorber, sold each.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 19),
  ('e0000000-0000-4000-8000-000000000020'::uuid, 'Stabiliser link', 'c0000000-0000-4000-8000-000000000014'::uuid, 'b0000000-0000-4000-8000-000000000002'::uuid, 'SAMPLE-PN-020', array['SAMPLE-ALT-020-1']::text[], 'Front stabiliser (anti-roll bar) link, sold each.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 20),
  ('e0000000-0000-4000-8000-000000000021'::uuid, 'Suspension bush kit', 'c0000000-0000-4000-8000-000000000014'::uuid, 'b0000000-0000-4000-8000-000000000008'::uuid, 'SAMPLE-PN-021', '{}'::text[], 'Lower arm bush kit.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 21),
  ('e0000000-0000-4000-8000-000000000022'::uuid, 'Car battery 12 V 35 Ah', 'c0000000-0000-4000-8000-000000000016'::uuid, 'b0000000-0000-4000-8000-000000000005'::uuid, 'SAMPLE-PN-022', '{}'::text[], '12 V 35 Ah maintenance-free battery.', 'in_stock'::public.stock_status, false, true, 5, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 22),
  ('e0000000-0000-4000-8000-000000000023'::uuid, 'Car battery 12 V 45 Ah', 'c0000000-0000-4000-8000-000000000016'::uuid, 'b0000000-0000-4000-8000-000000000005'::uuid, 'SAMPLE-PN-023', '{}'::text[], '12 V 45 Ah maintenance-free battery.', 'on_order'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 23),
  ('e0000000-0000-4000-8000-000000000024'::uuid, 'Spark plug, iridium', 'c0000000-0000-4000-8000-000000000017'::uuid, 'b0000000-0000-4000-8000-000000000006'::uuid, 'SAMPLE-PN-024', array['SAMPLE-ALT-024-1']::text[], 'Iridium spark plug, sold each.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 24),
  ('e0000000-0000-4000-8000-000000000025'::uuid, 'Spark plug, standard', 'c0000000-0000-4000-8000-000000000017'::uuid, 'b0000000-0000-4000-8000-000000000006'::uuid, 'SAMPLE-PN-025', array['SAMPLE-ALT-025-1']::text[], 'Standard copper-core spark plug, sold each.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 25),
  ('e0000000-0000-4000-8000-000000000026'::uuid, 'Universal rubber floor mat set', 'c0000000-0000-4000-8000-000000000019'::uuid, null::uuid, null, '{}'::text[], 'Five-piece rubber mat set that can be trimmed to fit most hatchbacks and sedans.', 'in_stock'::public.stock_status, true, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 26),
  ('e0000000-0000-4000-8000-000000000027'::uuid, 'Universal fabric seat cover set', 'c0000000-0000-4000-8000-000000000020'::uuid, null::uuid, 'SAMPLE-PN-027', '{}'::text[], 'Full set of seat covers, universal fit.', 'on_order'::public.stock_status, true, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 27),
  ('e0000000-0000-4000-8000-000000000028'::uuid, 'Universal car body cover', 'c0000000-0000-4000-8000-000000000020'::uuid, null::uuid, 'SAMPLE-PN-028', '{}'::text[], 'Water-resistant dust cover for hatchbacks and sedans.', 'in_stock'::public.stock_status, true, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 28),
  ('e0000000-0000-4000-8000-000000000029'::uuid, 'Windscreen ice scraper', 'c0000000-0000-4000-8000-000000000022'::uuid, null::uuid, null, '{}'::text[], 'Hand scraper for frosted windscreens (product in a hidden category).', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 29),
  ('e0000000-0000-4000-8000-000000000030'::uuid, 'Discontinued sample clutch cable', 'c0000000-0000-4000-8000-000000000012'::uuid, null::uuid, 'SAMPLE-PN-030', '{}'::text[], 'Hidden product sample: not shown to visitors.', 'in_stock'::public.stock_status, false, false, 0, false, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 30),
  ('e0000000-0000-4000-8000-000000000031'::uuid, 'New arrival, photo to come', 'c0000000-0000-4000-8000-000000000010'::uuid, 'b0000000-0000-4000-8000-000000000003'::uuid, 'SAMPLE-PN-031', '{}'::text[], 'Product with no photo yet: stays off the site until a photo is added.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 31),
  -- Edge case for layouts: long name, 40-character part number, 10 fitment rows.
  ('e0000000-0000-4000-8000-000000000032'::uuid, 'Front brake pad set with wear sensor and fitting kit, low-dust ceramic compound, for hatchbacks and sedans', 'c0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000003'::uuid, 'SAMPLE-PN-099-LONG-REFERENCE-0000000000', array['SAMPLE-ALT-099-1', 'SAMPLE-ALT-099-2']::text[], 'Sample with a long name and many fitments, to check that cards, the product page and the WhatsApp message cope with long text.', 'in_stock'::public.stock_status, false, false, 0, true, '2026-11-28 10:00:00+00'::timestamptz, '2026-11-28 10:00:00+00'::timestamptz, 99)
) as v (id, name, category_id, brand_id, part_number, alt_part_numbers, description, stock, is_universal, is_featured, featured_order, is_visible, created_at, updated_at, ord)
where not exists (select 1 from public.products x where x.id = v.id)
order by v.ord;

-- New products made in a preview continue after the highest sample code.
select setval('public.product_code_seq',
              greatest((select last_value from public.product_code_seq),
                       (select max(substr(code, 3)::int) from public.products where code ~ '^RM[0-9]+$')));

-- SAMPLE: photos (files do not exist; the local backend serves a placeholder for products/*).
-- The last product has none on purpose (needs_photo).
insert into public.product_images (id, product_id, path_full, path_thumb, width, height, bytes, alt, sort_order, created_at) values
  ('f0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'products/e0000000-0000-4000-8000-000000000001/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000001/sample-1-400.webp', 1200, 1200, 122400, 'Sample photo of front brake pad set', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'products/e0000000-0000-4000-8000-000000000001/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000001/sample-2-400.webp', 1200, 1200, 124800, 'Sample photo of front brake pad set', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000001', 'products/e0000000-0000-4000-8000-000000000001/sample-3-1200.webp', 'products/e0000000-0000-4000-8000-000000000001/sample-3-400.webp', 1200, 1200, 127200, 'Sample photo of front brake pad set', 2, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002', 'products/e0000000-0000-4000-8000-000000000002/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000002/sample-1-400.webp', 1200, 1200, 125100, 'Sample photo of rear brake pad set', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000003', 'products/e0000000-0000-4000-8000-000000000003/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000003/sample-1-400.webp', 1200, 1200, 126000, 'Sample photo of front brake pad set, ceramic', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000004', 'products/e0000000-0000-4000-8000-000000000004/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000004/sample-1-400.webp', 1200, 1200, 126900, 'Sample photo of genuine front brake pads', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000004', 'products/e0000000-0000-4000-8000-000000000004/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000004/sample-2-400.webp', 1200, 1200, 123000, 'Sample photo of genuine front brake pads', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000005', 'products/e0000000-0000-4000-8000-000000000005/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000005/sample-1-400.webp', 1200, 1200, 122400, 'Sample photo of front brake disc, vented', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000009', 'e0000000-0000-4000-8000-000000000005', 'products/e0000000-0000-4000-8000-000000000005/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000005/sample-2-400.webp', 1200, 1200, 124800, 'Sample photo of front brake disc, vented', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000010', 'e0000000-0000-4000-8000-000000000006', 'products/e0000000-0000-4000-8000-000000000006/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000006/sample-1-400.webp', 1200, 1200, 124200, 'Sample photo of rear brake disc, solid', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000007', 'products/e0000000-0000-4000-8000-000000000007/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000007/sample-1-400.webp', 1200, 1200, 125100, 'Sample photo of engine oil filter, spin-on', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000012', 'e0000000-0000-4000-8000-000000000008', 'products/e0000000-0000-4000-8000-000000000008/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000008/sample-1-400.webp', 1200, 1200, 126000, 'Sample photo of oil filter cartridge', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000013', 'e0000000-0000-4000-8000-000000000009', 'products/e0000000-0000-4000-8000-000000000009/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000009/sample-1-400.webp', 1200, 1200, 126900, 'Sample photo of air filter element, panel', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000014', 'e0000000-0000-4000-8000-000000000009', 'products/e0000000-0000-4000-8000-000000000009/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000009/sample-2-400.webp', 1200, 1200, 123000, 'Sample photo of air filter element, panel', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000015', 'e0000000-0000-4000-8000-000000000010', 'products/e0000000-0000-4000-8000-000000000010/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000010/sample-1-400.webp', 1200, 1200, 122400, 'Sample photo of air filter element, round', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000016', 'e0000000-0000-4000-8000-000000000011', 'products/e0000000-0000-4000-8000-000000000011/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000011/sample-1-400.webp', 1200, 1200, 123300, 'Sample photo of cabin filter, carbon', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000017', 'e0000000-0000-4000-8000-000000000012', 'products/e0000000-0000-4000-8000-000000000012/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000012/sample-1-400.webp', 1200, 1200, 124200, 'Sample photo of cabin filter, standard', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000018', 'e0000000-0000-4000-8000-000000000013', 'products/e0000000-0000-4000-8000-000000000013/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000013/sample-1-400.webp', 1200, 1200, 125100, 'Sample photo of headlamp assembly, left', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000019', 'e0000000-0000-4000-8000-000000000014', 'products/e0000000-0000-4000-8000-000000000014/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000014/sample-1-400.webp', 1200, 1200, 126000, 'Sample photo of headlamp assembly, right', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000020', 'e0000000-0000-4000-8000-000000000015', 'products/e0000000-0000-4000-8000-000000000015/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000015/sample-1-400.webp', 1200, 1200, 126900, 'Sample photo of halogen bulb h4, 12 v', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000021', 'e0000000-0000-4000-8000-000000000016', 'products/e0000000-0000-4000-8000-000000000016/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000016/sample-1-400.webp', 1200, 1200, 121500, 'Sample photo of halogen bulb h7, 12 v', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000022', 'e0000000-0000-4000-8000-000000000017', 'products/e0000000-0000-4000-8000-000000000017/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000017/sample-1-400.webp', 1200, 1200, 122400, 'Sample photo of fog lamp kit, pair', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000023', 'e0000000-0000-4000-8000-000000000018', 'products/e0000000-0000-4000-8000-000000000018/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000018/sample-1-400.webp', 1200, 1200, 123300, 'Sample photo of front shock absorber', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000024', 'e0000000-0000-4000-8000-000000000018', 'products/e0000000-0000-4000-8000-000000000018/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000018/sample-2-400.webp', 1200, 1200, 125700, 'Sample photo of front shock absorber', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000025', 'e0000000-0000-4000-8000-000000000019', 'products/e0000000-0000-4000-8000-000000000019/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000019/sample-1-400.webp', 1200, 1200, 125100, 'Sample photo of rear shock absorber', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000026', 'e0000000-0000-4000-8000-000000000020', 'products/e0000000-0000-4000-8000-000000000020/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000020/sample-1-400.webp', 1200, 1200, 126000, 'Sample photo of stabiliser link', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000027', 'e0000000-0000-4000-8000-000000000021', 'products/e0000000-0000-4000-8000-000000000021/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000021/sample-1-400.webp', 1200, 1200, 126900, 'Sample photo of suspension bush kit', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000028', 'e0000000-0000-4000-8000-000000000022', 'products/e0000000-0000-4000-8000-000000000022/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000022/sample-1-400.webp', 1200, 1200, 121500, 'Sample photo of car battery 12 v 35 ah', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000029', 'e0000000-0000-4000-8000-000000000022', 'products/e0000000-0000-4000-8000-000000000022/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000022/sample-2-400.webp', 1200, 1200, 123900, 'Sample photo of car battery 12 v 35 ah', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000030', 'e0000000-0000-4000-8000-000000000023', 'products/e0000000-0000-4000-8000-000000000023/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000023/sample-1-400.webp', 1200, 1200, 123300, 'Sample photo of car battery 12 v 45 ah', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000031', 'e0000000-0000-4000-8000-000000000024', 'products/e0000000-0000-4000-8000-000000000024/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000024/sample-1-400.webp', 1200, 1200, 124200, 'Sample photo of spark plug, iridium', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000032', 'e0000000-0000-4000-8000-000000000025', 'products/e0000000-0000-4000-8000-000000000025/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000025/sample-1-400.webp', 1200, 1200, 125100, 'Sample photo of spark plug, standard', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000033', 'e0000000-0000-4000-8000-000000000026', 'products/e0000000-0000-4000-8000-000000000026/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000026/sample-1-400.webp', 1200, 1200, 126000, 'Sample photo of universal rubber floor mat set', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000034', 'e0000000-0000-4000-8000-000000000026', 'products/e0000000-0000-4000-8000-000000000026/sample-2-1200.webp', 'products/e0000000-0000-4000-8000-000000000026/sample-2-400.webp', 1200, 1200, 128400, 'Sample photo of universal rubber floor mat set', 1, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000035', 'e0000000-0000-4000-8000-000000000027', 'products/e0000000-0000-4000-8000-000000000027/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000027/sample-1-400.webp', 1200, 1200, 121500, 'Sample photo of universal fabric seat cover set', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000036', 'e0000000-0000-4000-8000-000000000028', 'products/e0000000-0000-4000-8000-000000000028/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000028/sample-1-400.webp', 1200, 1200, 122400, 'Sample photo of universal car body cover', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000037', 'e0000000-0000-4000-8000-000000000029', 'products/e0000000-0000-4000-8000-000000000029/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000029/sample-1-400.webp', 1200, 1200, 123300, 'Sample photo of windscreen ice scraper', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000038', 'e0000000-0000-4000-8000-000000000030', 'products/e0000000-0000-4000-8000-000000000030/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000030/sample-1-400.webp', 1200, 1200, 124200, 'Sample photo of discontinued sample clutch cable', 0, '2026-11-28 10:00:00+00'),
  ('f0000000-0000-4000-8000-000000000039', 'e0000000-0000-4000-8000-000000000032', 'products/e0000000-0000-4000-8000-000000000032/sample-1-1200.webp', 'products/e0000000-0000-4000-8000-000000000032/sample-1-400.webp', 1200, 1200, 124800, 'Sample photo of a long-name brake pad set', 0, '2026-11-28 10:00:00+00')
on conflict do nothing;

-- SAMPLE: fitments (whole make, make + model, make + model + years, with notes)
insert into public.product_fitments (id, product_id, make_id, model_id, year_from, year_to, note, created_at) values
  ('10000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 2011, 2017, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 2012, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000007', 2015, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000008', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', null, null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000007', null, null, 'Check fitment before ordering', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000011', null, null, 'With rear discs', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000009', 'e0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000001', null, null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000010', 'e0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000009', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000022', 2016, null, 'Diesel only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000012', 'e0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000019', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000013', 'e0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000020', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000014', 'e0000000-0000-4000-8000-000000000010', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000015', 'e0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000002', null, null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000016', 'e0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000026', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000017', 'e0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000012', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000018', 'e0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000014', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000019', 'e0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000015', 2014, null, 'Left side', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000020', 'e0000000-0000-4000-8000-000000000014', 'a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000015', 2014, null, 'Right side', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000021', 'e0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000018', null, null, 'Also fits other H4 headlamps', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000022', 'e0000000-0000-4000-8000-000000000016', 'a0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000026', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000023', 'e0000000-0000-4000-8000-000000000016', 'a0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000027', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000024', 'e0000000-0000-4000-8000-000000000017', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000005', 2016, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000025', 'e0000000-0000-4000-8000-000000000018', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 2015, null, 'Front', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000026', 'e0000000-0000-4000-8000-000000000019', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 2015, null, 'Rear', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000027', 'e0000000-0000-4000-8000-000000000020', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000021', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000028', 'e0000000-0000-4000-8000-000000000021', 'a0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000023', 2009, 2015, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000029', 'e0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000030', 'e0000000-0000-4000-8000-000000000022', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000031', 'e0000000-0000-4000-8000-000000000023', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000006', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000032', 'e0000000-0000-4000-8000-000000000023', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000010', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000033', 'e0000000-0000-4000-8000-000000000024', 'a0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000024', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000034', 'e0000000-0000-4000-8000-000000000025', 'a0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000025', null, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000035', 'e0000000-0000-4000-8000-000000000031', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', null, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000036', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 2011, 2017, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000037', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 2012, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000038', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 2015, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000039', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004', 2010, null, 'VXi / ZXi', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000040', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000006', 2014, 2020, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000041', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000009', 2013, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000042', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000008', 2019, null, 'Petrol only', '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000043', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000012', 2016, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000044', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000014', 2021, null, null, '2026-11-28 10:00:00+00'),
  ('10000000-0000-4000-8000-000000000045', 'e0000000-0000-4000-8000-000000000032', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000020', 2013, null, 'With ABS', '2026-11-28 10:00:00+00')
on conflict do nothing;

-- =====================================================================
-- WIPE SAMPLE DATA (run once before launch). Keeps shop_settings (Part 1).
-- Uncomment and run as the postgres superuser, e.g. in the Supabase SQL editor:
--
-- begin;
-- delete from public.enquiry_taps;
-- delete from public.product_fitments;
-- delete from public.product_images;
-- delete from public.products;
-- delete from public.car_models;
-- delete from public.car_makes;
-- delete from public.brands;
-- delete from public.categories where parent_id is not null;
-- delete from public.categories;
-- alter sequence public.product_code_seq restart with 1001;
-- commit;
--
-- Photos already uploaded to the product-images bucket are not touched:
-- delete the sample files there by hand if any were uploaded.
-- =====================================================================
