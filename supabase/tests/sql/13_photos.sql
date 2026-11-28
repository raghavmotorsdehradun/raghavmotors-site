-- 13. Photo limit and reorder
begin;
select tests.as_admin();
-- product 07 has no photo yet
select tests.lives(format($$insert into public.product_images (id, product_id, path_full, path_thumb, width, height, sort_order) values
  ('81000000-0000-0000-0000-00000000000%1$s', '90000000-0000-0000-0000-000000000007', 'p7/%1$s-1200.webp', 'p7/%1$s-400.webp', 1200, 1200, 0)$$, g), 'photo ' || g || ' of 6 accepted')
  from generate_series(1, 6) g;
select tests.eq(tests.scalar($$select count(*) from public.product_images where product_id = '90000000-0000-0000-0000-000000000007'$$), '6', 'product 07 now has 6 photos');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000007', 'p7/7-1200.webp', 'p7/7-400.webp', 1200, 1200)$$, '23514', 'the 7th photo is refused');
select tests.eq(tests.scalar($$select count(*) from public.product_images where product_id = '90000000-0000-0000-0000-000000000007'$$), '6', 'still 6 photos after the refusal');
select tests.lives($$delete from public.product_images where id = '81000000-0000-0000-0000-000000000006'$$, 'a photo can be deleted');
select tests.lives($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000007', 'p7/7-1200.webp', 'p7/7-400.webp', 1200, 1200)$$, 'after deleting one, a new photo fits again');
select tests.lives($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000001', 'p1/2-1200.webp', 'p1/2-400.webp', 1200, 1200)$$, 'the limit is per product (product 01 can still take photos)');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000001', 'p1/2-1200.webp', 'p1/x-400.webp', 1200, 1200)$$, '23505', 'duplicate path_full refused');
select tests.throws($$insert into public.product_images (product_id, path_full, path_thumb, width, height) values ('90000000-0000-0000-0000-000000000001', 'p1/y-1200.webp', 'p1/2-400.webp', 1200, 1200)$$, '23505', 'duplicate path_thumb refused');
rollback;

begin;
select tests.as_admin();
insert into public.product_images (id, product_id, path_full, path_thumb, width, height, sort_order) values
  ('81000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000007', 'q/1-1200.webp', 'q/1-400.webp', 1200, 1200, 0),
  ('81000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000007', 'q/2-1200.webp', 'q/2-400.webp', 1200, 1200, 1),
  ('81000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000007', 'q/3-1200.webp', 'q/3-400.webp', 1200, 1200, 2);
select public.reorder_product_images('90000000-0000-0000-0000-000000000007',
  array['81000000-0000-0000-0000-000000000003','81000000-0000-0000-0000-000000000001','81000000-0000-0000-0000-000000000002']::uuid[]);
select tests.eq((select string_agg(right(id::text, 1) || ':' || sort_order, ',' order by sort_order) from public.product_images where product_id = '90000000-0000-0000-0000-000000000007'),
  '3:0,1:1,2:2', 'reorder sets sort_order 0..n in the given order (first = cover)');
select tests.eq((select cover_thumb from public.admin_product_list where id = '90000000-0000-0000-0000-000000000007'), 'q/3-400.webp', 'the new first photo becomes the cover_thumb in the admin list');
-- ids of other products are ignored
select public.reorder_product_images('90000000-0000-0000-0000-000000000007',
  array['80000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-000000000002', gen_random_uuid()]::uuid[]);
select tests.eq((select sort_order::text from public.product_images where id = '80000000-0000-0000-0000-000000000001'), '0', 'photo of another product is not touched (sort_order unchanged)');
select tests.eq((select sort_order::text from public.product_images where id = '81000000-0000-0000-0000-000000000002'), '1', 'own photo takes its position in the given list (2nd -> 1)');
select tests.eq((select sort_order::text from public.product_images where id = '81000000-0000-0000-0000-000000000003'), '0', 'own photo not in the list keeps its old sort_order');
select tests.lives($$select public.reorder_product_images('90000000-0000-0000-0000-000000000007', array[]::uuid[])$$, 'empty list is accepted');
select tests.lives($$select public.reorder_product_images(gen_random_uuid(), array['80000000-0000-0000-0000-000000000001']::uuid[])$$, 'unknown product id is accepted and changes nothing');
select tests.eq((select sort_order::text from public.product_images where id = '80000000-0000-0000-0000-000000000001'), '0', 'photo unchanged after reorder with the wrong product id');
rollback;
