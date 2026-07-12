-- Dados exclusivamente de desenvolvimento. Execute após criar a organização e substitua o UUID.
-- Os registros ficam marcados como sugestões editáveis, nunca como verdade institucional.
do $$
declare target_tenant uuid := '00000000-0000-0000-0000-000000000000'; target_municipality uuid; target_secretariat uuid; item text;
begin
  if target_tenant = '00000000-0000-0000-0000-000000000000' then raise notice 'Seed ignorado: informe target_tenant explicitamente.'; return; end if;
  select id into target_municipality from public.municipalities where tenant_id=target_tenant and name='Balneário Camboriú';
  if target_municipality is null then insert into public.municipalities(tenant_id,name,state,ibge_code) values(target_tenant,'Balneário Camboriú','SC','4202008') returning id into target_municipality; end if;
  insert into public.secretariats(tenant_id,municipality_id,name,is_suggested) values(target_tenant,target_municipality,'Secretaria de Governo Municipal',true) on conflict(municipality_id,name) do update set is_suggested=true returning id into target_secretariat;
  foreach item in array array['gestão pública','modernização administrativa','governo digital','transformação digital','inovação pública','cidades inteligentes','participação social','transparência','integração de dados','atendimento ao cidadão','infraestrutura institucional','capacitação de servidores','defesa civil','articulação governamental','desenvolvimento regional'] loop
    insert into public.thematic_areas(tenant_id,name,slug) values(target_tenant,item,replace(item,' ','-')) on conflict(tenant_id,slug) do nothing;
  end loop;
  foreach item in array array['desenvolvimento e modernização de sistemas','integração de bases','digitalização de serviços','aquisição de equipamentos','capacitação','implantação de laboratório de inovação','melhoria de atendimento','monitoramento climático','governança de dados','melhoria de processos'] loop
    insert into public.needs(tenant_id,secretariat_id,title,is_suggested) values(target_tenant,target_secretariat,item,true);
  end loop;
end $$;
