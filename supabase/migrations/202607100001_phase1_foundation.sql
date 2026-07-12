begin;
create extension if not exists pgcrypto;

do $$ begin
  create type public.organization_type as enum ('CITY_HALL','CONSULTANCY','MUNICIPAL_ASSOCIATION','PUBLIC_CONSORTIUM','NONPROFIT');
exception when duplicate_object then null;
end $$;
do $$ begin
  create type public.app_role as enum ('PLATFORM_ADMIN','ORGANIZATION_ADMIN','MUNICIPAL_MANAGER','CAPTURE_MANAGER','SECRETARIAT_MANAGER','PROJECT_EDITOR','TECHNICAL_REVIEWER','LEGAL_REVIEWER','FINANCIAL_REVIEWER','VIEWER');
exception when duplicate_object then null;
end $$;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 3 and 160),
  organization_type public.organization_type not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade, full_name text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, role public.app_role not null default 'VIEWER',
  active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(tenant_id,user_id)
);
create table if not exists public.municipalities (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120), state char(2) not null check (state = upper(state)),
  ibge_code char(7), population integer check (population is null or population >= 0), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique(tenant_id,ibge_code)
);
create table if not exists public.secretariats (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  municipality_id uuid not null references public.municipalities(id) on delete cascade, name text not null, acronym text, description text,
  is_suggested boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique(municipality_id,name)
);
create table if not exists public.thematic_areas (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, slug text not null, created_at timestamptz not null default now(), unique(tenant_id,slug)
);
create table if not exists public.secretariat_areas (
  secretariat_id uuid not null references public.secretariats(id) on delete cascade, thematic_area_id uuid not null references public.thematic_areas(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade, primary key(secretariat_id,thematic_area_id)
);
create table if not exists public.needs (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  secretariat_id uuid not null references public.secretariats(id) on delete cascade, title text not null, description text, priority smallint check(priority between 1 and 5), is_suggested boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table if not exists public.priority_projects (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  secretariat_id uuid references public.secretariats(id) on delete set null, name text not null, description text, status text not null default 'PLANNED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table if not exists public.funds (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  municipality_id uuid not null references public.municipalities(id) on delete cascade, name text not null, legal_basis text, active boolean,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table if not exists public.councils (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  municipality_id uuid not null references public.municipalities(id) on delete cascade, name text not null, legal_basis text, active boolean, last_meeting_at date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key, tenant_id uuid references public.tenants(id) on delete set null, actor_id uuid references auth.users(id) on delete set null,
  action text not null, entity_type text not null, entity_id uuid, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create index if not exists memberships_user_active_idx on public.memberships(user_id,active);
create index if not exists municipalities_tenant_idx on public.municipalities(tenant_id) where deleted_at is null;
create index if not exists secretariats_tenant_municipality_idx on public.secretariats(tenant_id,municipality_id) where deleted_at is null;
create index if not exists needs_tenant_secretariat_idx on public.needs(tenant_id,secretariat_id) where deleted_at is null;
create index if not exists audit_logs_tenant_created_idx on public.audit_logs(tenant_id,created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare table_name text; begin foreach table_name in array array['tenants','profiles','memberships','municipalities','secretariats','needs','priority_projects','funds','councils'] loop execute format('drop trigger if exists set_%I_updated_at on public.%I',table_name,table_name); execute format('create trigger set_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',table_name,table_name); end loop; end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.is_tenant_member(target_tenant uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships m where m.tenant_id=target_tenant and m.user_id=(select auth.uid()) and m.active)
$$;
create or replace function private.has_tenant_role(target_tenant uuid, allowed_roles public.app_role[]) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships m where m.tenant_id=target_tenant and m.user_id=(select auth.uid()) and m.active and m.role=any(allowed_roles))
$$;
grant usage on schema private to authenticated;
revoke all on function private.is_tenant_member(uuid) from public, anon;
revoke all on function private.has_tenant_role(uuid,public.app_role[]) from public, anon;
grant execute on function private.is_tenant_member(uuid) to authenticated;
grant execute on function private.has_tenant_role(uuid,public.app_role[]) to authenticated;

create or replace function public.bootstrap_organization(organization_name text, organization_type public.organization_type, municipality_name text, municipality_state text, municipality_ibge_code text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_tenant_id uuid; caller uuid := (select auth.uid());
begin
  if caller is null then raise exception 'authentication required'; end if;
  if exists(select 1 from public.memberships where user_id=caller) then raise exception 'user already belongs to an organization'; end if;
  insert into public.profiles(id) values(caller) on conflict(id) do nothing;
  insert into public.tenants(name,organization_type) values(organization_name,organization_type) returning id into new_tenant_id;
  insert into public.memberships(tenant_id,user_id,role) values(new_tenant_id,caller,'ORGANIZATION_ADMIN');
  insert into public.municipalities(tenant_id,name,state,ibge_code) values(new_tenant_id,municipality_name,upper(municipality_state),municipality_ibge_code);
  insert into public.audit_logs(tenant_id,actor_id,action,entity_type,entity_id) values(new_tenant_id,caller,'CREATE','tenant',new_tenant_id);
  return new_tenant_id;
end $$;
revoke all on function public.bootstrap_organization(text,public.organization_type,text,text,text) from public,anon;
grant execute on function public.bootstrap_organization(text,public.organization_type,text,text,text) to authenticated;

create or replace function public.create_secretariat_profile(target_municipality_id uuid, secretariat_name text, secretariat_acronym text default null, secretariat_description text default null, area_names text[] default '{}', need_names text[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare target_tenant uuid; new_secretariat uuid; area_name text; need_name text; area_id uuid;
begin
  select tenant_id into target_tenant from public.municipalities where id=target_municipality_id and deleted_at is null;
  if target_tenant is null or not private.has_tenant_role(target_tenant,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER','SECRETARIAT_MANAGER']::public.app_role[]) then raise exception 'access denied'; end if;
  insert into public.secretariats(tenant_id,municipality_id,name,acronym,description) values(target_tenant,target_municipality_id,trim(secretariat_name),nullif(trim(secretariat_acronym),''),nullif(trim(secretariat_description),'')) returning id into new_secretariat;
  foreach area_name in array area_names loop
    if trim(area_name) <> '' then
      insert into public.thematic_areas(tenant_id,name,slug) values(target_tenant,trim(area_name),lower(regexp_replace(trim(area_name),'[^a-zA-Z0-9]+','-','g'))) on conflict(tenant_id,slug) do update set name=excluded.name returning id into area_id;
      insert into public.secretariat_areas(secretariat_id,thematic_area_id,tenant_id) values(new_secretariat,area_id,target_tenant) on conflict do nothing;
    end if;
  end loop;
  foreach need_name in array need_names loop if trim(need_name) <> '' then insert into public.needs(tenant_id,secretariat_id,title) values(target_tenant,new_secretariat,trim(need_name)); end if; end loop;
  insert into public.audit_logs(tenant_id,actor_id,action,entity_type,entity_id) values(target_tenant,(select auth.uid()),'CREATE','secretariat',new_secretariat);
  return new_secretariat;
end $$;
revoke all on function public.create_secretariat_profile(uuid,text,text,text,text[],text[]) from public,anon;
grant execute on function public.create_secretariat_profile(uuid,text,text,text,text[],text[]) to authenticated;

do $$ declare table_name text; begin foreach table_name in array array['tenants','profiles','memberships','municipalities','secretariats','thematic_areas','secretariat_areas','needs','priority_projects','funds','councils','audit_logs'] loop execute format('alter table public.%I enable row level security',table_name); end loop; end $$;
drop policy if exists profiles_self_select on public.profiles;
drop policy if exists tenants_member_select on public.tenants;
drop policy if exists memberships_member_select on public.memberships;
create policy profiles_self_select on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy tenants_member_select on public.tenants for select to authenticated using ((select private.is_tenant_member(id)));
create policy memberships_member_select on public.memberships for select to authenticated using ((select private.is_tenant_member(tenant_id)));
do $$ declare table_name text; begin foreach table_name in array array['municipalities','secretariats','thematic_areas','secretariat_areas','needs','priority_projects','funds','councils'] loop
  execute format('drop policy if exists %I_member_select on public.%I',table_name,table_name);
  execute format('drop policy if exists %I_manager_insert on public.%I',table_name,table_name);
  execute format('drop policy if exists %I_manager_update on public.%I',table_name,table_name);
  execute format('create policy %I_member_select on public.%I for select to authenticated using ((select private.is_tenant_member(tenant_id)))',table_name,table_name);
  execute format('create policy %I_manager_insert on public.%I for insert to authenticated with check ((select private.has_tenant_role(tenant_id,array[''ORGANIZATION_ADMIN'',''MUNICIPAL_MANAGER'',''SECRETARIAT_MANAGER'']::public.app_role[])))',table_name,table_name);
  execute format('create policy %I_manager_update on public.%I for update to authenticated using ((select private.has_tenant_role(tenant_id,array[''ORGANIZATION_ADMIN'',''MUNICIPAL_MANAGER'',''SECRETARIAT_MANAGER'']::public.app_role[]))) with check ((select private.has_tenant_role(tenant_id,array[''ORGANIZATION_ADMIN'',''MUNICIPAL_MANAGER'',''SECRETARIAT_MANAGER'']::public.app_role[])))',table_name,table_name);
end loop; end $$;
drop policy if exists audit_member_select on public.audit_logs;
create policy audit_member_select on public.audit_logs for select to authenticated using ((select private.is_tenant_member(tenant_id)));

revoke all on table public.tenants, public.profiles, public.memberships, public.municipalities, public.secretariats,
  public.thematic_areas, public.secretariat_areas, public.needs, public.priority_projects, public.funds,
  public.councils, public.audit_logs from anon;
grant select on table public.tenants, public.profiles, public.memberships, public.municipalities, public.secretariats,
  public.thematic_areas, public.secretariat_areas, public.needs, public.priority_projects, public.funds,
  public.councils, public.audit_logs to authenticated;

commit;
notify pgrst, 'reload schema';
