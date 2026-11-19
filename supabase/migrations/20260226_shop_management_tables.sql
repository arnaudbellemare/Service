-- Shop management tables for owner portal

create table if not exists public.shop_products (
  id text primary key,
  name_fr text not null,
  name_en text not null,
  category text not null check (category in ('access_control', 'intercom', 'hardware', 'surveillance')),
  price numeric(12,2) not null,
  image text not null,
  fallback_image text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_availability_slots (
  id text primary key,
  date date not null,
  start_time time not null,
  end_time time not null,
  note text not null default '',
  is_available boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.shop_products enable row level security;
alter table public.shop_availability_slots enable row level security;

-- Placeholder owner policies (tighten with role checks once profile-role RLS is in place)
drop policy if exists "shop_products_auth_rw" on public.shop_products;
create policy "shop_products_auth_rw"
on public.shop_products
for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "shop_availability_auth_rw" on public.shop_availability_slots;
create policy "shop_availability_auth_rw"
on public.shop_availability_slots
for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');
