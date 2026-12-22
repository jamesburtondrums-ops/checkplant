-- Design draft only. Review and run in a dedicated Supabase commercial project.
create type public.product_scope as enum ('checkplant','checktruck');
create type public.asset_kind as enum ('plant','hgv_tractor','hgv_rigid','van','car','bus_coach','semi_trailer','drawbar_trailer','equipment');
create type public.member_role as enum ('owner','manager','engineer','driver_operator','stores','read_only');
create type public.record_status as enum ('draft','open','in_progress','awaiting_signoff','completed','cancelled');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'trial' check (status in ('trial','active','suspended','closed')),
  created_at timestamptz not null default now()
);

create table public.tenant_products (
  tenant_id uuid not null references public.tenants on delete cascade,
  product public.product_scope not null,
  asset_allowance integer not null check (asset_allowance >= 0),
  enabled boolean not null default true,
  primary key (tenant_id, product)
);

create table public.memberships (
  tenant_id uuid not null references public.tenants on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.member_role not null,
  product public.product_scope,
  active boolean not null default true,
  primary key (tenant_id, user_id, role, product)
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  name text not null,
  active boolean not null default true,
  unique (tenant_id, name)
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  site_id uuid references public.sites,
  product public.product_scope not null,
  kind public.asset_kind not null,
  asset_code text not null,
  description text not null,
  registration text,
  current_reading numeric check (current_reading >= 0),
  reading_unit text not null check (reading_unit in ('hours','km','calendar')),
  out_of_service boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, product, asset_code),
  check ((product='checkplant' and kind in ('plant','equipment') and reading_unit='hours') or
         (product='checktruck' and kind in ('hgv_tractor','hgv_rigid','van','car','bus_coach') and reading_unit='km') or
         (product='checktruck' and kind in ('semi_trailer','drawbar_trailer') and reading_unit='calendar'))
);

create table public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  asset_id uuid not null references public.assets on delete cascade,
  name text not null,
  schedule_type text not null,
  meter_interval numeric check (meter_interval > 0),
  meter_warning numeric check (meter_warning >= 0),
  calendar_days integer check (calendar_days > 0),
  calendar_warning_days integer check (calendar_warning_days >= 0),
  next_due_reading numeric,
  next_due_date date,
  regulatory_reference text,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  check (meter_interval is not null or calendar_days is not null)
);

create table public.template_versions (
  id uuid primary key default gen_random_uuid(),
  product public.product_scope not null,
  asset_kind public.asset_kind not null,
  name text not null,
  version integer not null,
  regulatory_baseline boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references auth.users,
  source_url text,
  retired_at timestamptz,
  unique (product, asset_kind, name, version)
);

create table public.check_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  product public.product_scope not null,
  asset_id uuid not null references public.assets,
  linked_session_id uuid,
  template_version_id uuid not null references public.template_versions,
  submitted_by uuid not null references auth.users,
  meter_reading numeric,
  nil_defect boolean not null,
  submitted_at timestamptz not null default now(),
  payload jsonb not null
);

create table public.defects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  product public.product_scope not null,
  asset_id uuid not null references public.assets,
  check_record_id uuid references public.check_records,
  description text not null,
  severity text not null check (severity in ('advisory','repair_required','dangerous')),
  status public.record_status not null default 'open',
  reported_by uuid not null references auth.users,
  reported_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.lubrication_schedules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants on delete cascade,
  asset_id uuid not null references public.assets on delete cascade,
  points text not null,
  lubricant text not null,
  interval_hours numeric,
  interval_days integer,
  warning_hours numeric,
  warning_days integer,
  active boolean not null default true,
  check (interval_hours is not null or interval_days is not null)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  tenant_id uuid references public.tenants,
  actor_id uuid references auth.users,
  product public.product_scope,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_tenant_member(p_tenant uuid, p_product public.product_scope)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.memberships m
    join public.tenant_products tp on tp.tenant_id=m.tenant_id and tp.product=p_product and tp.enabled
    where m.tenant_id=p_tenant and m.user_id=auth.uid() and m.active
      and (m.product is null or m.product=p_product)
  );
$$;

alter table public.assets enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.check_records enable row level security;
alter table public.defects enable row level security;
alter table public.lubrication_schedules enable row level security;

create policy assets_member_select on public.assets for select
using (public.is_tenant_member(tenant_id, product));
create policy checks_member_select on public.check_records for select
using (public.is_tenant_member(tenant_id, product));
create policy defects_member_select on public.defects for select
using (public.is_tenant_member(tenant_id, product));
create policy maintenance_member_select on public.maintenance_schedules for select
using (exists(select 1 from public.assets a where a.id=asset_id and a.tenant_id=maintenance_schedules.tenant_id and public.is_tenant_member(a.tenant_id,a.product)));
create policy lubrication_checkplant_select on public.lubrication_schedules for select
using (exists(select 1 from public.assets a where a.id=asset_id and a.product='checkplant' and a.tenant_id=lubrication_schedules.tenant_id and public.is_tenant_member(a.tenant_id,'checkplant')));

-- Write policies must be role-specific and tested before deployment. Service-role keys never belong in browser code.
