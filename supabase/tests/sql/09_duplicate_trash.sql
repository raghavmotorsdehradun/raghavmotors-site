-- 9. duplicate_product   10. trash_product / restore_product

begin;
select tests.as_admin();
create temp table dup as select public.duplicate_product('90000000-0000-0000-0000-000000000001') as id;
grant select on dup to public;
select tests.eq(tests.scalar('select count(*) from dup'), '1', 'duplicate_product returns the new id');
select tests.ok((select id from dup) <> '90000000-0000-0000-0000-000000000001', 'the copy has a new id');
select tests.eq((select name from public.products where id = (select id from dup)), 'Front Brake Pad Set (copy)', 'copy name gets the "(copy)" suffix');
select tests.eq((select is_visible::text from public.products where id = (select id from dup)), 'false', 'the copy starts hidden');
select tests.eq((select is_featured::text from public.products where id = (select id from dup)), 'false', 'the copy is not featured (original is)');
select tests.eq((select is_featured::text from public.products where id = '90000000-0000-0000-0000-000000000001'), 'true', 'the original is unchanged (still featured)');
select tests.eq((select part_number || '|' || alt_part_numbers::text || '|' || description || '|' || stock::text || '|' || brand_id || '|' || category_id from public.products where id = (select id from dup)),
                (select part_number || '|' || alt_part_numbers::text || '|' || description || '|' || stock::text || '|' || brand_id || '|' || category_id from public.products where id = '90000000-0000-0000-0000-000000000001'),
                'part number, alternates, description, stock, brand and category are copied');
select tests.ok((select slug from public.products where id = (select id from dup)) <> 'front-brake-pad-set', 'the copy gets its own slug');
select tests.eq((select slug from public.products where id = (select id from dup)), 'front-brake-pad-set-copy', 'copy slug is derived from the copy name');
select tests.ok((select code from public.products where id = (select id from dup)) <> 'RM1001', 'the copy gets a new RM code');
select tests.eq((select count(*) from public.product_fitments where product_id = (select id from dup))::text, '1', 'fitments are copied');
select tests.eq((select year_from || '-' || year_to || '|' || note from public.product_fitments where product_id = (select id from dup)), '2011-2017|Petrol only', 'fitment years and note are copied');
select tests.eq((select count(*) from public.product_images where product_id = (select id from dup))::text, '0', 'photos are NOT copied');
select tests.eq((select count(*) from public.product_images where product_id = '90000000-0000-0000-0000-000000000001')::text, '1', 'original photos untouched');
select tests.eq((select created_by::text from public.product_edits where product_id = (select id from dup)), 'aaaaaaaa-0000-0000-0000-000000000001', 'product_edits.created_by of the copy is the admin');
select tests.ok((select search_text from public.products where id = (select id from dup)) like '%bosch%swift%', 'the copy is searchable (search_text built)');
select tests.eq((select not_live_reason from public.admin_product_list where id = (select id from dup)), 'hidden', 'the copy shows as hidden in the admin list');
rollback;

begin;
select tests.as_admin();
-- a copy of a copy, and the 120-character name limit
select tests.lives($$select public.duplicate_product(public.duplicate_product('90000000-0000-0000-0000-000000000002'))$$, 'a copy of a copy works');
select tests.eq((select count(*) from public.products where name like 'Brake Disc Rotor (copy)%')::text, '2', 'copy of copy exists');
select tests.eq((select slug from public.products where name = 'Brake Disc Rotor (copy) (copy)'), 'brake-disc-rotor-copy-copy', 'second-level copy slug');
select tests.reset();
update public.products set name = repeat('x', 120) where id = '90000000-0000-0000-0000-000000000003';
select tests.as_admin();
select tests.lives($$select public.duplicate_product('90000000-0000-0000-0000-000000000003')$$, 'duplicating a 120-character name works');
select tests.eq((select max(length(name))::text from public.products where name like 'xxx%'), '120', 'copy name stays within 120 characters');
select tests.eq((select name from public.products where name like 'xxx%(copy)'), repeat('x', 113) || ' (copy)', 'long name is cut to 113 + " (copy)"');
rollback;

begin;
select tests.as_admin();
select tests.throws($$select public.duplicate_product(gen_random_uuid())$$, 'P0002', 'duplicate of an unknown id raises "not found"');
select tests.throws($$select public.duplicate_product('90000000-0000-0000-0000-000000000006')$$, 'P0002', 'duplicate of a deleted product raises "not found"');
select tests.throws($$select public.duplicate_product(null)$$, 'P0002', 'duplicate of null raises "not found"');
rollback;

-- trash / restore
begin;
select tests.as_admin();
select tests.eq((select is_featured::text from public.products where id = '90000000-0000-0000-0000-000000000001'), 'true', 'before trash: product 01 is featured');
select public.trash_product('90000000-0000-0000-0000-000000000001');
select tests.ok((select deleted_at is not null from public.products where id = '90000000-0000-0000-0000-000000000001'), 'trash sets deleted_at');
select tests.eq((select is_featured::text from public.products where id = '90000000-0000-0000-0000-000000000001'), 'false', 'trash clears is_featured');
select tests.eq((select not_live_reason from public.admin_product_list where id = '90000000-0000-0000-0000-000000000001'), 'deleted', 'trashed product shows in the admin list with not_live_reason = deleted');
select tests.eq((select count(*) from public.search_products('front brake'))::text, '0', 'trashed product is not found by search (even for the admin)');
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000001'$$), '0', 'trashed product is hidden from visitors');
select tests.eq(tests.scalar($$select count(*) from public.search_products('')$$), '3', 'visitor search lists 3 products after the trash');
select tests.as_admin();
select public.restore_product('90000000-0000-0000-0000-000000000001');
select tests.ok((select deleted_at is null from public.products where id = '90000000-0000-0000-0000-000000000001'), 'restore clears deleted_at');
select tests.eq((select is_featured::text from public.products where id = '90000000-0000-0000-0000-000000000001'), 'false', 'restore does not re-feature the product');
select tests.ok((select not_live_reason is null from public.admin_product_list where id = '90000000-0000-0000-0000-000000000001'), 'restored product is live again in the admin list');
select tests.as_anon();
select tests.eq(tests.scalar($$select count(*) from public.products where id = '90000000-0000-0000-0000-000000000001'$$), '1', 'restored product is visible to visitors again');
select tests.eq(tests.scalar($$select count(*) from public.search_products('front brake')$$), '1', 'restored product is searchable again');
rollback;

begin;
select tests.as_admin();
select tests.lives($$select public.trash_product(gen_random_uuid())$$, 'trashing an unknown id does nothing (no error)');
select tests.lives($$select public.restore_product('90000000-0000-0000-0000-000000000001')$$, 'restoring a product that is not deleted does nothing');
rollback;
