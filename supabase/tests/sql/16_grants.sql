-- 16. Table, column and function grants of the browser roles.
select tests.eq((select count(*) from information_schema.table_privileges
                  where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER'))::text,
                '0', 'no TRUNCATE/REFERENCES/TRIGGER for anon or authenticated on any public table (information_schema)');
select tests.ok(not has_table_privilege(r, c.oid, p), r || ' has no ' || p || ' on public.' || c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public',
       unnest(array['anon', 'authenticated']) r, unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER']) p
 where c.relkind in ('r', 'p', 'v');
-- anon: SELECT on catalogue only, nothing else
select tests.eq((select string_agg(distinct privilege_type, ',' order by privilege_type) from information_schema.table_privileges
                  where table_schema = 'public' and grantee = 'anon' and table_name <> 'enquiry_taps'), 'SELECT', 'anon holds only SELECT on public tables');
select tests.eq((select string_agg(table_name, ',' order by table_name) from information_schema.table_privileges
                  where table_schema = 'public' and grantee = 'anon' and privilege_type = 'SELECT'),
                'brands,car_makes,car_models,categories,product_fitments,product_images,products,shop_settings', 'anon can SELECT exactly the 8 catalogue tables');
select tests.ok(not has_table_privilege('anon', 'public.admin_users', 'SELECT'), 'anon cannot SELECT admin_users');
select tests.ok(not has_table_privilege('anon', 'public.enquiry_taps', 'SELECT'), 'anon cannot SELECT enquiry_taps');
select tests.ok(not has_table_privilege('anon', 'public.admin_product_list', 'SELECT'), 'anon cannot SELECT admin_product_list');
select tests.ok(not has_table_privilege('anon', 'public.enquiry_taps', 'INSERT'), 'anon has no table-wide INSERT on enquiry_taps (only 4 columns)');
select tests.eq((select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
                  where table_schema = 'public' and table_name = 'enquiry_taps' and grantee = 'anon' and privilege_type = 'INSERT'),
                'channel,page_path,product_id,source', 'anon may insert exactly channel, page_path, product_id, source');
select tests.eq((select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
                  where table_schema = 'public' and table_name = 'enquiry_taps' and grantee = 'authenticated' and privilege_type = 'INSERT'),
                'channel,page_path,product_id,source', 'authenticated may insert exactly the same 4 columns of enquiry_taps');
select tests.ok(not has_table_privilege('anon', 'public.enquiry_taps', 'UPDATE') and not has_table_privilege('authenticated', 'public.enquiry_taps', 'UPDATE'), 'nobody in the browser can UPDATE enquiry_taps');
select tests.ok(not has_table_privilege('authenticated', 'public.enquiry_taps', 'DELETE'), 'authenticated cannot DELETE enquiry_taps');
select tests.ok(not has_table_privilege('anon', c.oid, 'INSERT') and not has_table_privilege('anon', c.oid, 'UPDATE') and not has_table_privilege('anon', c.oid, 'DELETE'),
                'anon has no INSERT/UPDATE/DELETE on public.' || c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public' where c.relkind in ('r', 'v') and c.relname <> 'enquiry_taps';
-- authenticated
select tests.ok(has_table_privilege('authenticated', 'public.' || t, 'INSERT') and has_table_privilege('authenticated', 'public.' || t, 'UPDATE') and has_table_privilege('authenticated', 'public.' || t, 'DELETE'),
                'authenticated has INSERT/UPDATE/DELETE on ' || t || ' (RLS limits it to admins)')
  from unnest(array['categories', 'brands', 'car_makes', 'car_models', 'products', 'product_images', 'product_fitments']) t;
select tests.ok(has_table_privilege('authenticated', 'public.shop_settings', 'UPDATE') and not has_table_privilege('authenticated', 'public.shop_settings', 'INSERT') and not has_table_privilege('authenticated', 'public.shop_settings', 'DELETE'),
                'authenticated may only UPDATE shop_settings');
select tests.ok(has_table_privilege('authenticated', 'public.admin_users', 'SELECT') and not has_table_privilege('authenticated', 'public.admin_users', 'INSERT')
                and not has_table_privilege('authenticated', 'public.admin_users', 'UPDATE') and not has_table_privilege('authenticated', 'public.admin_users', 'DELETE'),
                'authenticated may only SELECT admin_users');
select tests.ok(has_table_privilege('authenticated', 'public.admin_product_list', 'SELECT'), 'authenticated may SELECT admin_product_list');
select tests.ok(has_table_privilege('authenticated', 'public.enquiry_taps', 'SELECT'), 'authenticated may SELECT enquiry_taps (RLS: admins only)');
select tests.ok(has_sequence_privilege('authenticated', 'public.product_code_seq', 'USAGE') and not has_sequence_privilege('anon', 'public.product_code_seq', 'USAGE'), 'only authenticated may use product_code_seq');
-- RLS is on everywhere
select tests.ok(c.relrowsecurity, 'row level security is ON for public.' || c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public' where c.relkind = 'r';
-- service role
select tests.ok(has_table_privilege('service_role', 'public.' || t, 'SELECT') and has_table_privilege('service_role', 'public.' || t, 'DELETE'), 'service_role can read and delete ' || t)
  from unnest(array['products', 'product_images', 'enquiry_taps', 'shop_settings']) t;
-- functions
select tests.ok(has_function_privilege('anon', 'public.search_products(text, uuid, uuid, uuid, int, int)', 'EXECUTE'), 'anon may execute search_products');
select tests.ok(not has_function_privilege('anon', f, 'EXECUTE'), 'anon may NOT execute ' || f)
  from unnest(array['public.duplicate_product(uuid)', 'public.reorder_product_images(uuid, uuid[])', 'public.set_product_fitments(uuid, jsonb)', 'public.trash_product(uuid)',
                    'public.restore_product(uuid)', 'public.enquiry_stats(int)', 'public.storage_used_bytes()', 'public.purge_old_data()', 'public.refresh_product_search(uuid)']) f;
select tests.ok(has_function_privilege('authenticated', f, 'EXECUTE'), 'authenticated may execute ' || f || ' (the function checks is_admin itself)')
  from unnest(array['public.duplicate_product(uuid)', 'public.reorder_product_images(uuid, uuid[])', 'public.set_product_fitments(uuid, jsonb)', 'public.trash_product(uuid)',
                    'public.restore_product(uuid)', 'public.enquiry_stats(int)', 'public.storage_used_bytes()']) f;
select tests.ok(not has_function_privilege('authenticated', f, 'EXECUTE'), 'authenticated may NOT execute ' || f)
  from unnest(array['public.purge_old_data()', 'public.refresh_product_search(uuid)']) f;
select tests.ok(has_function_privilege('service_role', 'public.purge_old_data()', 'EXECUTE'), 'service_role may execute purge_old_data');
-- every SECURITY DEFINER function pins its search_path
select tests.ok(p.proconfig is not null and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'), 'function public.' || p.proname || ' has a fixed search_path')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public' where p.prosecdef;
