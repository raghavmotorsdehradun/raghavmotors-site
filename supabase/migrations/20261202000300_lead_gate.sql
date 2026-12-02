-- =====================================================================
-- Raghav Motors: lead gate (spam protection, owner request, 2 Dec 2026)
-- Migration 10. Builds on 20261128000600_enquiries.sql and 20261202000200_leads.sql.
--
-- The public forms and the "Get price on WhatsApp" sheet post to the site's own
-- /api/lead route. The route checks Cloudflare Turnstile, then saves the row
-- through public.submit_enquiry(payload, gate), proving itself with a shared
-- secret (LEAD_GATE_SECRET on the Worker; only its SHA-256 lives here).
--
--   enquiries.suspect     true when Turnstile was configured but the visitor sent
--                         no usable token (script blocked, service down). The
--                         lead is still kept: it is a real person who may have
--                         an ad blocker. The admin hides suspects by default.
--   lead_gate_settings    private one-row table (no grants to anon/authenticated)
--   submit_enquiry()      the only way in once require_gate is on
--   set_lead_gate()       turns the gate on/off (service role / SQL editor only)
--
-- While require_gate is false (the default) direct visitor inserts still work,
-- so nothing breaks before the Worker secrets are set. Turn it on LAST:
--   select public.set_lead_gate('<the LEAD_GATE_SECRET value>', true);
-- Photo uploads (enquiry-photos bucket) are not affected.
-- =====================================================================

alter table public.enquiries add column suspect boolean not null default false;
-- No visitor grant on the new column: only submit_enquiry (owner) can set it.

create index enquiries_suspect on public.enquiries (created_at desc) where suspect;

-- ---------------------------------------------------------------------
-- Private settings (one row)
-- ---------------------------------------------------------------------
create table public.lead_gate_settings (
  id               boolean primary key default true constraint lead_gate_one_row check (id),
  gate_secret_hash text,                       -- sha256 hex of the Worker's LEAD_GATE_SECRET
  require_gate     boolean not null default false,
  updated_at       timestamptz not null default now()
);
insert into public.lead_gate_settings (id) values (true);

alter table public.lead_gate_settings enable row level security;   -- no policies: nobody but the owner
revoke all on public.lead_gate_settings from public, anon, authenticated;
grant all on public.lead_gate_settings to service_role;

-- ---------------------------------------------------------------------
-- Configure the gate (service role or the SQL editor)
-- ---------------------------------------------------------------------
create or replace function public.set_lead_gate(secret text, require boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if secret is null or length(secret) < 16 then
    raise exception 'The gate secret must be at least 16 characters.' using errcode = '22023';
  end if;
  update public.lead_gate_settings
     set gate_secret_hash = encode(sha256(convert_to(secret, 'UTF8')), 'hex'),
         require_gate = coalesce(require, false),
         updated_at = now()
   where id;
end $$;
revoke execute on function public.set_lead_gate(text, boolean) from public, anon, authenticated;
grant  execute on function public.set_lead_gate(text, boolean) to service_role;

-- ---------------------------------------------------------------------
-- The gate itself. Called by the Worker with the anon key.
-- payload keys: the visitor-insertable columns of enquiries, plus "suspect".
-- status, admin_note and the timestamps in the payload are ignored.
-- Returns the enquiry id (also when the row was skipped as a duplicate).
-- ---------------------------------------------------------------------
create or replace function public.submit_enquiry(payload jsonb, gate text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  h    text;
  r    public.enquiries;
  v_id uuid;
begin
  select gate_secret_hash into h from public.lead_gate_settings where id;
  if h is null or gate is null or encode(sha256(convert_to(gate, 'UTF8')), 'hex') <> h then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload must be an object.' using errcode = '22023';
  end if;

  r := jsonb_populate_record(null::public.enquiries,
         payload - array['status', 'admin_note', 'created_at', 'updated_at', 'suspect']);
  v_id := coalesce(r.id, gen_random_uuid());
  -- Same rule as the visitor insert policy: live products only.
  if r.product_id is not null and not public.product_is_live(r.product_id) then
    raise exception 'new row violates row-level security policy for table "enquiries"' using errcode = '42501';
  end if;

  -- The marker is the stored hash: a visitor cannot know it, so cannot fake it.
  perform set_config('app.via_gate', h, true);
  insert into public.enquiries
    (id, type, name, phone, email, message, car_make, car_model, car_year, product_id,
     location_url, location_text, battery_details, offers_ok, page_path, source,
     product_ref, product_name, suspect)
  values
    (v_id, r.type, r.name, r.phone, r.email, r.message, r.car_make, r.car_model, r.car_year, r.product_id,
     r.location_url, r.location_text, r.battery_details, coalesce(r.offers_ok, false), r.page_path,
     coalesce(r.source, 'form'), r.product_ref, r.product_name,
     coalesce((payload ->> 'suspect')::boolean, false));
  perform set_config('app.via_gate', '', true);
  return v_id;
end $$;
revoke execute on function public.submit_enquiry(jsonb, text) from public;
grant  execute on function public.submit_enquiry(jsonb, text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Refuse direct browser inserts once require_gate is on. Named so it runs
-- after the tidy/flood trigger "before_insert" (triggers fire by name).
-- The service role and the SQL editor are not browser roles and are not limited.
-- ---------------------------------------------------------------------
create or replace function public.enquiry_gate_check()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  s public.lead_gate_settings;
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    select * into s from public.lead_gate_settings where id;
    if s.require_gate and coalesce(current_setting('app.via_gate', true), '') is distinct from s.gate_secret_hash then
      raise exception 'Enquiries are sent through the site. Please use the form on the page.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.enquiry_gate_check() from public, anon, authenticated;

create trigger zz_gate before insert on public.enquiries
  for each row execute function public.enquiry_gate_check();

-- ---------------------------------------------------------------------
-- Admin views gain a trailing "suspect" column (CREATE OR REPLACE VIEW may only add columns at the end).
-- These are copies of the views in 20261202000200_leads.sql: if that file's views change, mirror the
-- change here (a mismatch fails loudly: "cannot drop columns from view").
-- A person is suspect only when ALL their enquiries are.
-- Grants are kept by CREATE OR REPLACE.
-- ---------------------------------------------------------------------
create or replace view public.admin_enquiry_list with (security_invoker = true) as
select
  e.id, e.type, e.status, e.name, e.phone, e.email, e.message,
  e.car_make, e.car_model, e.car_year,
  e.product_id, p.code as product_code, coalesce(e.product_name, p.name) as product_name,
  e.location_url, e.location_text, e.battery_details, e.offers_ok,
  e.page_path, e.source, e.admin_note, e.created_at, e.updated_at,
  coalesce(ph.paths, '{}'::text[]) as photo_paths,
  coalesce(cardinality(ph.paths), 0)::int as photo_count,
  e.created_at + interval '90 days' as photos_expire_at,
  e.product_ref,
  e.suspect
from public.enquiries e
left join public.products p on p.id = e.product_id
left join lateral (
  select array_agg(o.name order by o.name) as paths
    from storage.objects o
   where o.bucket_id = 'enquiry-photos' and o.name like e.id::text || '/%'
) ph on true;


create or replace view public.admin_leads with (security_invoker = true) as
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
  bool_or(e.offers_ok)                           as offers_ok,
  bool_and(e.suspect)                            as suspect
from e
group by e.person_key;

