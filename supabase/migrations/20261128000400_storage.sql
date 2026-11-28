-- =====================================================================
-- Raghav Motors: photo storage buckets and their rules
-- Migration 4 of 6. Source: approved database/04_storage.sql. See storage.md.
-- =====================================================================

-- Two PUBLIC buckets (public = files readable by URL without a token;
-- writing still needs an admin login). WebP normally; JPEG is allowed
-- only as a fallback if a phone browser can't make WebP. Hard size caps.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 400000, array['image/webp', 'image/jpeg']),   -- 400 KB cap per file
  ('site-images',    'site-images',    true, 600000, array['image/webp', 'image/jpeg', 'image/svg+xml', 'image/png'])
on conflict (id) do nothing;

-- Paths:
--   product-images/products/<product_id>/<image_id>-1200.webp
--   product-images/products/<product_id>/<image_id>-400.webp
--   site-images/categories/<category_id>-<random>.webp
--   site-images/makes/<make_id>.svg|webp, brands/<brand_id>..., banner/<random>.webp, logo/...

-- Public buckets serve files by URL without these policies; the select
-- policy is only needed for list() calls, which only admins make.
create policy "admins list images" on storage.objects
  for select to authenticated
  using (bucket_id in ('product-images', 'site-images') and public.is_admin());

create policy "admins upload images" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('product-images', 'site-images') and public.is_admin());

create policy "admins replace images" on storage.objects
  for update to authenticated
  using (bucket_id in ('product-images', 'site-images') and public.is_admin())
  with check (bucket_id in ('product-images', 'site-images') and public.is_admin());

create policy "admins delete images" on storage.objects
  for delete to authenticated
  using (bucket_id in ('product-images', 'site-images') and public.is_admin());
