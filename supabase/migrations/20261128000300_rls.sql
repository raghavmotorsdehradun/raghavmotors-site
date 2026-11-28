-- =====================================================================
-- Raghav Motors: Row Level Security
-- Migration 3 of 6. Source: approved database/03_rls.sql.
--
-- Rules in one line each:
--   Visitors (anon) read only what is live: visible, not deleted, has a
--   photo, and its category is visible. They can write one thing: an
--   enquiry tap.
--   Admins (logged in AND listed in admin_users) can read and change
--   everything.
--   A logged-in user who is NOT in admin_users gets visitor rights only.
--   The service role (keep-alive job) bypasses RLS; its key never goes
--   to a browser.
-- =====================================================================

alter table public.admin_users      enable row level security;
alter table public.categories       enable row level security;
alter table public.brands           enable row level security;
alter table public.car_makes        enable row level security;
alter table public.car_models       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_fitments enable row level security;
alter table public.shop_settings    enable row level security;
alter table public.enquiry_taps     enable row level security;
alter table public.product_edits    enable row level security;

-- ---------------------------------------------------------------------
-- Helper: is this product live on the public site?
-- SECURITY DEFINER so it can look at images/categories without RLS
-- recursion. Kept stable so Postgres can cache it within a query.
-- ---------------------------------------------------------------------
create or replace function public.product_is_live(p_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.products p
      join public.categories c  on c.id = p.category_id
      left join public.categories pc on pc.id = c.parent_id
     where p.id = p_id
       and p.is_visible and p.deleted_at is null
       and c.is_visible and coalesce(pc.is_visible, true)
       and exists (select 1 from public.product_images i where i.product_id = p.id)
  );
$$;

-- ---------------------------------------------------------------------
-- admin_users: admins can see who the admins are. Nobody can add an
-- admin from the app; that is done once in the Supabase dashboard.
-- ---------------------------------------------------------------------
create policy "admins read admins" on public.admin_users
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- Reference data: public read, admin write
-- ---------------------------------------------------------------------
-- DEVIATION: a visible subcategory under a HIDDEN parent is hidden too
-- (approved: only the row's own is_visible was checked, so visitors could
-- read it). SECURITY DEFINER helper avoids a policy that queries its own table.
create or replace function public.category_is_public(p_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.categories c
      left join public.categories pc on pc.id = c.parent_id
     where c.id = p_id and c.is_visible and coalesce(pc.is_visible, true));
$$;

create policy "public reads visible categories" on public.categories
  for select to anon, authenticated
  using (public.category_is_public(id) or public.is_admin());
create policy "admins write categories" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads brands" on public.brands
  for select to anon, authenticated using (true);
create policy "admins write brands" on public.brands
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads makes" on public.car_makes
  for select to anon, authenticated using (true);
create policy "admins write makes" on public.car_makes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads models" on public.car_models
  for select to anon, authenticated using (true);
create policy "admins write models" on public.car_models
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Products and their children
-- ---------------------------------------------------------------------
create policy "public reads live products" on public.products
  for select to anon, authenticated
  using (public.product_is_live(id) or public.is_admin());
create policy "admins write products" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads photos of live products" on public.product_images
  for select to anon, authenticated
  using (public.product_is_live(product_id) or public.is_admin());
create policy "admins write photos" on public.product_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public reads fitments of live products" on public.product_fitments
  for select to anon, authenticated
  using (public.product_is_live(product_id) or public.is_admin());
create policy "admins write fitments" on public.product_fitments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Shop settings: everyone reads, admins update. No insert or delete:
-- the single row is created by 01_schema.sql.
-- ---------------------------------------------------------------------
create policy "public reads settings" on public.shop_settings
  for select to anon, authenticated using (true);
create policy "admins update settings" on public.shop_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Enquiry taps: anyone may INSERT (no select, update or delete).
-- The product, if given, must be live, so junk ids are rejected.
-- Admins read them for the stats screen.
-- ---------------------------------------------------------------------
create policy "anyone logs a tap" on public.enquiry_taps
  for insert to anon, authenticated
  with check (product_id is null or public.product_is_live(product_id));
create policy "admins read taps" on public.enquiry_taps
  for select to authenticated using (public.is_admin());

-- Who edited a product: admins read; only the trigger writes.
create policy "admins read product edits" on public.product_edits
  for select to authenticated using (public.is_admin());

-- Column-level: visitors may only set these three-plus-one columns.
revoke insert on public.enquiry_taps from anon, authenticated;
grant  insert (product_id, channel, source, page_path) on public.enquiry_taps to anon, authenticated;

-- ---------------------------------------------------------------------
-- Function access
-- ---------------------------------------------------------------------
grant execute on function public.search_products(text, uuid, uuid, uuid, int, int) to anon, authenticated;
revoke execute on function public.duplicate_product(uuid),
                           public.reorder_product_images(uuid, uuid[]),
                           public.set_product_fitments(uuid, jsonb),
                           public.trash_product(uuid),
                           public.restore_product(uuid),
                           public.enquiry_stats(int),
                           public.storage_used_bytes()
  from public, anon;
grant execute on function public.duplicate_product(uuid),
                          public.reorder_product_images(uuid, uuid[]),
                          public.set_product_fitments(uuid, jsonb),
                          public.trash_product(uuid),
                          public.restore_product(uuid),
                          public.enquiry_stats(int),
                          public.storage_used_bytes()
  to authenticated;

-- ---------------------------------------------------------------------
-- Admin product list: one row per product with what the list screen
-- shows. security_invoker = true, so RLS of the caller applies
-- (visitors calling it see only live products, admins see all).
-- ---------------------------------------------------------------------
create view public.admin_product_list with (security_invoker = true) as
select
  p.id, p.code, p.name, p.slug, p.part_number, p.stock,
  p.is_visible, p.is_featured, p.deleted_at, p.updated_at,
  p.category_id, c.name as category_name, c.parent_id as parent_category_id, pc.name as parent_category_name,
  p.brand_id, b.name as brand_name,
  (select count(*) from public.product_images i where i.product_id = p.id)::int as photo_count,
  (select i.path_thumb from public.product_images i where i.product_id = p.id
    order by i.sort_order, i.created_at limit 1) as cover_thumb,
  -- Why a product is not on the site, for the "Not live" badge. null = live.
  case
    when p.deleted_at is not null then 'deleted'
    when not p.is_visible then 'hidden'
    when not exists (select 1 from public.product_images i where i.product_id = p.id) then 'needs_photo'
    when not c.is_visible or not coalesce(pc.is_visible, true) then 'category_hidden'
  end as not_live_reason,
  p.search_text,
  -- DEVIATION (addition): name of the admin who last changed it (null for
  -- non-admins, who cannot read product_edits or admin_users).
  (select au.display_name from public.product_edits e
     join public.admin_users au on au.user_id = e.updated_by
    where e.product_id = p.id) as last_edited_by
from public.products p
join public.categories c on c.id = p.category_id
left join public.categories pc on pc.id = c.parent_id
left join public.brands b on b.id = p.brand_id;

revoke all on public.admin_product_list from anon;
grant select on public.admin_product_list to authenticated;
