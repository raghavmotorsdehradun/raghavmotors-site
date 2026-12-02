-- =====================================================================
-- Raghav Motors: the shop's own changes to the catalogue (the "overlay")
-- The bundled catalogue is the base. Everything the shop edits in the admin
-- (edited / hidden / discontinued / new products, categories, brands, the
-- home page Featured row) lives in these shop_* tables. The public site reads
-- it all in ONE call, public.site_overlay(), and applies it over the base.
-- Shape of the result: src/lib/data/overlay-types.ts (Overlay).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.shop_products (
  id          text primary key constraint shop_products_id_format check (id ~ '^[a-z0-9-]{1,120}$'),
  is_new      boolean not null,
  status      text not null constraint shop_products_status check (status in ('published', 'hidden', 'discontinued')),
  -- Full ProductDoc for a new product, only the edited fields for a catalogue product.
  doc         jsonb not null default '{}'::jsonb constraint shop_products_doc_object check (jsonb_typeof(doc) = 'object'),
  slug        text unique constraint shop_products_slug_format check (slug is null or slug ~ '^[a-z0-9-]{1,120}$'),
  deleted_at  timestamptz,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid()
);
create index if not exists shop_products_deleted on public.shop_products (deleted_at) where deleted_at is not null;

create table if not exists public.shop_categories (
  id         text primary key constraint shop_categories_id_format check (id ~ '^c-[a-z0-9-]{1,120}$'),
  parent_id  text,
  name       text not null constraint shop_categories_name_length check (length(trim(name)) between 1 and 60),
  slug       text not null unique constraint shop_categories_slug_format check (slug ~ '^[a-z0-9-]{1,120}$'),
  sort_order int,
  hidden     boolean not null default false,
  is_new     boolean not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_brands (
  name       text primary key constraint shop_brands_name_length check (length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists public.shop_featured (
  product_id text primary key,
  position   int not null
);

create table if not exists public.shop_history (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  by_user   uuid default auth.uid(),
  by_name   text,
  entity    text not null,
  entity_id text,
  action    text not null,
  label     text
);
create index if not exists shop_history_at on public.shop_history (at desc);

-- One row: the overlay version. Bumped by every write to a shop_* table (not history),
-- so the site can ask "did anything change?" with one tiny read.
create table if not exists public.shop_meta (
  id      boolean primary key default true constraint shop_meta_one_row check (id),
  version bigint not null default 0
);
insert into public.shop_meta (id, version) values (true, 0) on conflict do nothing;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
drop trigger if exists touch on public.shop_products;
create trigger touch before update on public.shop_products   for each row execute function public.touch_row();
drop trigger if exists touch on public.shop_categories;
create trigger touch before update on public.shop_categories for each row execute function public.touch_row();

-- who made the change, by name
create or replace function public.shop_history_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.by_user := coalesce(new.by_user, auth.uid());
  new.by_name := coalesce((select display_name from public.admin_users where user_id = new.by_user), new.by_name);
  new.at := now();
  return new;
end $$;
drop trigger if exists stamp on public.shop_history;
create trigger stamp before insert on public.shop_history for each row execute function public.shop_history_before_insert();

-- version bump (statement level: one bump per statement, not per row)
create or replace function public.shop_bump_version()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.shop_meta set version = version + 1;
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['shop_products', 'shop_categories', 'shop_brands', 'shop_featured'] loop
    execute format('drop trigger if exists bump_ins on public.%I', t);
    execute format('drop trigger if exists bump_upd on public.%I', t);
    execute format('drop trigger if exists bump_del on public.%I', t);
    execute format('create trigger bump_ins after insert on public.%I for each statement execute function public.shop_bump_version()', t);
    execute format('create trigger bump_upd after update on public.%I for each statement execute function public.shop_bump_version()', t);
    execute format('create trigger bump_del after delete on public.%I for each statement execute function public.shop_bump_version()', t);
  end loop;
end $$;
revoke execute on function public.shop_bump_version() from public, anon, authenticated;
revoke execute on function public.shop_history_before_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS and grants: admins only, directly. Visitors use site_overlay() / get_site_version().
-- ---------------------------------------------------------------------
alter table public.shop_products   enable row level security;
alter table public.shop_categories enable row level security;
alter table public.shop_brands     enable row level security;
alter table public.shop_featured   enable row level security;
alter table public.shop_history    enable row level security;
alter table public.shop_meta       enable row level security;

drop policy if exists "admins manage shop_products" on public.shop_products;
create policy "admins manage shop_products"   on public.shop_products   for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage shop_categories" on public.shop_categories;
create policy "admins manage shop_categories" on public.shop_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage shop_brands" on public.shop_brands;
create policy "admins manage shop_brands"     on public.shop_brands     for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage shop_featured" on public.shop_featured;
create policy "admins manage shop_featured"   on public.shop_featured   for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins read shop_history" on public.shop_history;
create policy "admins read shop_history"      on public.shop_history    for select to authenticated using (public.is_admin());
drop policy if exists "admins add shop_history" on public.shop_history;
create policy "admins add shop_history"       on public.shop_history    for insert to authenticated with check (public.is_admin());
drop policy if exists "admins read shop_meta" on public.shop_meta;
create policy "admins read shop_meta"         on public.shop_meta       for select to authenticated using (public.is_admin());

revoke all on public.shop_products, public.shop_categories, public.shop_brands, public.shop_featured,
              public.shop_history, public.shop_meta from anon, authenticated;
revoke all on sequence public.shop_history_id_seq from anon, authenticated;
grant select, insert, update, delete on public.shop_products, public.shop_categories,
                                        public.shop_brands, public.shop_featured to authenticated;
grant select, insert on public.shop_history to authenticated;     -- history is append-only
grant usage on sequence public.shop_history_id_seq to authenticated;
grant select on public.shop_meta to authenticated;
grant all on public.shop_products, public.shop_categories, public.shop_brands, public.shop_featured,
             public.shop_history, public.shop_meta to service_role;
grant all on sequence public.shop_history_id_seq to service_role;

-- ---------------------------------------------------------------------
-- get_site_version(): one scalar, for the site's "anything new?" check
-- ---------------------------------------------------------------------
create or replace function public.get_site_version()
returns text language sql stable security definer set search_path = ''
as $$ select version::text from public.shop_meta limit 1 $$;
revoke execute on function public.get_site_version() from public;
grant  execute on function public.get_site_version() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- site_overlay(): everything the public site needs, exactly the Overlay JSON
-- ---------------------------------------------------------------------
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
                          where p.id = f.product_id and (p.deleted_at is not null or p.status = 'hidden'))), '[]'::jsonb)
  );
$$;
revoke execute on function public.site_overlay() from public;
grant  execute on function public.site_overlay() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Weekly job: remove products the shop deleted more than 30 days ago
-- ---------------------------------------------------------------------
create or replace function public.purge_deleted_shop_products()
returns integer language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if current_user <> 'service_role' and current_user <> 'postgres' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.shop_featured where product_id in
    (select id from public.shop_products where deleted_at < now() - interval '30 days');
  delete from public.shop_products where deleted_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.purge_deleted_shop_products() from public, anon, authenticated;
grant  execute on function public.purge_deleted_shop_products() to service_role;

-- ---------------------------------------------------------------------
-- set_shop_featured(ids): replace the Featured list in one transaction (admins only)
-- ---------------------------------------------------------------------
create or replace function public.set_shop_featured(ids text[])
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  delete from public.shop_featured where true;
  insert into public.shop_featured (product_id, position)
    select x.id, x.ord - 1 from unnest(ids) with ordinality as x(id, ord)
    on conflict (product_id) do nothing;
end $$;
revoke execute on function public.set_shop_featured(text[]) from public, anon;
grant  execute on function public.set_shop_featured(text[]) to authenticated;
