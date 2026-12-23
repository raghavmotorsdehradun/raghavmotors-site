-- 30. The shop's overlay: shop_* tables, site_overlay(), get_site_version(), purge.

-- anon: no direct access, but the two functions work
begin;
select tests.as_anon();
select tests.throws('select * from public.shop_products', '42501', 'anon cannot read shop_products');
select tests.throws('select * from public.shop_categories', '42501', 'anon cannot read shop_categories');
select tests.throws('select * from public.shop_brands', '42501', 'anon cannot read shop_brands');
select tests.throws('select * from public.shop_featured', '42501', 'anon cannot read shop_featured');
select tests.throws('select * from public.shop_history', '42501', 'anon cannot read shop_history');
select tests.throws('select * from public.shop_meta', '42501', 'anon cannot read shop_meta');
select tests.throws($$insert into public.shop_products (id, is_new, status) values ('x1', false, 'hidden')$$, '42501', 'anon cannot write shop_products');
select tests.throws($$insert into public.shop_featured (product_id, position) values ('x1', 1)$$, '42501', 'anon cannot write shop_featured');
select tests.eq(tests.scalar('select public.site_overlay() ->> $$version$$'), '0', 'anon: site_overlay() works, version 0 when empty');
select tests.eq(tests.scalar('select public.site_overlay()::text'), '{"brands": [], "version": "0", "featured": [], "products": [], "siteTheme": "dark", "categories": [], "reviewCounts": {"google": null, "justdial": null, "googleDate": null, "justdialDate": null}}', 'anon: empty overlay has the exact shape');
select tests.eq(tests.scalar('select public.get_site_version()'), '0', 'anon: get_site_version() is 0 when empty');
select tests.throws('select public.purge_deleted_shop_products()', '42501', 'anon cannot purge');
rollback;

-- non-admin signed-in user: nothing
begin;
select tests.as_user();
select tests.eq(tests.scalar('select count(*) from public.shop_products'), '0', 'non-admin sees no shop_products rows');
select tests.throws($$insert into public.shop_products (id, is_new, status) values ('x1', false, 'hidden')$$, '42501', 'non-admin cannot insert shop_products (RLS)');
select tests.throws($$insert into public.shop_history (entity, action) values ('product', 'x')$$, '42501', 'non-admin cannot insert shop_history (RLS)');
select tests.throws('select public.purge_deleted_shop_products()', '42501', 'non-admin cannot purge');
select tests.eq(tests.scalar('select public.get_site_version()'), '0', 'non-admin can call get_site_version()');
rollback;

-- admin: write, version bumps, overlay content
begin;
select tests.as_admin();
select tests.eq(tests.rows($$insert into public.shop_products (id, is_new, status, doc) values ('amaron-x', false, 'hidden', '{}')$$)::text, '1', 'admin inserts a product change');
select tests.eq(tests.rows($$insert into public.shop_products (id, is_new, status, doc, slug) values ('shop-1a2b3c4d', true, 'published', '{"name":"My part","categoryId":"c-engine-oil"}', 'my-part')$$)::text, '1', 'admin inserts a new product');
select tests.eq(tests.rows($$insert into public.shop_products (id, is_new, status, doc, deleted_at) values ('shop-dead0001', true, 'published', '{}', now())$$)::text, '1', 'admin inserts a deleted product');
select tests.eq(tests.rows($$insert into public.shop_products (id, is_new, status, doc) values ('edited-1', false, 'discontinued', '{"name":"New name"}')$$)::text, '1', 'admin inserts a discontinued edit');
select tests.eq(tests.rows($$insert into public.shop_categories (id, parent_id, name, slug, is_new) values ('c-tyres', null, 'Tyres', 'tyres', true)$$)::text, '1', 'admin inserts a category');
select tests.eq(tests.rows($$insert into public.shop_brands (name) values ('Bosch'), ('Exide')$$)::text, '2', 'admin inserts brands');
select tests.eq(tests.rows($$insert into public.shop_featured (product_id, position) values ('shop-1a2b3c4d', 2), ('catalogue-one', 1), ('amaron-x', 3), ('shop-dead0001', 4)$$)::text, '4', 'admin inserts featured');
select tests.eq(tests.rows($$insert into public.shop_history (entity, entity_id, action, label) values ('product', 'amaron-x', 'hide', 'Amaron X')$$)::text, '1', 'admin appends history');
select tests.eq(tests.scalar($$select by_name from public.shop_history limit 1$$), 'Test Admin', 'history by_name comes from admin_users');
select tests.throws($$update public.shop_history set label = 'x'$$, '42501', 'admin cannot update history');
select tests.throws($$delete from public.shop_history$$, '42501', 'admin cannot delete history');
select tests.throws($$insert into public.shop_products (id, is_new, status) values ('Bad Id', false, 'hidden')$$, '23514', 'product id format enforced');
select tests.throws($$insert into public.shop_products (id, is_new, status) values ('ok-id', false, 'deleted')$$, '23514', 'product status enforced');
select tests.throws($$insert into public.shop_products (id, is_new, status, doc) values ('ok-id', false, 'hidden', '[]')$$, '23514', 'doc must be an object');
select tests.throws($$insert into public.shop_products (id, is_new, status, slug) values ('ok-id', true, 'hidden', 'my-part')$$, '23505', 'slug is unique');
select tests.throws($$insert into public.shop_brands (name) values ('')$$, '23514', 'brand name length enforced');
-- 5 write statements bumped the version once each (history does not bump)
select tests.eq(tests.scalar('select public.get_site_version()'), '7', 'version bumped once per write statement (7), not by history');
select tests.eq(tests.scalar($$select jsonb_array_length(public.site_overlay() -> 'products')$$), '3', 'overlay lists non-deleted products only (3)');
select tests.eq(tests.scalar($$select public.site_overlay() #>> '{products,0,id}'$$), 'amaron-x', 'overlay products are ordered by id');
select tests.eq(tests.scalar($$select (public.site_overlay() #> '{products}') @> '[{"id":"shop-1a2b3c4d","isNew":true,"status":"published","slug":"my-part"}]'$$), 'true', 'overlay product carries id/isNew/status/slug');
select tests.eq(tests.scalar($$select public.site_overlay() #>> '{products,2,doc,name}'$$), 'My part', 'overlay product carries doc');
select tests.eq(tests.scalar($$select public.site_overlay() #>> '{categories,0}'$$), '{"id": "c-tyres", "name": "Tyres", "slug": "tyres", "isNew": true, "hidden": false, "parentId": null, "sortOrder": null}', 'overlay category shape (camelCase)');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'brands'$$), '["Bosch", "Exide"]', 'overlay brands');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'featured'$$), '["catalogue-one", "shop-1a2b3c4d"]', 'featured is ordered by position and leaves out hidden and deleted shop rows');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'version'$$), tests.scalar('select public.get_site_version()'), 'overlay version equals get_site_version()');
-- a soft delete and a restore
select tests.eq(tests.rows($$update public.shop_products set deleted_at = now() where id = 'edited-1'$$)::text, '1', 'admin soft-deletes');
select tests.eq(tests.scalar($$select jsonb_array_length(public.site_overlay() -> 'products')$$), '2', 'soft-deleted product leaves the overlay');
select tests.eq(tests.scalar('select public.get_site_version()'), '8', 'update bumped the version');
select tests.ok((select updated_at from public.shop_products where id = 'edited-1') >= now() - interval '1 minute', 'updated_at is touched');
rollback;

-- purge: service_role only, 30 days
begin;
select tests.as_admin();
insert into public.shop_products (id, is_new, status, deleted_at) values ('old-gone', true, 'published', now() - interval '31 days'), ('recent-gone', true, 'published', now() - interval '29 days');
insert into public.shop_featured (product_id, position) values ('old-gone', 1);
select tests.throws('select public.purge_deleted_shop_products()', '42501', 'admin cannot purge (service_role only)');
select tests.reset();
select tests.as_service();
select tests.eq(tests.scalar('select public.purge_deleted_shop_products()'), '1', 'service_role purge removes the 31-day-old product');
select tests.eq(tests.scalar($$select string_agg(id, ',') from public.shop_products$$), 'recent-gone', 'the 29-day-old product stays');
select tests.eq(tests.scalar('select count(*) from public.shop_featured'), '0', 'its featured row went too');
rollback;

-- performance: 10 000 rows
begin;
select tests.reset();
insert into public.shop_products (id, is_new, status, doc)
select 'p-' || g, false, 'published', jsonb_build_object('name', 'Product number ' || g, 'description', repeat('Lorem ipsum dolor. ', 10), 'specs', jsonb_build_array(jsonb_build_array('capacity', '35 Ah'), jsonb_build_array('warranty', '24 months')))
  from generate_series(1, 10000) g;
do $$
declare t0 timestamptz; ms numeric;
begin
  t0 := clock_timestamp();
  perform public.site_overlay();
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  raise notice 'TEST|%|site_overlay() with 10 000 products takes under 250 ms (took % ms)', case when ms < 250 then 'ok' else 'not ok' end, round(ms);
end $$;
rollback;
