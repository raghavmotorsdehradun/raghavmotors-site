-- =====================================================================
-- Raghav Motors: functions and triggers
-- Migration 2 of 5. Source: approved database/02_functions.sql.
-- Changes from the approved file are marked "DEVIATION".
-- =====================================================================

-- ---------------------------------------------------------------------
-- Who is an admin? Used by every write policy.
-- SECURITY DEFINER so policies can read admin_users without exposing it.
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- updated_at on every update
-- (DEVIATION: who made the change is kept in product_edits, see below.)
-- ---------------------------------------------------------------------
create or replace function public.touch_row()
returns trigger language plpgsql set search_path = ''
as $$
begin
  -- Search-index refreshes are not real edits: keep updated_at as it was.
  if (to_jsonb(new) - 'search_text' - 'part_numbers_norm' - 'updated_at')
     = (to_jsonb(old) - 'search_text' - 'part_numbers_norm' - 'updated_at') then
    new.updated_at := old.updated_at;
    return new;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger touch before update on public.categories    for each row execute function public.touch_row();
create trigger touch before update on public.brands        for each row execute function public.touch_row();
create trigger touch before update on public.car_makes     for each row execute function public.touch_row();
create trigger touch before update on public.car_models    for each row execute function public.touch_row();
create trigger touch before update on public.products      for each row execute function public.touch_row();
create trigger touch before update on public.shop_settings for each row execute function public.touch_row();

-- Who added / last changed a product, kept where only admins can read it.
-- SECURITY DEFINER: admins have no write grant on product_edits.
create or replace function public.stamp_product_edit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'search_text' - 'part_numbers_norm' - 'updated_at')
                        = (to_jsonb(old) - 'search_text' - 'part_numbers_norm' - 'updated_at') then
    return null;   -- search-index refresh, not an edit
  end if;
  insert into public.product_edits (product_id, created_by, updated_by, updated_at)
  values (new.id, case when tg_op = 'INSERT' then auth.uid() end, auth.uid(), now())
  on conflict (product_id) do update
    set updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return null;
end $$;

create trigger stamp_edit after insert or update on public.products
  for each row execute function public.stamp_product_edit();

-- ---------------------------------------------------------------------
-- Slugs: "Front Brake Pads (Swift)" -> "front-brake-pads-swift"
-- ---------------------------------------------------------------------
create or replace function public.slugify(t text)
returns text language sql immutable set search_path = ''
as $$
  select trim(both '-' from regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g'));
$$;

-- Fill slug from name when the admin leaves it empty, and make it unique.
-- DEVIATION: the approved version only made product slugs unique. Category,
-- brand and make slugs are unique across the whole table too, so two
-- subcategories both called "Other" (allowed: names are unique per parent)
-- failed with a duplicate-slug error. Now every table gets "-2", "-3" ...;
-- car model slugs are unique per make, matching unique (make_id, slug).
create or replace function public.fill_slug()
returns trigger language plpgsql set search_path = ''
as $$
declare base text; candidate text; n int := 1; taken boolean;
begin
  if new.slug is null or new.slug = '' then
    base := public.slugify(new.name);
    if base = '' then base := 'item'; end if;
    candidate := base;
    loop
      case tg_table_name
        when 'products'   then select exists (select 1 from public.products   where slug = candidate and id <> new.id) into taken;
        when 'categories' then select exists (select 1 from public.categories where slug = candidate and id <> new.id) into taken;
        when 'brands'     then select exists (select 1 from public.brands     where slug = candidate and id <> new.id) into taken;
        when 'car_makes'  then select exists (select 1 from public.car_makes  where slug = candidate and id <> new.id) into taken;
        when 'car_models' then select exists (select 1 from public.car_models where slug = candidate and id <> new.id
                                                and make_id = (to_jsonb(new) ->> 'make_id')::uuid) into taken;
        else taken := false;
      end case;
      exit when not taken;
      n := n + 1; candidate := base || '-' || n;
    end loop;
    new.slug := candidate;
  end if;
  return new;
end $$;

create trigger fill_slug before insert or update of name, slug on public.categories for each row execute function public.fill_slug();
create trigger fill_slug before insert or update of name, slug on public.brands     for each row execute function public.fill_slug();
create trigger fill_slug before insert or update of name, slug on public.car_makes  for each row execute function public.fill_slug();
create trigger fill_slug before insert or update of name, slug on public.car_models for each row execute function public.fill_slug();
create trigger fill_slug before insert or update of name, slug on public.products   for each row execute function public.fill_slug();

-- ---------------------------------------------------------------------
-- Categories stay two levels deep
-- ---------------------------------------------------------------------
create or replace function public.check_category_depth()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if exists (select 1 from public.categories where id = new.parent_id and parent_id is not null) then
      raise exception 'A subcategory cannot have its own subcategories' using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.categories where parent_id = new.id) then
      raise exception 'This category has subcategories, so it cannot be moved under another one'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create trigger check_depth before insert or update of parent_id on public.categories
  for each row execute function public.check_category_depth();

-- ---------------------------------------------------------------------
-- Max 6 photos per product. DEVIATION: also puts a photo with no
-- sort_order after the existing ones (the first photo gets 0 = cover).
-- ---------------------------------------------------------------------
create or replace function public.check_image_limit()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select count(*) from public.product_images where product_id = new.product_id) >= 6 then
    raise exception 'A product can have at most 6 photos' using errcode = 'check_violation';
  end if;
  if new.sort_order is null then
    new.sort_order := coalesce((select max(sort_order) + 1 from public.product_images
                                 where product_id = new.product_id), 0);
  end if;
  return new;
end $$;

create trigger image_limit before insert on public.product_images
  for each row execute function public.check_image_limit();

-- ---------------------------------------------------------------------
-- Search text. Rebuilt whenever a product, its fitments, or a name it
-- depends on changes. Holds: name, code, part numbers, brand, category,
-- subcategory, car makes and models it fits.
-- Part numbers are also kept "normalised" (no spaces, dots or dashes),
-- so "55810-M68K00" and "55810m68k00" both match.
-- ---------------------------------------------------------------------
create or replace function public.norm_part(t text)
returns text language sql immutable set search_path = ''
as $$ select regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]', '', 'g') $$;

create or replace function public.refresh_product_search(p_id uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.products p set
    part_numbers_norm = concat_ws(' ', public.norm_part(p.part_number),
                          (select string_agg(public.norm_part(x), ' ') from unnest(p.alt_part_numbers) x)),
    search_text = lower(concat_ws(' ',
      p.name, p.code, p.part_number, array_to_string(p.alt_part_numbers, ' '),
      (select b.name from public.brands b where b.id = p.brand_id),
      (select c.name from public.categories c where c.id = p.category_id),
      (select pc.name from public.categories c join public.categories pc on pc.id = c.parent_id
        where c.id = p.category_id),
      (select string_agg(distinct concat_ws(' ', mk.name, md.name), ' ')
         from public.product_fitments f
         join public.car_makes mk on mk.id = f.make_id
         left join public.car_models md on md.id = f.model_id
        where f.product_id = p.id)))
  where p.id = p_id;
$$;

-- After a product insert/update (only when a searched field changed)
create or replace function public.products_search_trigger()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.refresh_product_search(new.id);
  return null;
end $$;

create trigger search_refresh after insert or update of name, part_number, alt_part_numbers, brand_id, category_id
  on public.products for each row execute function public.products_search_trigger();

-- After fitment changes
create or replace function public.fitments_search_trigger()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.refresh_product_search(coalesce(new.product_id, old.product_id));
  return null;
end $$;

create trigger search_refresh after insert or update or delete on public.product_fitments
  for each row execute function public.fitments_search_trigger();

-- After a brand / category / make / model is renamed (rare, so a loop is fine)
create or replace function public.rename_search_trigger()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare pid uuid;
begin
  for pid in
    select p.id from public.products p
     where (tg_table_name = 'brands'     and p.brand_id = new.id)
        or (tg_table_name = 'categories' and (p.category_id = new.id
              or p.category_id in (select id from public.categories where parent_id = new.id)))
        or (tg_table_name = 'car_makes'  and p.id in (select product_id from public.product_fitments where make_id = new.id))
        or (tg_table_name = 'car_models' and p.id in (select product_id from public.product_fitments where model_id = new.id))
  loop
    perform public.refresh_product_search(pid);
  end loop;
  return null;
end $$;

create trigger search_refresh after update of name on public.brands     for each row execute function public.rename_search_trigger();
create trigger search_refresh after update of name on public.categories for each row execute function public.rename_search_trigger();
create trigger search_refresh after update of name on public.car_makes  for each row execute function public.rename_search_trigger();
create trigger search_refresh after update of name on public.car_models for each row execute function public.rename_search_trigger();

-- ---------------------------------------------------------------------
-- Public search. SECURITY INVOKER, so RLS still hides hidden/deleted
-- products from visitors. Matches name, code, part numbers, brand,
-- category and car model; words in any order; tolerant of small typos
-- ("brak pad"). Swapped letters ("swfit") are not caught: trigram limit.
-- Scans the products table: fine up to ~20,000 products (a few ms).
-- Optional filters: category (or its subcategories), brand, car model.
-- ---------------------------------------------------------------------
create or replace function public.search_products(
  q           text,
  p_category  uuid default null,
  p_brand     uuid default null,
  p_model     uuid default null,
  p_limit     int  default 24,
  p_offset    int  default 0
)
returns setof public.products
language sql stable security invoker set search_path = ''
as $$
  with terms as (
    select lower(trim(coalesce(q, ''))) as t,
           public.norm_part(q) as n,
           array(select w from regexp_split_to_table(lower(coalesce(q, '')), '[^a-z0-9]+') w
                  where length(w) >= 2 and w not in ('for', 'of', 'the', 'and', 'in', 'car')) as words
  )
  select p.*
    from public.products p, terms
   where p.deleted_at is null
     and (cardinality(terms.words) = 0
          -- part number typed with or without dashes/spaces
          or (length(terms.n) >= 4 and p.part_numbers_norm like '%' || terms.n || '%')
          -- every word must match, in any order, small typos allowed ("brak pad swift")
          -- DEVIATION: typo matching only for words without digits. A part
          -- number or code typed without dashes ("55810m68k00") otherwise
          -- fuzzily matched every part number sharing a few trigrams with it.
          or not exists (
               select 1 from unnest(terms.words) w
                where not (p.search_text like '%' || w || '%'
                           or (w !~ '[0-9]' and extensions.word_similarity(w, p.search_text) >= 0.5))))
     and (p_category is null or p.category_id = p_category
          or p.category_id in (select id from public.categories where parent_id = p_category))
     and (p_brand is null or p.brand_id = p_brand)
     and (p_model is null or p.is_universal or exists (
           select 1 from public.product_fitments f
            where f.product_id = p.id
              and (f.model_id = p_model
                   or (f.model_id is null and f.make_id = (select make_id from public.car_models where id = p_model)))))
   order by
     (length(terms.n) >= 4 and p.part_numbers_norm like '%' || terms.n || '%') desc,  -- exact part no. first
     extensions.word_similarity(terms.t, p.search_text) desc,
     p.is_featured desc, p.updated_at desc
   limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------------
-- Admin helpers (each checks is_admin() itself)
-- ---------------------------------------------------------------------

-- Duplicate: copies fields and fitments, NOT photos. Copy starts hidden.
create or replace function public.duplicate_product(p_id uuid)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into public.products (name, slug, category_id, brand_id, part_number, alt_part_numbers,
                               description, stock, is_universal, is_featured, is_visible)
  select left(name, 113) || ' (copy)', '', category_id, brand_id, part_number, alt_part_numbers,
         description, stock, is_universal, false, false
    from public.products where id = p_id and deleted_at is null
  returning id into new_id;
  if new_id is null then raise exception 'Product not found' using errcode = 'no_data_found'; end if;
  insert into public.product_fitments (product_id, make_id, model_id, year_from, year_to, note)
  select new_id, make_id, model_id, year_from, year_to, note
    from public.product_fitments where product_id = p_id;
  return new_id;
end $$;

-- Reorder photos: pass the image ids in the new order; first = cover.
create or replace function public.reorder_product_images(p_product uuid, p_image_ids uuid[])
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.product_images i
     set sort_order = x.ord - 1
    from unnest(p_image_ids) with ordinality as x(id, ord)
   where i.id = x.id and i.product_id = p_product;
end $$;

-- Replace all fitments of a product in one go (what the edit form sends).
-- p_fitments: [{"make_id":..,"model_id":..|null,"year_from":..|null,"year_to":..|null,"note":..|null}, ...]
create or replace function public.set_product_fitments(p_product uuid, p_fitments jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  -- Exact repeats are merged (distinct). DEVIATION: the same car and years
  -- twice with DIFFERENT notes is refused with a readable message (the
  -- approved version failed on the unique index with a raw 23505).
  if exists (
    select 1
      from (select distinct f.make_id, f.model_id, f.year_from, f.year_to, nullif(trim(f.note), '') as note
              from jsonb_to_recordset(coalesce(p_fitments, '[]'::jsonb))
                   as f(make_id uuid, model_id uuid, year_from smallint, year_to smallint, note text)) d
     group by d.make_id, d.model_id, d.year_from, d.year_to
    having count(*) > 1) then
    raise exception 'The same car and years are listed twice with different notes. Keep one row and put both notes in it.'
      using errcode = 'unique_violation';
  end if;
  delete from public.product_fitments where product_id = p_product;
  insert into public.product_fitments (product_id, make_id, model_id, year_from, year_to, note)
  select distinct p_product, f.make_id, f.model_id, f.year_from, f.year_to, nullif(trim(f.note), '')
    from jsonb_to_recordset(coalesce(p_fitments, '[]'::jsonb))
         as f(make_id uuid, model_id uuid, year_from smallint, year_to smallint, note text);
end $$;

-- Soft delete / restore
create or replace function public.trash_product(p_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.products set deleted_at = now(), is_featured = false where id = p_id;
end $$;

create or replace function public.restore_product(p_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.products set deleted_at = null where id = p_id;
end $$;

-- Simple enquiry stats for the admin dashboard: taps per product, last N days.
create or replace function public.enquiry_stats(p_days int default 30)
returns table (product_id uuid, product_name text, product_code text,
               whatsapp_taps bigint, call_taps bigint, last_tap timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select t.product_id, p.name, p.code,
         count(*) filter (where t.channel = 'whatsapp'),
         count(*) filter (where t.channel = 'call'),
         max(t.created_at)
    from public.enquiry_taps t
    left join public.products p on p.id = t.product_id
   where t.created_at > now() - make_interval(days => least(greatest(p_days, 1), 400))
   group by t.product_id, p.name, p.code
   order by count(*) desc;
$$;

-- ---------------------------------------------------------------------
-- Weekly housekeeping. Called by the keep-alive job with the service
-- role key (never from the browser). Returns storage paths whose files
-- the job must then delete from the bucket.
--   - products in "Recently deleted" for more than 30 days are removed
--   - enquiry taps older than 400 days are removed
-- ---------------------------------------------------------------------
create or replace function public.purge_old_data()
returns table (storage_path text)
language plpgsql security definer set search_path = ''
as $$
begin
  return query
    with gone as (
      delete from public.products
       where deleted_at < now() - interval '30 days'
      returning id
    )
    select i.path from (
      select pi.path_full as path, pi.product_id from public.product_images pi
      union all
      select pi.path_thumb, pi.product_id from public.product_images pi
    ) i where i.product_id in (select id from gone);
  delete from public.enquiry_taps where created_at < now() - interval '400 days';
end $$;

-- ---------------------------------------------------------------------
-- DEVIATION (addition): storage used, for the admin dashboard line
-- "Storage used: X MB of 1,000 MB" (storage.md; 1 MB = 1,000,000 bytes).
-- Admins and the weekly job (service_role) only.
-- ---------------------------------------------------------------------
create or replace function public.storage_used_bytes()
returns bigint language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not (public.is_admin() or current_user = 'service_role') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return (select coalesce(sum(bytes), 0) from public.product_images);
end $$;

-- ---------------------------------------------------------------------
-- DEVIATION (addition): orphan photo files for the weekly job, in ONE call
-- (listing the bucket folder by folder costs one Worker subrequest per
-- product and breaks Cloudflare's 50-subrequest limit at about 30 products).
-- A file is an orphan when it is in bucket product-images under products/,
-- both its created_at and updated_at are known and older than 24 hours, and
-- no product_images row names it as path_full or path_thumb.
-- SECURITY DEFINER to read storage.objects; service_role only (grant below).
-- ---------------------------------------------------------------------
create or replace function public.find_orphan_files(p_limit int default 500)
returns table (storage_path text)
language sql stable security definer set search_path = ''
as $$
  select o.name
    from storage.objects o
   where o.bucket_id = 'product-images'
     and o.name like 'products/%'
     and o.created_at < now() - interval '24 hours'
     and o.updated_at < now() - interval '24 hours'
     and not exists (select 1 from public.product_images i
                      where i.path_full = o.name or i.path_thumb = o.name)
   order by o.created_at, o.name
   limit least(greatest(coalesce(p_limit, 500), 1), 1000);
$$;

revoke execute on function public.purge_old_data() from public, anon, authenticated;
grant  execute on function public.purge_old_data() to service_role;
revoke execute on function public.find_orphan_files(int) from public, anon, authenticated;
grant  execute on function public.find_orphan_files(int) to service_role;
revoke execute on function public.stamp_product_edit() from public, anon, authenticated;
revoke execute on function public.refresh_product_search(uuid) from public, anon, authenticated;
