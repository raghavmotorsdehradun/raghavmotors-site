-- =====================================================================
-- Raghav Motors: leads (owner request, 2 Dec 2026)
-- Migration 9. Builds on 20261128000600_enquiries.sql.
--
-- The shop wants a marketing list: every person who leaves a way to reach
-- them, with what they asked. Products have no form, so "Get price on
-- WhatsApp" opens a small optional pop-up (name, mobile, email). It must
-- never block WhatsApp and must not fill the table with junk, so:
--
--   * name is optional; phone is optional; BUT one of phone or email must
--     be there, otherwise the row is refused (nothing is stored)
--   * the request, jump-start and workshop forms still need name + phone
--   * obviously fake numbers (9999999999, 9876543210 ...) are dropped, and
--     the row is refused when nothing else reaches the person
--   * the same person asking about the same product again within 30 minutes
--     is skipped quietly (no second row)
--   * product enquiries name the product by its page slug (product_ref) and
--     name (product_name): catalogue ids are not rows in public.products
--
--   admin_enquiry_list   gains product_ref; product_name falls back to the
--                        name typed into the row
--   admin_leads          one row per person (phone, else email), admins only
-- =====================================================================

-- ---------------------------------------------------------------------
-- Columns and rules
-- ---------------------------------------------------------------------
alter table public.enquiries alter column name  drop not null;
alter table public.enquiries alter column phone drop not null;

-- product_id keeps working for the old design; the catalogue site uses these two.
alter table public.enquiries
  add column product_ref  text constraint enquiry_product_ref_format check (product_ref ~ '^[a-z0-9-]{1,120}$'),
  add column product_name text constraint enquiry_product_name_length check (length(product_name) between 1 and 120);

-- One way to reach the person is the whole point of a lead.
alter table public.enquiries add constraint enquiry_needs_contact
  check (phone is not null or email is not null);
-- The forms always ask for both (they are not optional there).
alter table public.enquiries add constraint enquiry_form_details
  check (type not in ('part_request', 'jump_start', 'workshop') or (name is not null and phone is not null));

create index enquiries_email on public.enquiries (email, created_at desc) where email is not null;
create index enquiries_product_ref on public.enquiries (product_ref, created_at desc) where product_ref is not null;

grant insert (product_ref, product_name) on public.enquiries to anon, authenticated;

-- ---------------------------------------------------------------------
-- Before insert: tidy, junk guard, flood guard.
-- Returning NULL skips the row without an error (the browser still sees 201).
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
  new.product_ref     := nullif(btrim(new.product_ref), '');
  new.product_name    := nullif(btrim(new.product_name), '');

  d := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  if length(d) = 12 and left(d, 2) = '91' then d := substr(d, 3);
  elsif length(d) = 11 and left(d, 1) = '0' then d := substr(d, 2);
  end if;
  -- Junk numbers: one repeated digit, or a straight run up or down. They are
  -- dropped (not an error), so a real email in the same row can still count.
  if d ~ '^([0-9])\1{9}$'
     or d in ('0123456789', '1234567890', '9876543210', '0987654321', '6789012345', '7890123456',
              '8901234567', '9012345678', '8765432109', '7654321098', '6543210987') then
    d := '';
  end if;
  new.phone := nullif(d, '');

  -- Browser callers only (inside SECURITY DEFINER current_user is the owner,
  -- so the Data API role is read from the request's JWT claims). The SQL
  -- editor and the service role are not limited.
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if new.phone is not null and (select count(*) from public.enquiries
         where phone = new.phone and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'Too many enquiries from this number. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    if new.email is not null and (select count(*) from public.enquiries
         where email = new.email and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'Too many enquiries from this email. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    if (select count(*) from public.enquiries
         where created_at > now() - interval '10 minutes') >= 60 then
      raise exception 'Too many enquiries right now. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    -- The same person asking about the same product again: one row is enough.
    if new.type = 'product' and new.product_ref is not null and exists (
         select 1 from public.enquiries x
          where x.type = 'product' and x.product_ref = new.product_ref
            and x.created_at > now() - interval '30 minutes'
            and ((new.phone is not null and x.phone = new.phone)
              or (new.email is not null and x.email = new.email))) then
      return null;
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Admin list: per enquiry (now with product_ref; product_name falls back to
-- the name the page sent when the row has no product_id).
-- ---------------------------------------------------------------------
drop view public.admin_enquiry_list;
create view public.admin_enquiry_list with (security_invoker = true) as
select
  e.id, e.type, e.status, e.name, e.phone, e.email, e.message,
  e.car_make, e.car_model, e.car_year,
  e.product_id, p.code as product_code, coalesce(e.product_name, p.name) as product_name,
  e.location_url, e.location_text, e.battery_details, e.offers_ok,
  e.page_path, e.source, e.admin_note, e.created_at, e.updated_at,
  coalesce(ph.paths, '{}'::text[]) as photo_paths,
  coalesce(cardinality(ph.paths), 0)::int as photo_count,
  e.created_at + interval '90 days' as photos_expire_at,
  e.product_ref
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
-- Admin people list: one row per person. The person is the phone number;
-- an email-only enquiry joins that phone when the same email also left a
-- phone number somewhere, otherwise the email is the person.
-- security_invoker: only admins see rows (RLS on enquiries).
-- ---------------------------------------------------------------------
create view public.admin_leads with (security_invoker = true) as
with e as (
  select x.*, coalesce(x.phone, max(x.phone) over (partition by x.email), x.email) as person_key
    from public.enquiries x
)
select
  e.person_key,
  (array_agg(e.name  order by e.created_at desc) filter (where e.name  is not null))[1] as name,
  (array_agg(e.phone order by e.created_at desc) filter (where e.phone is not null))[1] as phone,
  (array_agg(e.email order by e.created_at desc) filter (where e.email is not null))[1] as email,
  count(*)::int                                  as enquiry_count,
  (count(*) filter (where e.status = 'new'))::int as new_count,
  min(e.created_at)                              as first_seen,
  max(e.created_at)                              as last_seen,
  (array_agg(e.status order by e.created_at desc))[1] as last_status,
  (array_agg(e.type   order by e.created_at desc))[1] as last_type,
  (array_agg(coalesce(e.product_name, left(e.message, 120)) order by e.created_at desc))[1] as last_asked,
  array_agg(distinct e.type)                     as types,
  string_agg(distinct coalesce(e.product_name, left(e.message, 120)), ' | ') as all_asked,
  bool_or(e.offers_ok)                           as offers_ok
from e
group by e.person_key;

revoke all on public.admin_leads from public, anon, authenticated;
grant select on public.admin_leads to authenticated;
grant select on public.admin_leads to service_role;
