-- 2. A visitor cannot write anything, nor read the admin-only tables, nor call admin functions.

begin;
select tests.as_anon();
select tests.throws(format('insert into public.%I default values', t), '42501', 'anon cannot INSERT into ' || t)
  from unnest(array['admin_users','categories','brands','car_makes','car_models','products','product_images','product_fitments','shop_settings']) t;
select tests.throws(format('update public.%I set %I = %I', t, c, c), '42501', 'anon cannot UPDATE ' || t)
  from (values ('admin_users','user_id'),('categories','name'),('brands','name'),('car_makes','name'),('car_models','name'),
               ('products','name'),('product_images','alt'),('product_fitments','note'),('shop_settings','phone'),('enquiry_taps','channel')) v(t, c);
select tests.throws(format('delete from public.%I', t), '42501', 'anon cannot DELETE from ' || t)
  from unnest(array['admin_users','categories','brands','car_makes','car_models','products','product_images','product_fitments','shop_settings','enquiry_taps']) t;
select tests.throws(format('truncate public.%I cascade', t), '42501', 'anon cannot TRUNCATE ' || t)
  from unnest(array['admin_users','categories','brands','car_makes','car_models','products','product_images','product_fitments','shop_settings','enquiry_taps']) t;
rollback;

begin;
select tests.as_anon();
select tests.throws('select * from public.admin_users', '42501', 'anon cannot read admin_users');
select tests.throws('select * from public.enquiry_taps', '42501', 'anon cannot read enquiry_taps');
select tests.throws('select * from public.admin_product_list', '42501', 'anon cannot read admin_product_list');
select tests.throws('select count(*) from public.enquiry_taps', '42501', 'anon cannot count enquiry_taps');
rollback;

begin;
select tests.as_anon();
select tests.throws($$select public.duplicate_product('90000000-0000-0000-0000-000000000001')$$, '42501', 'anon cannot call duplicate_product');
select tests.throws($$select public.reorder_product_images('90000000-0000-0000-0000-000000000001', array[]::uuid[])$$, '42501', 'anon cannot call reorder_product_images');
select tests.throws($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', '[]'::jsonb)$$, '42501', 'anon cannot call set_product_fitments');
select tests.throws($$select public.trash_product('90000000-0000-0000-0000-000000000001')$$, '42501', 'anon cannot call trash_product');
select tests.throws($$select public.restore_product('90000000-0000-0000-0000-000000000001')$$, '42501', 'anon cannot call restore_product');
select tests.throws('select * from public.enquiry_stats(30)', '42501', 'anon cannot call enquiry_stats');
select tests.throws('select public.storage_used_bytes()', '42501', 'anon cannot call storage_used_bytes');
select tests.throws('select * from public.purge_old_data()', '42501', 'anon cannot call purge_old_data');
select tests.throws($$select public.refresh_product_search('90000000-0000-0000-0000-000000000001')$$, '42501', 'anon cannot call refresh_product_search');
select tests.lives($$select * from public.search_products('brake')$$, 'anon CAN call search_products');
rollback;
