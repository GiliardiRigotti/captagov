begin;

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  source_connector_id uuid not null references public.connectors(id) on delete cascade, source_record_id text not null,
  source_name text not null, source_url text not null, source_updated_at timestamptz, collected_at timestamptz not null default now(),
  title text not null, description text, object text, classification text not null, modality text,
  grantor_name text, grantor_code text, beneficiary_name text, beneficiary_document text,
  jurisdiction text not null check(jurisdiction in ('federal','state','municipal','other')), state char(2),
  municipality_code text, municipality_name text, eligible_entity_types text[] not null default '{}',
  thematic_areas text[] not null default '{}', keywords text[] not null default '{}', total_value numeric,
  minimum_value numeric, maximum_value numeric, counterpart_required boolean, counterpart_description text,
  opening_date date, closing_date date, status text not null, raw_data_reference text not null,
  confidence_score smallint not null default 50 check(confidence_score between 0 and 100),
  validation_status text not null default 'AUTOMATICALLY_ANALYZED', classification_evidence jsonb not null default '[]'::jsonb,
  warning text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique(source_connector_id,source_record_id)
);
create table if not exists public.opportunity_sources (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  source_connector_id uuid not null references public.connectors(id) on delete cascade, source_record_id text not null,
  source_url text not null, evidence jsonb not null default '[]'::jsonb, created_at timestamptz not null default now(),
  unique(opportunity_id,source_connector_id,source_record_id)
);
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  secretariat_id uuid not null references public.secretariats(id) on delete cascade, score smallint not null check(score between 0 and 100),
  confidence text not null, met_criteria jsonb not null default '[]'::jsonb, unmet_criteria jsonb not null default '[]'::jsonb,
  unknown_criteria jsonb not null default '[]'::jsonb, evidence jsonb not null default '[]'::jsonb,
  risks jsonb not null default '[]'::jsonb, recommendation text not null, calculated_at timestamptz not null default now(),
  unique(opportunity_id,secretariat_id)
);
create table if not exists public.opportunity_favorites (
  tenant_id uuid not null references public.tenants(id) on delete cascade, opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), primary key(opportunity_id,user_id)
);

create index if not exists opportunities_tenant_classification_idx on public.opportunities(tenant_id,classification) where deleted_at is null;
create index if not exists opportunities_closing_date_idx on public.opportunities(tenant_id,closing_date) where deleted_at is null;
create index if not exists opportunities_search_idx on public.opportunities using gin(to_tsvector('portuguese',coalesce(title,'')||' '||coalesce(description,'')));
create index if not exists matches_secretariat_score_idx on public.matches(secretariat_id,score desc);

drop trigger if exists set_opportunities_updated_at on public.opportunities;
create trigger set_opportunities_updated_at before update on public.opportunities for each row execute function public.set_updated_at();
alter table public.opportunities enable row level security; alter table public.opportunity_sources enable row level security;
alter table public.matches enable row level security; alter table public.opportunity_favorites enable row level security;

do $$ declare t text; begin foreach t in array array['opportunities','opportunity_sources','matches','opportunity_favorites'] loop
  execute format('drop policy if exists %I_member_select on public.%I',t,t);
  execute format('drop policy if exists %I_manager_write on public.%I',t,t);
  execute format('create policy %I_member_select on public.%I for select to authenticated using ((select private.is_tenant_member(tenant_id)))',t,t);
  execute format('create policy %I_manager_write on public.%I for all to authenticated using ((select private.has_tenant_role(tenant_id,array[''ORGANIZATION_ADMIN'',''MUNICIPAL_MANAGER'',''CAPTURE_MANAGER'',''SECRETARIAT_MANAGER'']::public.app_role[]))) with check ((select private.has_tenant_role(tenant_id,array[''ORGANIZATION_ADMIN'',''MUNICIPAL_MANAGER'',''CAPTURE_MANAGER'',''SECRETARIAT_MANAGER'']::public.app_role[])))',t,t);
end loop; end $$;
drop policy if exists favorites_own_write on public.opportunity_favorites;
create policy favorites_own_write on public.opportunity_favorites for all to authenticated using(user_id=(select auth.uid()) and (select private.is_tenant_member(tenant_id))) with check(user_id=(select auth.uid()) and (select private.is_tenant_member(tenant_id)));

grant select,insert,update on public.opportunities,public.opportunity_sources,public.matches to authenticated;
grant select,insert,delete on public.opportunity_favorites to authenticated;
revoke all on public.opportunities,public.opportunity_sources,public.matches,public.opportunity_favorites from anon;
commit;
notify pgrst,'reload schema';
