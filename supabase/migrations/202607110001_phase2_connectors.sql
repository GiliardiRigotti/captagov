begin;

do $$ begin create type public.connector_status as enum ('NOT_TESTED','HEALTHY','DEGRADED','ERROR','DISABLED'); exception when duplicate_object then null; end $$;
do $$ begin create type public.connector_run_status as enum ('RUNNING','SUCCESS','PARTIAL','FAILED'); exception when duplicate_object then null; end $$;

create table if not exists public.connectors (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  connector_key text not null, name text not null, source_type text not null, enabled boolean not null default true,
  status public.connector_status not null default 'NOT_TESTED', configuration jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz, last_synced_at timestamptz, last_error_code text, last_error_message text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(tenant_id,connector_key)
);
create table if not exists public.connector_runs (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  connector_id uuid not null references public.connectors(id) on delete cascade, operation text not null,
  status public.connector_run_status not null default 'RUNNING', started_at timestamptz not null default now(), finished_at timestamptz,
  duration_ms integer, received_count integer not null default 0, inserted_count integer not null default 0,
  updated_count integer not null default 0, ignored_count integer not null default 0, error_count integer not null default 0,
  summary jsonb not null default '{}'::jsonb, created_by uuid references auth.users(id) on delete set null
);
create table if not exists public.source_records (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  connector_id uuid not null references public.connectors(id) on delete cascade, source_record_id text not null,
  source_url text not null, source_updated_at timestamptz, collected_at timestamptz not null default now(),
  record_kind text not null, title text, raw_data jsonb not null, normalized_data jsonb,
  content_hash text not null, validation_status text not null default 'NOT_ANALYZED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(connector_id,source_record_id)
);
create table if not exists public.connector_record_errors (
  id bigint generated always as identity primary key, tenant_id uuid not null references public.tenants(id) on delete cascade,
  connector_run_id uuid not null references public.connector_runs(id) on delete cascade, source_record_id text,
  error_code text not null, message text not null, created_at timestamptz not null default now()
);

create index if not exists connectors_tenant_idx on public.connectors(tenant_id,enabled);
create index if not exists connector_runs_connector_started_idx on public.connector_runs(connector_id,started_at desc);
create index if not exists source_records_tenant_kind_idx on public.source_records(tenant_id,record_kind);
create index if not exists source_records_collected_idx on public.source_records(connector_id,collected_at desc);
create index if not exists connector_record_errors_run_idx on public.connector_record_errors(connector_run_id);

drop trigger if exists set_connectors_updated_at on public.connectors;
drop trigger if exists set_source_records_updated_at on public.source_records;
create trigger set_connectors_updated_at before update on public.connectors for each row execute function public.set_updated_at();
create trigger set_source_records_updated_at before update on public.source_records for each row execute function public.set_updated_at();

alter table public.connectors enable row level security;
alter table public.connector_runs enable row level security;
alter table public.source_records enable row level security;
alter table public.connector_record_errors enable row level security;

drop policy if exists connectors_member_select on public.connectors;
drop policy if exists connector_runs_member_select on public.connector_runs;
drop policy if exists source_records_member_select on public.source_records;
drop policy if exists connector_errors_member_select on public.connector_record_errors;
drop policy if exists connectors_admin_write on public.connectors;
drop policy if exists connector_runs_admin_write on public.connector_runs;
drop policy if exists source_records_admin_write on public.source_records;
drop policy if exists connector_errors_admin_write on public.connector_record_errors;
create policy connectors_member_select on public.connectors for select to authenticated using ((select private.is_tenant_member(tenant_id)));
create policy connector_runs_member_select on public.connector_runs for select to authenticated using ((select private.is_tenant_member(tenant_id)));
create policy source_records_member_select on public.source_records for select to authenticated using ((select private.is_tenant_member(tenant_id)));
create policy connector_errors_member_select on public.connector_record_errors for select to authenticated using ((select private.is_tenant_member(tenant_id)));

create policy connectors_admin_write on public.connectors for all to authenticated
  using ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])))
  with check ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])));
create policy connector_runs_admin_write on public.connector_runs for all to authenticated
  using ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])))
  with check ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])));
create policy source_records_admin_write on public.source_records for all to authenticated
  using ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])))
  with check ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])));
create policy connector_errors_admin_write on public.connector_record_errors for all to authenticated
  using ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])))
  with check ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])));

grant select,insert,update on public.connectors,public.connector_runs,public.source_records,public.connector_record_errors to authenticated;
grant usage,select on sequence public.connector_record_errors_id_seq to authenticated;
revoke all on public.connectors,public.connector_runs,public.source_records,public.connector_record_errors from anon;

create or replace function public.initialize_phase2_connectors() returns integer language plpgsql security definer set search_path='' as $$
declare target_tenant uuid; inserted integer := 0;
begin
  select tenant_id into target_tenant from public.memberships where user_id=(select auth.uid()) and active order by created_at limit 1;
  if target_tenant is null or not private.has_tenant_role(target_tenant,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[]) then raise exception 'access denied'; end if;
  insert into public.connectors(tenant_id,connector_key,name,source_type,configuration) values
    (target_tenant,'tcesc-municipios','TCE-SC — Municípios','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/municipios.php')),
    (target_tenant,'tcesc-unidades-gestoras','TCE-SC — Unidades gestoras','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/unidades-gestoras.php'))
  on conflict(tenant_id,connector_key) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end $$;
revoke all on function public.initialize_phase2_connectors() from public,anon;
grant execute on function public.initialize_phase2_connectors() to authenticated;

commit;
notify pgrst,'reload schema';
