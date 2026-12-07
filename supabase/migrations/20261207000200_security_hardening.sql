-- Security hardening (pre-launch expert review, 7 Dec 2026). Safe to run more than once.
--
-- 1. Lead gate ON. Every enquiry from the site already goes through the Worker (/api/lead ->
--    submit_enquiry with the gate secret, after Turnstile). With require_gate off, anyone holding
--    the public (publishable) key could still POST straight to /rest/v1/enquiries, skipping
--    Turnstile, the Worker rate limits and the "suspect" mark, and fill the 10-minute flood cap so
--    that real customers' leads are refused. Turning the gate on closes that door. It is switched on
--    only when a gate secret hash is stored, so this can never lock out the site's own path.
--    Before running: send one test lead through the live site and see it arrive (proves the Worker's
--    LEAD_GATE_SECRET matches the stored hash); then delete the test row.
update public.lead_gate_settings
   set require_gate = true, updated_at = now()
 where id and gate_secret_hash is not null and not require_gate;

-- 2. Trigger functions are not meant to be called over the API. Postgres refuses a direct call to a
--    trigger function anyway, but they should not be listed as callable by the public roles
--    (Supabase security advisor 0028/0029). Triggers keep working: a trigger runs its function
--    without an EXECUTE check on the caller.
do $$
declare f text;
begin
  foreach f in array array[
    'public.products_search_trigger()', 'public.fitments_search_trigger()', 'public.rename_search_trigger()',
    'public.touch_row()', 'public.fill_slug()', 'public.check_category_depth()', 'public.check_image_limit()',
    'public.shop_stock_stamp()'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
    end if;
  end loop;
end $$;
