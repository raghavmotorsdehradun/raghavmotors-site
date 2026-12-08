-- Site theme (8 Dec 2026): the shop picks the website's look in the admin (More > Website look):
-- 'dark' (default, the look so far) or 'light'. Additive and safe to run more than once.
--
-- Design: one column on the existing single-row shop_settings (admins already update it under RLS,
-- everyone already reads it), carried to the live site inside site_overlay() as "siteTheme", because
-- the live site takes nothing else from shop_settings (its settings are bundled) but already re-reads
-- the overlay whenever get_site_version() moves. A change to shop_settings now bumps that version, so
-- the edge-cached pages (keyed on the version) refresh within about a minute, with no deploy.

-- 1. The column: 'dark' | 'light', default 'dark'. The existing row takes the default (dark).
alter table public.shop_settings add column if not exists site_theme text not null default 'dark';
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'shop_settings_site_theme' and conrelid = 'public.shop_settings'::regclass) then
    alter table public.shop_settings
      add constraint shop_settings_site_theme check (site_theme in ('dark', 'light'));
  end if;
end $$;
comment on column public.shop_settings.site_theme is
  'Website look: dark (default) or light. Set in the admin (More > Website look); reaches the site through site_overlay().siteTheme.';

-- 2. Any change to the settings row bumps the site version (one bump per statement), so cached pages
--    and the site's overlay copy refresh. shop_bump_version() is security definer (writes shop_meta).
drop trigger if exists bump_upd on public.shop_settings;
create trigger bump_upd after update on public.shop_settings
  for each statement execute function public.shop_bump_version();

-- 3. site_overlay(): the same JSON as before plus "siteTheme" ('dark' when the row is missing).
--    Body copied from 20261202000100_admin_overlay.sql; only the last key is new.
create or replace function public.site_overlay()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'version', (select version::text from public.shop_meta limit 1),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'isNew', p.is_new, 'status', p.status, 'doc', p.doc,
               'slug', p.slug, 'updatedAt', p.updated_at) order by p.id)
        from public.shop_products p where p.deleted_at is null), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'parentId', c.parent_id, 'name', c.name, 'slug', c.slug,
               'sortOrder', c.sort_order, 'hidden', c.hidden, 'isNew', c.is_new) order by c.id)
        from public.shop_categories c), '[]'::jsonb),
    'brands', coalesce((select jsonb_agg(b.name order by b.created_at, b.name) from public.shop_brands b), '[]'::jsonb),
    'featured', coalesce((
      select jsonb_agg(f.product_id order by f.position, f.product_id)
        from public.shop_featured f
       where not exists (select 1 from public.shop_products p
                          where p.id = f.product_id and (p.deleted_at is not null or p.status = 'hidden'))), '[]'::jsonb),
    'siteTheme', coalesce((select s.site_theme from public.shop_settings s where s.id = 1), 'dark')
  );
$$;
revoke execute on function public.site_overlay() from public;
grant  execute on function public.site_overlay() to anon, authenticated, service_role;
