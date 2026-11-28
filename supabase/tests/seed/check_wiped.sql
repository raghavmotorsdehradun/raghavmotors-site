-- Run after the WIPE SAMPLE DATA statement from supabase/seed.sql.
select tests.eq((select count(*) from public.products)::text, '0', 'wipe: no products left');
select tests.eq((select count(*) from public.product_images)::text, '0', 'wipe: no photos left');
select tests.eq((select count(*) from public.product_fitments)::text, '0', 'wipe: no fitments left');
select tests.eq((select count(*) from public.categories)::text, '0', 'wipe: no categories left');
select tests.eq((select count(*) from public.brands)::text, '0', 'wipe: no brands left');
select tests.eq((select count(*) from public.car_makes)::text, '0', 'wipe: no makes left');
select tests.eq((select count(*) from public.car_models)::text, '0', 'wipe: no models left');
select tests.eq((select count(*) from public.enquiry_taps)::text, '0', 'wipe: no taps left');
select tests.eq((select count(*) from public.shop_settings)::text, '1', 'wipe: shop_settings row kept');
select tests.eq((select shop_name || '|' || phone || '|' || whatsapp from public.shop_settings), 'Raghav Motors|09719191710|919719191710', 'wipe: shop facts intact');
begin;
insert into public.categories (name) values ('Wipe check');
insert into public.products (name, category_id) select 'Wipe check product', id from public.categories;
select tests.eq((select code from public.products), 'RM1001', 'wipe: next product code restarts at RM1001');
rollback;
