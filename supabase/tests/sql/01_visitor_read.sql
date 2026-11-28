-- 1. A visitor (anon) sees only live products and what hangs off them.
-- Fixture products: 01-04 live; 05 hidden, 06 deleted, 07 no photo, 08 hidden parent
-- category, 09 hidden subcategory, 10 hidden top-level category.

begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from public.products'), '4', 'anon sees exactly the 4 live products');
select tests.eq(tests.scalar($$select string_agg(right(id::text, 2), ',' order by id) from public.products$$), '01,02,03,04', 'anon sees products 01-04');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000005'$$), '0', 'hidden product (is_visible=false) is invisible');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000006'$$), '0', 'deleted product is invisible');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000007'$$), '0', 'photo-less product is invisible');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000008'$$), '0', 'product in subcategory of hidden parent is invisible');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000009'$$), '0', 'product in hidden subcategory is invisible');
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-00000000000a'$$), '0', 'product in hidden top-level category is invisible');
rollback;

begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from public.product_images'), '4', 'anon sees photos of the 4 live products only');
select tests.eq(tests.scalar($$select count(*) from public.product_images where product_id in (select id from public.products)$$), '4', 'every visible photo belongs to a visible product');
select tests.eq(tests.scalar('select count(*) from public.product_fitments'), '3', 'anon sees fitments of live products only (3)');
select tests.eq(tests.scalar($$select count(*) from public.product_fitments where product_id in
   ('90000000-0000-0000-0000-000000000005','90000000-0000-0000-0000-000000000006','90000000-0000-0000-0000-000000000007',
    '90000000-0000-0000-0000-000000000008','90000000-0000-0000-0000-000000000009','90000000-0000-0000-0000-00000000000a')$$), '0', 'fitments of non-live products are invisible');
rollback;

begin;
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.search_products('')$$), '4', 'search_products("") lists the 4 live products');
select tests.eq(tests.scalar($$select count(*) from public.search_products('hidden')$$), '0', 'search finds no hidden product by name ("hidden")');
select tests.eq(tests.scalar($$select count(*) from public.search_products('deleted')$$), '0', 'search finds no deleted product');
select tests.eq(tests.scalar($$select count(*) from public.search_products('photo')$$), '0', 'search finds no photo-less product');
select tests.eq(tests.scalar($$select count(*) from public.search_products('HPC-1')$$), '0', 'search by part number does not reveal hidden-parent-category product');
select tests.eq(tests.scalar($$select count(*) from public.search_products('', null, null, 'f0000000-0000-0000-0000-000000000001')$$), '3', 'model filter does not reveal non-live products fitting all Maruti');
rollback;

begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from public.categories'), '7', 'anon sees the 7 public categories (2 hidden, plus 1 visible sub under a hidden parent, are not shown)');
select tests.eq(tests.scalar($$select count(*) from public.categories where id = 'c0000000-0000-0000-0000-000000000007'$$), '0', 'a visible subcategory under a HIDDEN parent is not readable by visitors');
select tests.eq(tests.scalar($$select count(*) from public.categories where is_visible = false$$), '0', 'anon sees no hidden category');
select tests.eq(tests.scalar('select count(*) from public.brands'), '3', 'anon reads all brands');
select tests.eq(tests.scalar('select count(*) from public.car_makes'), '2', 'anon reads all makes');
select tests.eq(tests.scalar('select count(*) from public.car_models'), '3', 'anon reads all models');
select tests.eq(tests.scalar('select count(*) from public.shop_settings'), '1', 'anon reads shop_settings');
rollback;
