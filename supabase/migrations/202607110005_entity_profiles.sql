begin;
alter table public.secretariats add column if not exists competencies text[] not null default '{}';
alter table public.secretariats add column if not exists keywords text[] not null default '{}';
alter table public.secretariats add column if not exists excluded_keywords text[] not null default '{}';
create index if not exists secretariats_competencies_idx on public.secretariats using gin(competencies);
create index if not exists secretariats_keywords_idx on public.secretariats using gin(keywords);
grant insert,update on public.municipalities,public.secretariats,public.thematic_areas,public.secretariat_areas,public.needs to authenticated;
commit;
notify pgrst,'reload schema';
