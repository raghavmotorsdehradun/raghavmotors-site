-- Shop stock and private prices: shelf, count and "running low" number per product. PRIVATE: admins only,
-- never part of site_overlay(), no version bump (the website never sees it).
-- product_id is a catalogue product id or a shop-made id (shop-xxxxxxxx).

create table if not exists public.shop_stock (
  product_id text primary key,
  shelf      text constraint shop_stock_shelf_length check (shelf is null or length(shelf) between 1 and 40),
  qty        int  constraint shop_stock_qty_nonneg check (qty is null or qty >= 0),
  low_at     int  constraint shop_stock_low_nonneg check (low_at is null or low_at >= 0),
  cost_price numeric(10,2) constraint shop_stock_cost_nonneg check (cost_price is null or cost_price >= 0),  -- what the shop pays
  sell_price numeric(10,2) constraint shop_stock_sell_nonneg check (sell_price is null or sell_price >= 0),  -- selling price
  updated_at timestamptz not null default now(),
  updated_by text
);

-- NOTE: a future price-list import will match rows by part number (products.part_number / catalogue part numbers)
-- and write product_id, cost_price, sell_price here. product_id is the primary key, so lookups by id are indexed.
-- No import code yet.

-- who changed it, by email, and when
create or replace function public.shop_stock_stamp()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(nullif(auth.jwt() ->> 'email', ''), new.updated_by);
  return new;
end $$;
drop trigger if exists stamp on public.shop_stock;
create trigger stamp before insert or update on public.shop_stock for each row execute function public.shop_stock_stamp();

alter table public.shop_stock enable row level security;
drop policy if exists "admins manage shop_stock" on public.shop_stock;
create policy "admins manage shop_stock" on public.shop_stock for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.shop_stock from anon, public;
revoke all on public.shop_stock from authenticated;
grant select, insert, update, delete on public.shop_stock to authenticated;
grant all on public.shop_stock to service_role;
