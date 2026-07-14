# Arquitetura

## Visão final

O CaptaGov é um monólito modular. O Next.js App Router entrega a interface, rotas de servidor e Server Actions; um Postgres self-hosted (Docker em desenvolvimento) é acessado via Prisma; a autenticação é própria (Auth.js/Credentials, sessão JWT). Conectores externos só rodam no servidor.

```text
Navegador
  -> Next.js (Server Components, Server Actions, Route Handlers)
       -> Auth.js (sessão JWT por cookie, verificação em src/lib/tenancy.ts)
       -> módulos de organização, radar, documentos e projetos
       -> serviços de conectores / normalização / classificação / análise
  -> Postgres (Docker local / gerenciado em produção) via Prisma
  -> Fontes públicas oficiais (somente via backend)

Container cron (docker-compose)
  -> POST /api/cron/sync às 00h e 12h (America/Sao_Paulo), autenticado por CRON_SECRET
       -> syncAllConnectors() sincroniza todos os conectores habilitados, de todos os tenants
```

## Árvore alvo

```text
auth.ts / auth.config.ts  configuração Auth.js (config Edge-safe separada do provider Credentials)
prisma/schema.prisma       schema único, gera as migrations em prisma/migrations/
prisma/seed.ts             dados de desenvolvimento (usuário, tenant, conectores default)
src/
  app/                    rotas, layouts, server actions e handlers
  components/             componentes compartilhados e acessíveis
  lib/prisma.ts           singleton do Prisma Client
  lib/tenancy.ts           isolamento de tenant + checagem de papel (substitui a RLS)
  services/organizations/  bootstrap de organização/secretaria (substitui as RPCs)
  services/connectors/     CKAN, Transferegov, TCE-SC, documentos e sync.ts (sincronização sem sessão, usada pelo cron)
  app/api/cron/sync/       Route Handler que dispara a sincronização agendada
  services/normalization/  modelo unificado e deduplicação
  services/classification/ regras por natureza do registro
  services/matching/       aderência explicável de 0 a 100
  types/                   contratos independentes das APIs
  validations/             esquemas Zod
docs/                      decisões e operação
```

## Modelo inicial

`tenants` é a raiz de isolamento. `memberships` liga usuários a tenants e contém o papel. Um tenant possui municípios; estes possuem secretarias, fundos e conselhos. Secretarias ligam áreas temáticas e necessidades. Todas as entidades de negócio carregam `tenantId`, timestamps e exclusão lógica quando aplicável. `audit_logs` registra mudanças sem conteúdo sensível.

## Decisões

- Sessão por cookie JWT via Auth.js (Credentials provider, senha com hash bcrypt); segredos nunca chegam ao navegador.
- **Isolamento de tenant é 100% aplicado em código**, não no banco. `src/lib/tenancy.ts` resolve a membership ativa do usuário e expõe `requireTenantMember`/`requireTenantRole`, chamados explicitamente no início de toda Server Action e todo carregamento de página que toca dados de um tenant. Isso é uma mudança deliberada em relação à fase anterior (que usava RLS do Postgres como backstop no banco): agora não há uma segunda camada de proteção caso uma query esqueça o filtro de `tenantId` — um bug em um único Server Action pode vazar dados entre tenants sem que o banco intervenha. Ver `docs/security.md` para o risco associado.
- Cadastro inicial é transacional via `bootstrapOrganization` (`src/services/organizations/bootstrap.ts`), eliminando estado parcial entre tenant, membro, município e conectores default.
- Zod valida entradas no limite do servidor; validação HTML melhora resposta imediata.
- Middleware usa uma config Auth.js separada e enxuta (`auth.config.ts`, sem Prisma/bcrypt) para rodar no Edge Runtime; a verificação de credenciais em si roda apenas no runtime Node.js (Server Actions), nunca no middleware.
- Deploy self-hosted requer `trustHost: true` no Auth.js (sem Vercel não há detecção automática de host confiável).
- **Sincronização de conectores é automática e roda fora da sessão de qualquer usuário.** Não há mais painel `/dashboard/conectores`. Um container `cron` (Alpine + busybox crond, definido em `docker-compose.yml`) chama `POST /api/cron/sync` duas vezes ao dia; a rota é protegida por um segredo compartilhado (`CRON_SECRET`), não por autenticação de usuário, já que não existe usuário logado num disparo agendado. A lógica de sincronização em si (`src/services/connectors/sync.ts`) foi extraída para não depender de sessão/tenant do chamador — ela itera todos os conectores habilitados de todos os tenants.
- **Por que um container cron em vez de `instrumentation.ts` + agendador in-process**: essa era a abordagem original, mas o Next.js (15.5.20) compila `instrumentation.ts` usando um bundler que não suporta módulos nativos do Node (`crypto`, e o que quer que o pacote de agendamento dependa) mesmo atrás de um guard `NEXT_RUNTIME==='nodejs'` — o guard é uma checagem de runtime, não elimina o código em tempo de build para esse artefato específico. A rota HTTP + cron externo contorna isso completamente e é, na prática, o mesmo padrão usado por cron jobs de plataformas como a Vercel.
