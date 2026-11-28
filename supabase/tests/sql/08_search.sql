-- 8. search_products. Run as a visitor (anon) unless stated.
-- Fixture live products: 01 Front Brake Pad Set (Bosch, pn 55810-M68K00, alt SDP-1234, Swift 2011-2017, RM1001)
-- 02 Brake Disc Rotor (Minda, pn BD 7788, all Maruti)  03 Oil Filter (Genuine, OF-100, Creta)  04 Universal Seat Cover.

create function pg_temp.names(q text, cat uuid default null, brand uuid default null, model uuid default null) returns text
language sql as $$ select coalesce(string_agg(right(id::text, 2), ',' order by right(id::text, 2)), '') from public.search_products(q, cat, brand, model) $$;
grant execute on function pg_temp.names(text, uuid, uuid, uuid) to public;

begin;
select tests.as_anon();
-- part numbers
select tests.eq(pg_temp.names('55810-M68K00'), '01', 'part number with dash finds product 01');
select tests.eq(pg_temp.names('55810M68K00'), '01', 'part number without dash finds product 01');
select tests.eq(pg_temp.names('55810 m68k00'), '01', 'part number with a space, lower case, finds product 01');
select tests.eq(pg_temp.names('55810.M68K00'), '01', 'part number with a dot finds product 01');
select tests.eq(pg_temp.names('sdp1234'), '01', 'alternate part number without dash finds product 01');
select tests.eq(pg_temp.names('SDP-1234'), '01', 'alternate part number with dash finds product 01');
select tests.eq(pg_temp.names('BD7788'), '02', '"BD 7788" found as BD7788');
select tests.eq(pg_temp.names('bd 7788'), '02', '"BD 7788" found with the space');
select tests.eq(tests.scalar($$select right(id::text, 2) from public.search_products('of-100') limit 1$$), '03', 'OF-100 found and ranked first (the word "100" also matches inside every RM100x code, so others follow)');
select tests.eq(pg_temp.names('55810'), '01', 'a part-number prefix (55810) finds product 01');
-- RM code
select tests.eq(tests.scalar($$select (select code from public.products where id = '90000000-0000-0000-0000-000000000001')$$), 'RM1001', 'fixture product 01 has code RM1001');
select tests.eq(tests.scalar($$select right(id::text, 2) from public.search_products('RM1001') limit 1$$), '01', 'RM code (upper case): product 01 ranks first');
select tests.eq(tests.scalar($$select right(id::text, 2) from public.search_products('rm1003') limit 1$$), '03', 'RM code (lower case): product 03 ranks first');
select tests.eq(tests.scalar($$select right(id::text, 2) from public.search_products('Rm1002') limit 1$$), '02', 'RM code (mixed case): product 02 ranks first');
-- words in any order, and by brand / category / car
select tests.eq(pg_temp.names('brake pad'), '01', 'two words: "brake pad" finds the pads');
select tests.eq(pg_temp.names('pad brake front'), '01', 'words in any order');
select tests.eq(pg_temp.names('swift brake'), '01', 'car model + part word: "swift brake"');
select tests.eq(pg_temp.names('bosch'), '01', 'brand name finds the product');
select tests.eq(pg_temp.names('filters'), '03', 'category name finds the product');
select tests.eq(pg_temp.names('creta'), '03', 'fitted model name finds the product');
select tests.eq(pg_temp.names('maruti'), '01,02', 'fitted make name finds products fitted to the make (any model or all)');
select tests.eq(pg_temp.names('  BRAKE   PAD  '), '01', 'extra spaces and capitals do not matter');
-- typos
select tests.eq(pg_temp.names('brak pad'), '01', 'small typo: "brak pad" finds the brake pads');
select tests.eq(pg_temp.names('brake pas'), '01', 'small typo: "brake pas"');
select tests.eq(pg_temp.names('brak pad swift'), '01', 'typo + car: "brak pad swift"');
-- documented limit: swapped letters are not caught
select tests.eq(pg_temp.names('swfit'), '', 'DOCUMENTED LIMIT: swapped letters "swfit" are NOT matched (if this fails, the limit changed: update the docs)');
select tests.eq(pg_temp.names('xyzzy'), '', 'nonsense finds nothing');
-- empty / null
select tests.eq(pg_temp.names(''), '01,02,03,04', 'q = "" lists all live products');
select tests.eq(pg_temp.names('   '), '01,02,03,04', 'blank q lists all live products');
select tests.eq(pg_temp.names(null), '01,02,03,04', 'q = null lists all live products');
select tests.eq(pg_temp.names('the car for'), '01,02,03,04', 'only stop words behaves like an empty search');
rollback;

-- filters
begin;
select tests.as_anon();
select tests.eq(pg_temp.names('', model => 'f0000000-0000-0000-0000-000000000001'), '01,02,04', 'model filter Swift: its fitment (01), make-wide Maruti fitment (02) and universal (04)');
select tests.eq(pg_temp.names('', model => 'f0000000-0000-0000-0000-000000000002'), '02,04', 'model filter Baleno: make-wide Maruti (02) and universal (04); not Swift-only (01)');
select tests.eq(pg_temp.names('', model => 'f0000000-0000-0000-0000-000000000003'), '03,04', 'model filter Creta: 03 and universal 04');
select tests.eq(pg_temp.names('brake', model => 'f0000000-0000-0000-0000-000000000003'), '', 'model filter + text: no brake part fits Creta');
select tests.eq(pg_temp.names('', cat => 'c0000000-0000-0000-0000-000000000001'), '01,02', 'category filter on a parent includes its subcategories');
select tests.eq(pg_temp.names('', cat => 'c0000000-0000-0000-0000-000000000002'), '01', 'category filter on a subcategory');
select tests.eq(pg_temp.names('', cat => 'c0000000-0000-0000-0000-00000000000a'), '04', 'category filter on a leaf top-level category');
select tests.eq(pg_temp.names('', brand => 'd0000000-0000-0000-0000-000000000001'), '01', 'brand filter');
select tests.eq(pg_temp.names('', brand => 'd0000000-0000-0000-0000-000000000002'), '03', 'brand filter (OEM)');
select tests.eq(pg_temp.names('brake', brand => 'd0000000-0000-0000-0000-000000000003'), '02', 'text + brand filter combine');
select tests.eq(pg_temp.names('brake', cat => 'c0000000-0000-0000-0000-000000000004'), '', 'text + wrong category filter finds nothing');
rollback;

-- limit, offset and ranking
begin;
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 2)$$), '2', 'p_limit 2 returns 2');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 0)$$), '1', 'p_limit 0 is clamped up to 1');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, -5)$$), '1', 'negative p_limit is clamped up to 1');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 24, 3)$$), '1', 'p_offset 3 of 4 returns the last one');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 24, -10)$$), '4', 'negative p_offset is treated as 0');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 24, 100)$$), '0', 'p_offset past the end returns nothing');
rollback;

begin;
-- 70 extra live products (as superuser), then ask for 1000 as a visitor
insert into public.products (name, category_id)
  select 'Bulk item ' || g, 'c0000000-0000-0000-0000-00000000000a' from generate_series(1, 70) g;
insert into public.product_images (product_id, path_full, path_thumb, width, height)
  select id, 'bulk/' || id || '-1200.webp', 'bulk/' || id || '-400.webp', 1200, 1200 from public.products where name like 'Bulk item %';
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 1000)$$), '60', 'p_limit 1000 is clamped to 60');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 60)$$), '60', 'p_limit 60 returns 60');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, null, 24)$$), '24', 'default-sized limit 24 returns 24');
select tests.eq(tests.scalar($$select count(*) from public.search_products('bulk item', null, null, null, 1000)$$), '60', 'a text search is clamped to 60 too');
rollback;

begin;
-- ranking: an exact part number beats a product that merely contains the words
insert into public.products (name, category_id) values ('55810 M68K00 lookalike gasket', 'c0000000-0000-0000-0000-00000000000a');
insert into public.product_images (product_id, path_full, path_thumb, width, height)
  select id, 'rank/a-1200.webp', 'rank/a-400.webp', 1200, 1200 from public.products where name like '55810 M68K00 lookalike%';
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.search_products('55810-M68K00')$$), '2', 'ranking setup: both the part and the lookalike match');
select tests.eq(tests.scalar($$select right(id::text, 2) from public.search_products('55810-M68K00') limit 1$$), '01', 'exact part-number match ranks first');
select tests.eq(tests.scalar($$select name from public.search_products('55810-M68K00') offset 1 limit 1$$), '55810 M68K00 lookalike gasket', 'the lookalike ranks second');
rollback;

-- the search text is refreshed when anything it is built from changes
begin;
select tests.eq((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001'),
  'front brake pad set rm1001 55810-m68k00 sdp-1234 bosch brake pads brakes maruti suzuki swift', 'search_text holds name, code, part numbers, brand, category, parent category, make and model');
select tests.eq((select part_numbers_norm from public.products where id = '90000000-0000-0000-0000-000000000001'), '55810m68k00 sdp1234', 'part_numbers_norm holds normalised part numbers');
update public.brands set name = 'Boschx' where id = 'd0000000-0000-0000-0000-000000000001';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') like '% boschx %', 'search_text refreshed after brand rename');
update public.categories set name = 'Pad kits' where id = 'c0000000-0000-0000-0000-000000000002';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') like '% pad kits %', 'search_text refreshed after subcategory rename');
update public.categories set name = 'Braking' where id = 'c0000000-0000-0000-0000-000000000001';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') like '% braking %', 'search_text refreshed after PARENT category rename');
update public.car_makes set name = 'Marutix' where id = 'e0000000-0000-0000-0000-000000000001';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') like '% marutix %', 'search_text refreshed after make rename');
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000002') like '% marutix%', 'search_text refreshed after make rename (make-wide fitment product)');
update public.car_models set name = 'Swiftx' where id = 'f0000000-0000-0000-0000-000000000001';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000001') like '% swiftx', 'search_text refreshed after model rename');
select tests.as_anon();
select tests.eq(pg_temp.names('boschx'), '01', 'the renamed brand is searchable');
rollback;

begin;
update public.products set name = 'Renamed Item', part_number = 'ZZ-9', alt_part_numbers = array['QQ-1'] where id = '90000000-0000-0000-0000-000000000004';
select tests.eq((select search_text from public.products where id = '90000000-0000-0000-0000-000000000004'), 'renamed item rm1004 zz-9 qq-1 accessories', 'search_text refreshed after product edit');
select tests.eq((select part_numbers_norm from public.products where id = '90000000-0000-0000-0000-000000000004'), 'zz9 qq1', 'part_numbers_norm refreshed after product edit');
update public.products set category_id = 'c0000000-0000-0000-0000-000000000005' where id = '90000000-0000-0000-0000-000000000004';
select tests.ok((select search_text from public.products where id = '90000000-0000-0000-0000-000000000004') like '%oil filters filters', 'search_text refreshed after category change (with parent)');
select tests.eq((select (search_text like '%creta%')::text from public.products where id = '90000000-0000-0000-0000-000000000002'), 'false', 'before fitment change: product 02 does not mention creta');
insert into public.product_fitments (product_id, make_id, model_id) values ('90000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003');
select tests.eq((select (search_text like '%creta%')::text from public.products where id = '90000000-0000-0000-0000-000000000002'), 'true', 'search_text refreshed after fitment INSERT');
update public.product_fitments set model_id = null where product_id = '90000000-0000-0000-0000-000000000002' and model_id = 'f0000000-0000-0000-0000-000000000003';
select tests.eq((select (search_text like '%creta%')::text from public.products where id = '90000000-0000-0000-0000-000000000002'), 'false', 'search_text refreshed after fitment UPDATE');
delete from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000002' and make_id = 'e0000000-0000-0000-0000-000000000002';
select tests.eq((select (search_text like '%hyundai%')::text from public.products where id = '90000000-0000-0000-0000-000000000002'), 'false', 'search_text refreshed after fitment DELETE');
rollback;

-- Part numbers are not fuzzy-matched (review fix): a near-miss number finds nothing.
begin;
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.search_products('55810M68K01')$$), '0', 'a part number one character off finds nothing (no fuzzy match on digits)');
select tests.eq(tests.scalar($$select count(*) from public.search_products('rm1009')$$), '0', 'an RM code that is not live finds nothing (no fuzzy match on codes)');
select tests.eq(tests.scalar($$select count(*) from public.search_products('brak pad')$$), '1', 'typo tolerance still works for words without digits');
rollback;
