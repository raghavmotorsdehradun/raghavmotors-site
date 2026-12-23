-- Review counts (23 Dec 2026): the shop types the number of Google reviews and Justdial ratings in the
-- admin (More > Review counts). Additive and safe to run more than once.
-- Needs 20261208000100_site_theme.sql first: this re-creates its site_overlay() with one more key and
-- relies on its bump_upd trigger (any settings change bumps the site version).
--
-- Design: the same path as the website look. Columns on the single-row shop_settings (admins already
-- update it under RLS, everyone already reads it), carried to the live site inside site_overlay() as
-- "reviewCounts". All four columns are empty until the shop saves a number; while empty the site shows
-- the numbers built into the code (src/content/reviews.ts). Star ratings are not stored here.

-- 1. The columns: a count and the day (India time) that count was last changed.
alter table public.shop_settings add column if not exists google_review_count integer;
alter table public.shop_settings add column if not exists google_review_count_date date;
alter table public.shop_settings add column if not exists justdial_rating_count integer;
alter table public.shop_settings add column if not exists justdial_rating_count_date date;
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'shop_settings_google_review_count' and conrelid = 'public.shop_settings'::regclass) then
    alter table public.shop_settings
      add constraint shop_settings_google_review_count check (google_review_count between 1 and 100000);
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'shop_settings_justdial_rating_count' and conrelid = 'public.shop_settings'::regclass) then
    alter table public.shop_settings
      add constraint shop_settings_justdial_rating_count check (justdial_rating_count between 1 and 100000);
  end if;
end $$;
comment on column public.shop_settings.google_review_count is
  'Number of Google reviews shown on the website. Empty = the number built into the site. Set in the admin (More > Review counts).';
comment on column public.shop_settings.justdial_rating_count is
  'Number of Justdial ratings shown on the website. Empty = the number built into the site. Set in the admin (More > Review counts).';
comment on column public.shop_settings.google_review_count_date is
  'Day (India time) google_review_count was last changed; stamped by trigger. The site shows its month.';
comment on column public.shop_settings.justdial_rating_count_date is
  'Day (India time) justdial_rating_count was last changed; stamped by trigger. The site shows its month.';

-- 2. The database stamps the date, so a phone with a wrong clock cannot. Each count has its own date,
--    moved only when that count changes; clearing a count clears its date.
create or replace function public.shop_settings_review_dates()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.google_review_count is distinct from old.google_review_count then
    new.google_review_count_date := case when new.google_review_count is null then null
                                         else (now() at time zone 'Asia/Kolkata')::date end;
  end if;
  if new.justdial_rating_count is distinct from old.justdial_rating_count then
    new.justdial_rating_count_date := case when new.justdial_rating_count is null then null
                                           else (now() at time zone 'Asia/Kolkata')::date end;
  end if;
  return new;
end $$;
revoke execute on function public.shop_settings_review_dates() from public, anon, authenticated;
drop trigger if exists stamp_review_dates on public.shop_settings;
create trigger stamp_review_dates before update on public.shop_settings
  for each row execute function public.shop_settings_review_dates();

-- 3. site_overlay(): the same JSON as before plus "reviewCounts" (null when the settings row is missing).
--    Body copied from 20261208000100_site_theme.sql; only the last key is new.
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
    'siteTheme', coalesce((select s.site_theme from public.shop_settings s where s.id = 1), 'dark'),
    'reviewCounts', (
      select jsonb_build_object(
               'google', s.google_review_count, 'googleDate', s.google_review_count_date,
               'justdial', s.justdial_rating_count, 'justdialDate', s.justdial_rating_count_date)
        from public.shop_settings s where s.id = 1)
  );
$$;
revoke execute on function public.site_overlay() from public;
grant  execute on function public.site_overlay() to anon, authenticated, service_role;
