-- =====================================================================
-- Raghav Motors: lead follow-ups, saved replies, "Most asked" (3 Dec 2026)
-- Builds on 20261128000600_enquiries.sql and 20261202000300_lead_gate.sql.
--
--   enquiries.follow_up_at   the day (India time) the shop wants to follow up. Admins only.
--   admin_enquiry_list       gains follow_up_at (trailing column)
--   admin_leads              gains next_follow_up (trailing column)
--   shop_replies             saved WhatsApp replies ({name} and {part} are filled in by the admin). Admins only.
--   admin_most_asked(since)  products customers asked about, most asked first. Admins only.
-- Private shop data: none of this is reachable by visitors and none of it is in site_overlay().
-- =====================================================================

alter table public.enquiries add column if not exists follow_up_at date;
create index if not exists enquiries_follow_up on public.enquiries (follow_up_at) where follow_up_at is not null;

-- Admins may already update (status, admin_note); add the new column. RLS "admins update enquiries" still applies.
grant update (status, admin_note, follow_up_at) on public.enquiries to authenticated;

-- ---------------------------------------------------------------------
-- Admin views: copies of the views in 20261202000300_lead_gate.sql with one trailing column each.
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
  e.suspect,
  e.follow_up_at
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
  bool_and(e.suspect)                            as suspect,
  min(e.follow_up_at) filter (where e.status <> 'closed') as next_follow_up
from e
group by e.person_key;

-- ---------------------------------------------------------------------
-- Saved replies
-- ---------------------------------------------------------------------
create table if not exists public.shop_replies (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 40),
  body        text not null check (char_length(body) between 1 and 1000),
  sort_order  int  not null default 0,
  updated_at  timestamptz not null default now()
);

alter table public.shop_replies enable row level security;
drop policy if exists "admins manage replies" on public.shop_replies;
create policy "admins manage replies" on public.shop_replies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.shop_replies from public, anon, authenticated;
grant select, insert, update, delete on public.shop_replies to authenticated;   -- RLS: admins only
grant all on public.shop_replies to service_role;

insert into public.shop_replies (id, title, body, sort_order) values
  ('5e000000-0000-4000-8000-000000000001', 'Price and availability', 'Hi {name}, thanks for asking about {part}. ', 1),
  ('5e000000-0000-4000-8000-000000000002', 'Ready for pickup', 'Hi {name}, your {part} is ready at Raghav Motors, 87 Rajpur Road, Dilaram Bazaar. We are open 10 AM to 8 PM, all 7 days.', 2),
  ('5e000000-0000-4000-8000-000000000003', 'Need car details', 'Hi {name}, to find the right {part}, please send your car''s make, model, year and fuel type, or a photo of the RC.', 3)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Most asked: products people asked about (product enquiries), not spam
-- ---------------------------------------------------------------------
create or replace function public.admin_most_asked(since timestamptz)
returns table (product_ref text, product_name text, asks int, people int, last_at timestamptz)
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  return query
    select e.product_ref,
           (array_agg(e.product_name order by e.created_at desc) filter (where e.product_name is not null))[1],
           count(*)::int,
           count(distinct coalesce(e.phone, e.email, e.id::text))::int,
           max(e.created_at)
      from public.enquiries e
     where e.product_ref is not null and not e.suspect and e.created_at >= since
     group by e.product_ref
     order by count(*) desc, max(e.created_at) desc
     limit 100;
end $$;
revoke execute on function public.admin_most_asked(timestamptz) from public, anon;
grant  execute on function public.admin_most_asked(timestamptz) to authenticated, service_role;
