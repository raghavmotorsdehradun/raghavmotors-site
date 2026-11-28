-- =====================================================================
-- Raghav Motors catalogue: database schema (Supabase / Postgres 15+)
-- Migration 1 of 6. Source: approved database/01_schema.sql (28 Nov 2026).
-- Changes from the approved file are marked "DEVIATION" (see
-- docs/data-contract.md, section "Changes from the approved design").
-- =====================================================================

-- Supabase already has this schema; the guard lets a plain Postgres run it too.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
-- Display wording lives in shop_settings, so the shop can rename the
-- labels ("In stock" / "Available on order") without a schema change.
create type public.stock_status as enum ('in_stock', 'on_order');

-- ---------------------------------------------------------------------
-- Admins: the 2 people allowed to change anything (Raghav, brother).
-- Rows are added by hand at setup; public sign-up is turned off.
-- ---------------------------------------------------------------------
create table public.admin_users (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Categories: two levels only (category -> subcategory)
-- ---------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories (id) on delete restrict,
  name        text not null check (length(trim(name)) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (length(description) <= 300),
  image_path  text,                       -- storage path in bucket site-images
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create unique index categories_name_per_parent
  on public.categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index categories_parent on public.categories (parent_id, sort_order);

-- ---------------------------------------------------------------------
-- Parts brands (Bosch, Minda, Genuine/OEM ...)
-- ---------------------------------------------------------------------
create table public.brands (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 60),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_oem     boolean not null default false,  -- "Genuine" parts
  logo_path  text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index brands_name_ci on public.brands (lower(name));

-- ---------------------------------------------------------------------
-- Car makes and models (Maruti -> Swift, Hyundai -> Creta ...)
-- ---------------------------------------------------------------------
create table public.car_makes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 40),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_path   text,
  show_on_home boolean not null default false,  -- "Shop by car brand" tiles
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index car_makes_name_ci on public.car_makes (lower(name));

create table public.car_models (
  id         uuid primary key default gen_random_uuid(),
  make_id    uuid not null references public.car_makes (id) on delete restrict,
  name       text not null check (length(trim(name)) between 1 and 60),
  slug       text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  year_from  smallint check (year_from between 1980 and 2100),  -- production years, optional
  year_to    smallint check (year_to between 1980 and 2100),    -- null = still made
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (make_id, slug),
  unique (make_id, id),                     -- target for the composite FK below
  check (year_to is null or year_from is null or year_from <= year_to)
);
create unique index car_models_name_per_make on public.car_models (make_id, lower(name));

-- ---------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------
-- Short shop code customers can quote on WhatsApp: RM1001, RM1002 ...
create sequence public.product_code_seq start 1001;

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique
                     default ('RM' || nextval('public.product_code_seq')),
  name             text not null check (length(trim(name)) between 2 and 120),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id      uuid not null references public.categories (id) on delete restrict,
  brand_id         uuid references public.brands (id) on delete set null,
  part_number      text check (length(part_number) <= 40),
  alt_part_numbers text[] not null default '{}',   -- OEM / cross-reference numbers
  description      text check (length(description) <= 600),
  stock            public.stock_status not null default 'in_stock',
  is_universal     boolean not null default false,  -- fits all cars (accessories)
  is_featured      boolean not null default false,
  featured_order   integer not null default 0,
  is_visible       boolean not null default true,
  -- Maintained by trigger (02_functions.sql); used by search.
  part_numbers_norm text not null default '',
  search_text       text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- DEVIATION: created_by / updated_by moved to public.product_edits (below),
  -- which only admins can read. Here every visitor could read the admins' ids.
  deleted_at       timestamptz,                     -- soft delete ("Recently deleted")
  check (cardinality(alt_part_numbers) <= 10)
);
create index products_category   on public.products (category_id) where deleted_at is null;
create index products_brand      on public.products (brand_id)    where deleted_at is null;
create index products_featured   on public.products (featured_order)
  where is_featured and is_visible and deleted_at is null;
create index products_updated    on public.products (updated_at desc);
create index products_search_trgm on public.products using gin (search_text extensions.gin_trgm_ops);
create index products_partno_trgm on public.products using gin (part_numbers_norm extensions.gin_trgm_ops);

-- Who added and last changed each product. Admin-only (RLS in 03), written
-- by a trigger (02). Rows go with the product (purge included).
create table public.product_edits (
  product_id uuid primary key references public.products (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Product photos (1 to 6 per product). Two files per photo, both WebP,
-- made in the admin's browser before upload. See storage.md.
-- ---------------------------------------------------------------------
create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  path_full   text not null unique,   -- products/<product_id>/<image_id>-1200.webp
  path_thumb  text not null unique,   -- products/<product_id>/<image_id>-400.webp
  width       smallint not null check (width > 0),
  height      smallint not null check (height > 0),
  bytes       integer check (bytes >= 0),
  alt         text check (length(alt) <= 120),
  -- 0 = cover photo. DEVIATION: no default; when the insert leaves it out
  -- (or sends null) a trigger (02) puts the photo after the existing ones, so a
  -- new photo never ties with the cover.
  sort_order  smallint not null,
  created_at  timestamptz not null default now()
);
create index product_images_product on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------
-- Fitment: which cars a product fits.
--   make only         -> fits every model of that make
--   make + model      -> that model, all years
--   + year_from/to    -> that year range (open ended if one is null)
--   note              -> "Petrol only", "VXi / ZXi", "with ABS"
-- ---------------------------------------------------------------------
create table public.product_fitments (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  make_id    uuid not null references public.car_makes (id) on delete restrict,
  model_id   uuid,
  year_from  smallint check (year_from between 1980 and 2100),
  year_to    smallint check (year_to between 1980 and 2100),
  note       text check (length(note) <= 80),
  created_at timestamptz not null default now(),
  foreign key (make_id, model_id) references public.car_models (make_id, id) on delete restrict,
  check (year_to is null or year_from is null or year_from <= year_to)
);
create index product_fitments_product on public.product_fitments (product_id);
create index product_fitments_model   on public.product_fitments (model_id);
create index product_fitments_make    on public.product_fitments (make_id);
create unique index product_fitments_no_dupes on public.product_fitments (
  product_id, make_id,
  coalesce(model_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(year_from, 0), coalesce(year_to, 0)
);

-- ---------------------------------------------------------------------
-- Shop settings: exactly one row (id = 1). Everything here is public.
-- ---------------------------------------------------------------------
create table public.shop_settings (
  id                 smallint primary key default 1 check (id = 1),
  shop_name          text not null default 'Raghav Motors',
  phone              text not null check (phone ~ '^[0-9]{10,13}$'),     -- digits only
  -- Second shop number (calls only; WhatsApp stays on the main number). Optional.
  phone_alt          text check (phone_alt ~ '^[0-9]{10,13}$'),        -- digits only
  whatsapp           text not null check (whatsapp ~ '^91[0-9]{10}$'),   -- for wa.me links
  address            text not null,
  map_url            text,
  hours_text         text not null default 'Open 10 AM to 8 PM, all 7 days',
  supply_note        text not null default 'Parts supplied 24x7 on call or WhatsApp',
  instagram_url      text,
  facebook_url       text,
  google_profile_url text,
  banner_title       text check (length(banner_title) <= 80),
  banner_text        text check (length(banner_text) <= 200),
  banner_image_path  text,
  banner_link        text,
  stock_label_in     text not null default 'In stock',
  stock_label_order  text not null default 'Available on order',
  -- Placeholders: {name} {code} {part_number} {car} {link}
  whatsapp_template  text not null default
    'Hi Raghav Motors, I''m interested in {name} (Part no. {part_number}, code {code}) for my {car}. {link}',
  updated_at         timestamptz not null default now()
  -- DEVIATION: updated_by removed (the row is public, so it exposed an admin id).
);

insert into public.shop_settings (id, phone, whatsapp, address)
values (1, '09719191710', '919719191710',
        '87 Rajpur Road, Dilaram Bazaar, opposite Pantaloons Showroom, Dehradun, Uttarakhand 248001');

-- ---------------------------------------------------------------------
-- Enquiry taps: one row each time a visitor taps WhatsApp or Call.
-- Requested by the Frontend stream (Cloudflare Web Analytics can't
-- count button taps). Anonymous visitors may INSERT only; admins read.
-- No personal data: no IP, no phone number, no user agent.
-- Rows older than 400 days are purged by the weekly job (purge_old_data).
-- ~100 bytes a row, so 100,000 taps is about 10 MB.
-- ---------------------------------------------------------------------
create type public.enquiry_channel as enum ('whatsapp', 'call');

create table public.enquiry_taps (
  id         bigint generated always as identity primary key,
  product_id uuid references public.products (id) on delete set null,  -- null = not on a product page
  channel    public.enquiry_channel not null,
  source     text not null default 'product'
               check (source in ('product', 'sticky_bar', 'header', 'cant_find', 'workshops', 'contact', 'home', 'jump_start', 'other')),
  -- DEVIATION: also refuses "?" and "#", so a query string or hash (which can
  -- carry personal data) is rejected, as the comment always intended.
  page_path  text not null check (page_path ~ '^/[^\s?#]{0,199}$'),    -- path only, no domain or query string
  created_at timestamptz not null default now()
);
create index enquiry_taps_created on public.enquiry_taps (created_at desc);
create index enquiry_taps_product on public.enquiry_taps (product_id, created_at desc);
