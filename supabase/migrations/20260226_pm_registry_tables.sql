-- Project manager registries
-- Apply when ready to fully persist PM banks in Supabase.

create table if not exists public.pm_service_user_bank (
  id text primary key,
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  role text not null check (role in ('manager', 'technician', 'coordinator')),
  company_type text not null check (company_type in ('condo', 'commercial', 'industrial', 'institutional')),
  work_type text not null check (work_type in ('electrical', 'plumbing', 'hvac', 'renovation', 'maintenance')),
  project_section text not null check (project_section in ('lobby', 'parking', 'roof', 'unit', 'common_areas'))
);

create table if not exists public.pm_client_quotation_bank (
  id text primary key,
  created_at timestamptz not null default now(),
  client_name text not null,
  client_email text not null,
  quote_ref text not null,
  amount numeric(12,2) not null,
  status text not null check (status in ('received', 'review', 'approved', 'rejected')),
  company_type text not null check (company_type in ('condo', 'commercial', 'industrial', 'institutional')),
  work_type text not null check (work_type in ('electrical', 'plumbing', 'hvac', 'renovation', 'maintenance')),
  project_section text not null check (project_section in ('lobby', 'parking', 'roof', 'unit', 'common_areas'))
);

alter table public.pm_service_user_bank enable row level security;
alter table public.pm_client_quotation_bank enable row level security;

-- Example policies (adjust to your auth model)
drop policy if exists "pm_service_user_bank_owner_rw" on public.pm_service_user_bank;
create policy "pm_service_user_bank_owner_rw"
on public.pm_service_user_bank
for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "pm_client_quotation_bank_owner_rw" on public.pm_client_quotation_bank;
create policy "pm_client_quotation_bank_owner_rw"
on public.pm_client_quotation_bank
for all
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');
