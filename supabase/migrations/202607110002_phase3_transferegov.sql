begin;

alter table public.source_records add column if not exists classification text;
alter table public.source_records add column if not exists classification_evidence jsonb not null default '[]'::jsonb;

create table if not exists public.download_files (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
  connector_id uuid not null references public.connectors(id) on delete cascade, official_url text not null,
  file_name text not null, format text, size_bytes bigint, reference_period text, checksum text,
  last_imported_at timestamptz, discovered_at timestamptz not null default now(), metadata jsonb not null default '{}'::jsonb,
  unique(connector_id,official_url)
);
create index if not exists download_files_connector_idx on public.download_files(connector_id,discovered_at desc);
alter table public.download_files enable row level security;
drop policy if exists download_files_member_select on public.download_files;
drop policy if exists download_files_admin_write on public.download_files;
create policy download_files_member_select on public.download_files for select to authenticated using ((select private.is_tenant_member(tenant_id)));
create policy download_files_admin_write on public.download_files for all to authenticated
  using ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])))
  with check ((select private.has_tenant_role(tenant_id,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[])));
grant select,insert,update on public.download_files to authenticated;
revoke all on public.download_files from anon;

create or replace function public.initialize_phase3_connectors() returns integer language plpgsql security definer set search_path='' as $$
declare target_tenant uuid; inserted integer := 0;
begin
  select tenant_id into target_tenant from public.memberships where user_id=(select auth.uid()) and active order by created_at limit 1;
  if target_tenant is null or not private.has_tenant_role(target_tenant,array['ORGANIZATION_ADMIN','MUNICIPAL_MANAGER']::public.app_role[]) then raise exception 'access denied'; end if;
  insert into public.connectors(tenant_id,connector_key,name,source_type,configuration) values
    (target_tenant,'transferegov-especiais','Transferegov — Transferências Especiais','TRANSFEREGOV_ESPECIAIS',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/transferenciasespeciais','endpoints',jsonb_build_array('programa_especial','plano_acao_especial','documento_habil_especial','ordem_pagamento_ordem_bancaria_especial','historico_pagamento_especial','relatorio_gestao_especial','plano_trabalho_especial'))),
    (target_tenant,'transferegov-fundo-a-fundo','Transferegov — Fundo a Fundo','TRANSFEREGOV_FUNDO_A_FUNDO',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/fundoafundo','endpoints',jsonb_build_array('programa','programa_beneficiario','plano_acao','termo_adesao','empenho','relatorio_gestao'))),
    (target_tenant,'transferegov-ted','Transferegov — TED','TRANSFEREGOV_TED',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/ted','endpoints',jsonb_build_array('programa','plano_acao','termo_execucao','nota_credito','evento','programacao_financeira','trf'))),
    (target_tenant,'transferegov-parcerias','Transferegov — Parcerias','TRANSFEREGOV_PARCERIAS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/parcerias','endpoint','programa')),
    (target_tenant,'transferegov-downloads','Transferegov — Downloads','TRANSFEREGOV_DOWNLOADS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/downloads'))
  on conflict(tenant_id,connector_key) do update set name=excluded.name,source_type=excluded.source_type,configuration=excluded.configuration,enabled=true;
  get diagnostics inserted = row_count;
  return inserted;
end $$;
revoke all on function public.initialize_phase3_connectors() from public,anon;
grant execute on function public.initialize_phase3_connectors() to authenticated;

create or replace function private.seed_system_connectors() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.connectors(tenant_id,connector_key,name,source_type,configuration) values
    (new.id,'tcesc-municipios','TCE-SC — Municípios','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/municipios.php')),
    (new.id,'tcesc-unidades-gestoras','TCE-SC — Unidades gestoras','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/unidades-gestoras.php')),
    (new.id,'transferegov-especiais','Transferegov — Transferências Especiais','TRANSFEREGOV_ESPECIAIS',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/transferenciasespeciais','endpoints',jsonb_build_array('programa_especial','plano_acao_especial','documento_habil_especial','ordem_pagamento_ordem_bancaria_especial','historico_pagamento_especial','relatorio_gestao_especial','plano_trabalho_especial'))),
    (new.id,'transferegov-fundo-a-fundo','Transferegov — Fundo a Fundo','TRANSFEREGOV_FUNDO_A_FUNDO',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/fundoafundo','endpoints',jsonb_build_array('programa','programa_beneficiario','plano_acao','termo_adesao','empenho','relatorio_gestao'))),
    (new.id,'transferegov-ted','Transferegov — TED','TRANSFEREGOV_TED',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/ted','endpoints',jsonb_build_array('programa','plano_acao','termo_execucao','nota_credito','evento','programacao_financeira','trf'))),
    (new.id,'transferegov-parcerias','Transferegov — Parcerias','TRANSFEREGOV_PARCERIAS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/parcerias','endpoint','programa')),
    (new.id,'transferegov-downloads','Transferegov — Downloads','TRANSFEREGOV_DOWNLOADS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/downloads'))
  on conflict(tenant_id,connector_key) do update set name=excluded.name,source_type=excluded.source_type,configuration=excluded.configuration,enabled=true;
  return new;
end $$;
drop trigger if exists seed_system_connectors_after_tenant on public.tenants;
create trigger seed_system_connectors_after_tenant after insert on public.tenants for each row execute function private.seed_system_connectors();
do $$ declare tenant_row record; begin for tenant_row in select id from public.tenants where deleted_at is null loop
  insert into public.connectors(tenant_id,connector_key,name,source_type,configuration) values
    (tenant_row.id,'tcesc-municipios','TCE-SC — Municípios','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/municipios.php')),
    (tenant_row.id,'tcesc-unidades-gestoras','TCE-SC — Unidades gestoras','TCE_SC',jsonb_build_object('endpoint','https://servicos.tcesc.tc.br/endpoints-portal-transparencia/unidades-gestoras.php')),
    (tenant_row.id,'transferegov-especiais','Transferegov — Transferências Especiais','TRANSFEREGOV_ESPECIAIS',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/transferenciasespeciais','endpoints',jsonb_build_array('programa_especial','plano_acao_especial','documento_habil_especial','ordem_pagamento_ordem_bancaria_especial','historico_pagamento_especial','relatorio_gestao_especial','plano_trabalho_especial'))),
    (tenant_row.id,'transferegov-fundo-a-fundo','Transferegov — Fundo a Fundo','TRANSFEREGOV_FUNDO_A_FUNDO',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/fundoafundo','endpoints',jsonb_build_array('programa','programa_beneficiario','plano_acao','termo_adesao','empenho','relatorio_gestao'))),
    (tenant_row.id,'transferegov-ted','Transferegov — TED','TRANSFEREGOV_TED',jsonb_build_object('baseUrl','https://api.transferegov.gestao.gov.br/ted','endpoints',jsonb_build_array('programa','plano_acao','termo_execucao','nota_credito','evento','programacao_financeira','trf'))),
    (tenant_row.id,'transferegov-parcerias','Transferegov — Parcerias','TRANSFEREGOV_PARCERIAS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/parcerias','endpoint','programa')),
    (tenant_row.id,'transferegov-downloads','Transferegov — Downloads','TRANSFEREGOV_DOWNLOADS',jsonb_build_object('baseUrl','https://api-publica.transferegov.gestao.gov.br/downloads'))
  on conflict(tenant_id,connector_key) do update set name=excluded.name,source_type=excluded.source_type,configuration=excluded.configuration,enabled=true;
end loop; end $$;

commit;
notify pgrst,'reload schema';
