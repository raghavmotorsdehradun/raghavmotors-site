-- =====================================================================
-- Raghav Motors: admin saves were refused (23 Dec 2026)
--
-- Every write to shop_products, shop_categories, shop_brands, shop_featured and shop_settings fires
-- shop_bump_version(). Its UPDATE had no WHERE clause. Supabase loads pg_safeupdate for calls that come
-- through the Data API, which refuses such a statement ("UPDATE requires a WHERE clause", 21000), so the
-- whole save was rolled back and the admin said "Something went wrong". The SQL editor is not affected.
--
-- Same function, now with a WHERE. shop_meta has exactly one row (id = true). Changes no data.
-- Safe to run again.
-- =====================================================================
create or replace function public.shop_bump_version()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.shop_meta set version = version + 1 where id;
  return null;
end $$;
revoke execute on function public.shop_bump_version() from public, anon, authenticated;
