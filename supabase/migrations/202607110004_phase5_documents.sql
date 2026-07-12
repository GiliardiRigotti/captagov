begin;
create table if not exists public.official_documents (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
 opportunity_id uuid references public.opportunities(id) on delete cascade, source_connector_id uuid references public.connectors(id) on delete cascade,
 source_record_id text, title text not null, document_type text not null default 'OTHER', purpose text not null default 'Consultar regras e evidências oficiais',
 official_url text not null, mime_type text, file_name text, source_name text not null, source_agency text,
 source_updated_at timestamptz, discovered_at timestamptz not null default now(), validation_status text not null default 'OFFICIAL_SOURCE',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 unique(tenant_id,official_url)
);
alter table public.official_documents add column if not exists source_connector_id uuid references public.connectors(id) on delete cascade;
alter table public.official_documents add column if not exists source_record_id text;
alter table public.official_documents add column if not exists document_type text not null default 'OTHER';
alter table public.official_documents add column if not exists purpose text not null default 'Consultar regras e evidências oficiais';
alter table public.official_documents add column if not exists file_name text;
alter table public.official_documents add column if not exists source_name text not null default 'Fonte oficial';
alter table public.official_documents add column if not exists source_updated_at timestamptz;
alter table public.official_documents add column if not exists discovered_at timestamptz not null default now();
alter table public.official_documents add column if not exists validation_status text not null default 'OFFICIAL_SOURCE';
alter table public.official_documents alter column mime_type drop not null;
alter table public.official_documents drop constraint if exists official_documents_mime_type_check;
create unique index if not exists official_documents_tenant_url_uidx on public.official_documents(tenant_id,official_url);
create index if not exists official_documents_opportunity_idx on public.official_documents(opportunity_id) where deleted_at is null;
create index if not exists official_documents_filters_idx on public.official_documents(tenant_id,document_type,source_name) where deleted_at is null;
drop trigger if exists set_official_documents_updated_at on public.official_documents;
create trigger set_official_documents_updated_at before update on public.official_documents for each row execute function public.set_updated_at();
alter table public.official_documents enable row level security;
drop policy if exists official_documents_member_select on public.official_documents;
drop policy if exists official_documents_manager_write on public.official_documents;
create policy official_documents_member_select on public.official_documents for select to authenticated using((select private.is_tenant_member(tenant_id)));
create policy official_documents_manager_write on public.official_documents for all to authenticated using((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER','CAPTURE_MANAGER','SECRETARIAT_MANAGER']::public.app_role[]))) with check((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER','CAPTURE_MANAGER','SECRETARIAT_MANAGER']::public.app_role[])));
grant select,insert,update on public.official_documents to authenticated;
revoke all on public.official_documents from anon;
commit;
notify pgrst,'reload schema';
