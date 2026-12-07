-- =====================================================================
-- Raghav Motors: flood guard for WhatsApp/Call tap counts (bot shield, 7 Dec 2026)
-- Migration 15.
--
-- Why: enquiry_taps takes an INSERT from anyone holding the public anon key
-- (the browser counts taps straight to Supabase, src/scripts/taps.ts), and it
-- had no limit. A bot could add millions of rows and fill the free plan's
-- 500 MB database. Real use is a few taps an hour.
--
-- Now: at most 120 taps are kept in any one minute, from everyone together.
-- Past that, extra rows are skipped without an error (the visitor's WhatsApp
-- or call has already opened; a bot learns nothing). Worst case a flood adds
-- 120 rows a minute, about 17 MB a day, and the stats screen shows the spike.
-- The count uses the existing index enquiry_taps_created.
-- =====================================================================

create or replace function public.enquiry_tap_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.enquiry_taps t
       where t.created_at > now() - interval '1 minute') >= 120 then
    return null;
  end if;
  return new;
end $$;
revoke execute on function public.enquiry_tap_before_insert() from public, anon, authenticated;

drop trigger if exists enquiry_taps_flood_guard on public.enquiry_taps;
create trigger enquiry_taps_flood_guard
  before insert on public.enquiry_taps
  for each row execute function public.enquiry_tap_before_insert();
