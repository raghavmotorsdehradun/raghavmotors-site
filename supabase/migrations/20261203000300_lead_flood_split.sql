-- =====================================================================
-- Raghav Motors: flood guard keeps suspect leads apart (security review, 3 Dec 2026)
-- Migration 13. Replaces public.enquiry_before_insert() from 20261202000200_leads.sql.
--
-- Why: a lead with no Turnstile token is kept as "suspect" (it may be a real
-- person with an ad blocker). A bot can always leave the token out, so before
-- this change a bot could post 60 suspect leads in 10 minutes and the shared
-- limit then refused every REAL lead for the next 10 minutes; 5 suspect posts
-- with a customer's number also blocked that customer, and a suspect row could
-- make a real customer's product enquiry be skipped as a "repeat".
--
-- Now every count is taken within the row's own class:
--   real (suspect = false)   5 per number, 5 per email, 60 in all per 10 minutes (as before)
--   suspect                  5 per number, 5 per email, 30 in all per 10 minutes
--   a repeat is skipped only when the earlier row is of the same class.
-- Everything else in the function is unchanged.
-- =====================================================================

create or replace function public.enquiry_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  d   text;
  cap int;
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
  new.suspect         := coalesce(new.suspect, false);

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
         where phone = new.phone and suspect = new.suspect
           and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'Too many enquiries from this number. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    if new.email is not null and (select count(*) from public.enquiries
         where email = new.email and suspect = new.suspect
           and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'Too many enquiries from this email. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    cap := case when new.suspect then 30 else 60 end;
    if (select count(*) from public.enquiries
         where suspect = new.suspect and created_at > now() - interval '10 minutes') >= cap then
      raise exception 'Too many enquiries right now. Please try again in a few minutes.'
        using errcode = 'PT429';
    end if;
    -- The same person asking about the same product again: one row is enough.
    if new.type = 'product' and new.product_ref is not null and exists (
         select 1 from public.enquiries x
          where x.type = 'product' and x.product_ref = new.product_ref and x.suspect = new.suspect
            and x.created_at > now() - interval '30 minutes'
            and ((new.phone is not null and x.phone = new.phone)
              or (new.email is not null and x.email = new.email))) then
      return null;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.enquiry_before_insert() from public, anon, authenticated;
