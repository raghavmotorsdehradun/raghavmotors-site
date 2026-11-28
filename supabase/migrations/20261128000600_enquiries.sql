-- =====================================================================
-- Raghav Motors: saved enquiries and customer photos
-- Migration 6 of 6. DEVIATION (addition, owner review 28 Nov 2026): not in
-- the approved files. See docs/data-contract.md section 13.
--
-- What it adds:
--   public.enquiries        one row per form sent on the site (request a
--                           part, jump start, workshops, product, other).
--                           PERSONAL DATA (name, phone, email): only admins
--                           can read it. The anon key can INSERT, never read.
--   enquiry-photos bucket   PRIVATE. Visitors may upload up to 5 photos to a
--                           fresh enquiry, nothing else. Admins read through
--                           signed URLs. Files are purged after 90 days by
--                           the weekly job; enquiry rows are kept.
--   admin_enquiry_list      the admin list, with photo paths and counts.
--   find_expired_enquiry_photos()  for the weekly job (service_role only).
--   storage_used_bytes()    now also counts enquiry photos.
-- =====================================================================

create type public.enquiry_type   as enum ('part_request', 'jump_start', 'workshop', 'product', 'other');
create type public.enquiry_status as enum ('new', 'contacted', 'closed');

create table public.enquiries (
  -- Made by the browser (crypto.randomUUID()), so photos and the WhatsApp
  -- message can name the enquiry before or without reading it back.
  id              uuid primary key default gen_random_uuid(),
  type            public.enquiry_type not null,
  name            text not null constraint enquiry_name_length check (length(name) between 1 and 60),
  -- Indian mobile, stored as 10 digits ("9719191710"). The trigger below
  -- accepts +91 / 91 / 0 prefixes, spaces and dashes and strips them.
  phone           text not null constraint enquiry_phone_format check (phone ~ '^[6-9][0-9]{9}$'),
  email           text constraint enquiry_email_format
                    check (email is null or (length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  message         text constraint enquiry_message_length check (length(message) <= 1000),
  car_make        text constraint enquiry_car_make_length  check (length(car_make)  <= 40),
  car_model       text constraint enquiry_car_model_length check (length(car_model) <= 60),
  car_year        text constraint enquiry_car_year_format  check (car_year ~ '^(19[5-9][0-9]|20[0-9][0-9])$'),
  -- Live products only (insert policy). Kept as null if the product goes.
  product_id      uuid references public.products (id) on delete set null,
  -- A Google Maps link only (the form builds https://www.google.com/maps?q=lat,lng
  -- from the browser's location), so no other link reaches the admin screen.
  location_url    text constraint enquiry_location_url_format
                    check (location_url is null or (length(location_url) <= 300 and location_url ~
                      '^https://(www\.google\.(com|co\.in)/maps|maps\.google\.(com|co\.in)|maps\.app\.goo\.gl/|goo\.gl/maps/)[^\s<>"]*$')),
  location_text   text constraint enquiry_location_text_length check (length(location_text) <= 200),
  battery_details text constraint enquiry_battery_length check (length(battery_details) <= 200),
  -- Ticked "Send me offers on WhatsApp" box. Offers go only to rows with true.
  offers_ok       boolean not null default false,
  page_path       text not null constraint enquiry_page_path_format check (page_path ~ '^/[^\s?#]{0,199}$'),
  source          text not null default 'form' constraint enquiry_source_format check (source ~ '^[a-z0-9_]{1,30}$'),
  -- Admin-only fields (no visitor grant):
  status          public.enquiry_status not null default 'new',
  admin_note      text constraint enquiry_admin_note_length check (length(admin_note) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- A jump start needs somewhere to go.
  constraint enquiry_jump_start_location check (type <> 'jump_start' or location_url is not null or location_text is not null),
  -- A part request must say what part (photos alone are not enough).
  constraint enquiry_part_request_message check (type <> 'part_request' or message is not null)
);
create index enquiries_created on public.enquiries (created_at desc);
create index enquiries_status  on public.enquiries (status, created_at desc);
create index enquiries_phone   on public.enquiries (phone, created_at desc);

create trigger touch before update on public.enquiries for each row execute function public.touch_row();

-- ---------------------------------------------------------------------
-- Before insert: tidy the input, then a simple flood guard.
--   * trims text, turns empty optional fields into null
--   * phone: keeps digits, drops a leading 91 (12 digits) or 0 (11 digits)
--   * at most 5 enquiries per phone number in 10 minutes, and at most 60
--     from everyone in 10 minutes. Over that: SQLSTATE PT429, which the
--     Data API returns as HTTP 429. The form still opens WhatsApp.
-- SECURITY DEFINER: visitors cannot read the table to count.
-- ---------------------------------------------------------------------
create or replace function public.enquiry_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  d text;
begin
  new.name            := nullif(btrim(new.name), '');
  new.email           := lower(nullif(btrim(new.email), ''));
  new.message         := nullif(btrim(new.message), '');
  new.car_make        := nullif(btrim(new.car_make), '');
  new.car_model       := nullif(btrim(new.car_model), '');
  new.car_year        := nullif(btrim(new.car_year), '');
  new.location_url    := nullif(btrim(new.location_url), '');
  new.location_text   := nullif(btrim(new.location_text), '');
  new.battery_details := nullif(btrim(new.battery_details), '');

  d := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  if length(d) = 12 and left(d, 2) = '91' then d := substr(d, 3);
  elsif length(d) = 11 and left(d, 1) = '0' then d := substr(d, 2);
  end if;
  new.phone := d;

  -- Browser callers only (inside SECURITY DEFINER current_user is the owner,
  -- so the Data API role is read from the request's JWT claims). The SQL
  -- editor and the service role are not limited.
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if (select count(*) from public.enquiries
         where phone = new.phone and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'Too many enquiries from this number. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    if (select count(*) from public.enquiries
         where created_at > now() - interval '10 minutes') >= 60 then
      raise exception 'Too many enquiries right now. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
  end if;
  return new;
end $$;

create trigger before_insert before insert on public.enquiries
  for each row execute function public.enquiry_before_insert();

-- ---------------------------------------------------------------------
-- Row Level Security and grants (same hardened style as enquiry_taps)
-- ---------------------------------------------------------------------
alter table public.enquiries enable row level security;

create policy "anyone sends an enquiry" on public.enquiries
  for insert to anon, authenticated
  with check (status = 'new' and admin_note is null
              and (product_id is null or public.product_is_live(product_id)));
create policy "admins read enquiries" on public.enquiries
  for select to authenticated using (public.is_admin());
create policy "admins update enquiries" on public.enquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete enquiries" on public.enquiries
  for delete to authenticated using (public.is_admin());

-- Supabase's default privileges give every new table ALL to anon and
-- authenticated: start from nothing, then grant narrowly.
revoke all on public.enquiries from public, anon, authenticated;
grant insert (id, type, name, phone, email, message, car_make, car_model, car_year,
              product_id, location_url, location_text, battery_details, offers_ok,
              page_path, source)
  on public.enquiries to anon, authenticated;
grant select, delete on public.enquiries to authenticated;            -- RLS: admins only
grant update (status, admin_note) on public.enquiries to authenticated; -- RLS: admins only
grant all on public.enquiries to service_role;

-- ---------------------------------------------------------------------
-- Customer photos: PRIVATE bucket. Path <enquiry_id>/<n>.webp|jpg, n = 1..5.
-- 400 KB per file (the browser shrinks to 1200 px WebP first), WebP or JPEG.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('enquiry-photos', 'enquiry-photos', false, 400000, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- May a visitor upload this file? The name must be <uuid>/<1..5>.webp|jpg,
-- the enquiry must exist and be less than an hour old, and it may have at
-- most 5 files. No overwrite: there is no update policy, and the name is
-- unique per bucket. SECURITY DEFINER: visitors cannot read enquiries or
-- storage.objects.
-- Storage guard (the free plan has 1 GB for ALL photos and the anon key is
-- public): at most 100 customer photos in any hour from everyone, and the
-- bucket stops taking new photos at 300 MB (1 MB = 1,000,000 bytes), so
-- product photos always keep at least 700 MB. Over either limit the upload
-- is refused like any other (HTTP 403) and the customer sends the photos in
-- WhatsApp instead.
create or replace function public.enquiry_photo_upload_ok(p_name text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_name is null or p_name !~
     '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[1-5]\.(webp|jpg)$' then
    return false;
  end if;
  v_id := split_part(p_name, '/', 1)::uuid;
  if not exists (select 1 from public.enquiries e
                  where e.id = v_id and e.created_at > now() - interval '1 hour') then
    return false;
  end if;
  if (select count(*) from storage.objects o
       where o.bucket_id = 'enquiry-photos' and o.name like v_id::text || '/%') >= 5 then
    return false;
  end if;
  if (select count(*) from storage.objects o
       where o.bucket_id = 'enquiry-photos' and o.created_at > now() - interval '1 hour') >= 100 then
    return false;
  end if;
  return (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o
           where o.bucket_id = 'enquiry-photos') < 300000000;
end $$;
grant execute on function public.enquiry_photo_upload_ok(text) to anon, authenticated;

create policy "visitors upload enquiry photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'enquiry-photos' and public.enquiry_photo_upload_ok(name));
-- Admins: list, read (signed URLs need select) and delete. No update for anyone.
create policy "admins read enquiry photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'enquiry-photos' and public.is_admin());
create policy "admins delete enquiry photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'enquiry-photos' and public.is_admin());

-- ---------------------------------------------------------------------
-- Admin list: one row per enquiry with its photos. security_invoker, so
-- only admins see rows (RLS on enquiries and storage.objects).
-- photo_paths go straight into storage.createSignedUrls().
-- ---------------------------------------------------------------------
create view public.admin_enquiry_list with (security_invoker = true) as
select
  e.id, e.type, e.status, e.name, e.phone, e.email, e.message,
  e.car_make, e.car_model, e.car_year,
  e.product_id, p.code as product_code, p.name as product_name,
  e.location_url, e.location_text, e.battery_details, e.offers_ok,
  e.page_path, e.source, e.admin_note, e.created_at, e.updated_at,
  coalesce(ph.paths, '{}'::text[]) as photo_paths,
  coalesce(cardinality(ph.paths), 0)::int as photo_count,
  e.created_at + interval '90 days' as photos_expire_at
from public.enquiries e
left join public.products p on p.id = e.product_id
left join lateral (
  select array_agg(o.name order by o.name) as paths
    from storage.objects o
   where o.bucket_id = 'enquiry-photos' and o.name like e.id::text || '/%'
) ph on true;

revoke all on public.admin_enquiry_list from public, anon, authenticated;
grant select on public.admin_enquiry_list to authenticated;
grant select on public.admin_enquiry_list to service_role;

-- ---------------------------------------------------------------------
-- Weekly job: enquiry photos to delete, in ONE call. A file goes when its
-- enquiry is older than 90 days or no longer exists (deleted by an admin),
-- and the file itself is over an hour old. Rows are kept.
-- ---------------------------------------------------------------------
create or replace function public.find_expired_enquiry_photos(p_limit int default 500)
returns table (storage_path text)
language sql stable security definer set search_path = ''
as $$
  select o.name
    from storage.objects o
    left join public.enquiries e on e.id::text = split_part(o.name, '/', 1)
   where o.bucket_id = 'enquiry-photos'
     and o.created_at < now() - interval '1 hour'
     and (e.id is null or e.created_at < now() - interval '90 days')
   order by o.created_at, o.name
   limit least(greatest(coalesce(p_limit, 500), 1), 1000);
$$;
revoke execute on function public.find_expired_enquiry_photos(int) from public, anon, authenticated;
grant  execute on function public.find_expired_enquiry_photos(int) to service_role;
revoke execute on function public.enquiry_before_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage used: product photos (recorded sizes) + enquiry photos (file
-- sizes from storage metadata). Same callers as before.
-- ---------------------------------------------------------------------
create or replace function public.storage_used_bytes()
returns bigint language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not (public.is_admin() or current_user = 'service_role') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return (select coalesce(sum(bytes), 0) from public.product_images)
       + (select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
            from storage.objects o where o.bucket_id = 'enquiry-photos');
end $$;
