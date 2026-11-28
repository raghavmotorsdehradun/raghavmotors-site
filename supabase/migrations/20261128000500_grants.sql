-- =====================================================================
-- Raghav Motors: explicit table grants for the Data API roles
-- Migration 5 of 5. DEVIATION (addition): not in the approved files.
--
-- Why: the approved design relied on the grants Supabase adds by default
-- (ALL on every public table to anon and authenticated). That default is
-- broader than needed (it includes TRUNCATE, which RLS does not stop, and
-- write grants for visitors), and Supabase has been tightening what new
-- projects expose. Stating the grants here makes the result the same on
-- any project: RLS still decides which ROWS; these decide which ACTIONS.
--
--   anon           SELECT on catalogue tables; INSERT on the 4 tap columns.
--   authenticated  SELECT; INSERT/UPDATE/DELETE (RLS lets only admins
--                  through); the tap insert like anon.
--   service_role   everything (weekly job; bypasses RLS).
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Start from nothing for the two browser roles.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Catalogue: everyone may read (RLS filters rows).
grant select on public.categories, public.brands, public.car_makes, public.car_models,
                public.products, public.product_images, public.product_fitments,
                public.shop_settings
  to anon, authenticated;

-- Admin writes (RLS: only rows where is_admin()).
grant insert, update, delete on public.categories, public.brands, public.car_makes,
                                public.car_models, public.products, public.product_images,
                                public.product_fitments
  to authenticated;
grant update on public.shop_settings to authenticated;   -- single row: no insert/delete
grant select on public.admin_users to authenticated;     -- admin check ("select count(*) from admin_users")
grant select on public.admin_product_list to authenticated;
grant select on public.product_edits to authenticated;     -- RLS: admins only

-- New products take their RM code from this sequence.
grant usage, select on sequence public.product_code_seq to authenticated;

-- Enquiry taps: insert of 4 columns for everyone, read for admins (RLS).
grant insert (product_id, channel, source, page_path) on public.enquiry_taps to anon, authenticated;
grant select on public.enquiry_taps to authenticated;

-- Weekly job (also needs storage_used_bytes and find_orphan_files).
grant execute on function public.storage_used_bytes() to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
