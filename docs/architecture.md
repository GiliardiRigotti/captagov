# Arquitetura

## Visão final

O CaptaGov é um monólito modular implantável na Vercel. O Next.js App Router entrega a interface e rotas de servidor; o Supabase hospedado fornece Auth, PostgreSQL e Storage. A fronteira do tenant existe no banco (RLS) e também é filtrada na aplicação. Conectores externos só rodam no servidor.

```text
Navegador
  -> Next.js (Server Components, Server Actions, Route Handlers)
       -> autenticação SSR por cookies
       -> módulos de organização, radar, documentos e projetos
       -> serviços de conectores / normalização / classificação / análise
  -> Supabase hospedado
       -> Auth
       -> PostgreSQL + RLS
       -> Storage privado + URLs assinadas
  -> Fontes públicas oficiais (somente via backend)
```

## Árvore alvo

```text
src/
  app/                    rotas, layouts, server actions e handlers
  components/             componentes compartilhados e acessíveis
  features/               módulos de organização, radar, análise e projetos
  lib/supabase/            clientes browser/server e utilitários
  services/connectors/     CKAN, Transferegov, TCE-SC e documentos
  services/normalization/  modelo unificado e deduplicação
  services/classification/ regras por natureza do registro
  services/matching/       aderência explicável de 0 a 100
  services/summarization/  análise determinística e evidências
  types/                   contratos independentes das APIs
  validations/             esquemas Zod
supabase/migrations/       esquema, funções, índices e RLS versionados
docs/                      decisões e operação
```

## Modelo inicial

`tenants` é a raiz de isolamento. `memberships` liga usuários a tenants e contém o papel. Um tenant possui municípios; estes possuem secretarias, fundos e conselhos. Secretarias ligam áreas temáticas e necessidades. Todas as entidades de negócio carregam `tenant_id`, timestamps e exclusão lógica quando aplicável. `audit_logs` registra mudanças sem conteúdo sensível.

A migration da Fase 1 cria: `tenants`, `profiles`, `memberships`, `municipalities`, `secretariats`, `thematic_areas`, `secretariat_areas`, `needs`, `priority_projects`, `funds`, `councils` e `audit_logs`. Tabelas de fontes, oportunidades, análises, documentos e projetos entram nas fases que as utilizam para evitar esquema não exercitado.

## Decisões

- Sessão por cookie com `@supabase/ssr`; chaves privadas nunca chegam ao navegador.
- RLS consulta associação ativa em função `security definer` no schema privado, com `search_path` vazio.
- Cadastro inicial é transacional via `bootstrap_organization`, eliminando estado parcial entre tenant, membro e município.
- Zod valida entradas no limite do servidor; validação HTML melhora resposta imediata.
- O MVP não depende de IA paga, Redis, banco local, Docker ou ferramenta global.
