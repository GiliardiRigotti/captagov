# Arquitetura

## Visão final

O CaptaGov é um monólito modular. O Next.js App Router entrega a interface, rotas de servidor e Server Actions; um Postgres self-hosted (Docker em desenvolvimento) é acessado via Prisma; a autenticação é própria (Auth.js/Credentials, sessão JWT). Conectores externos só rodam no servidor.

```text
Navegador
  -> Next.js (Server Components, Server Actions, Route Handlers)
       -> Auth.js (sessão JWT por cookie; papel/tenant re-verificados no banco em src/lib/tenancy.ts)
       -> /admin (Super Admin): municípios, administradores, usuários, logs, dashboard global
       -> /dashboard (município): radar, documentos, usuários (admin municipal), dashboards por papel
       -> serviços de conectores / normalização / classificação / análise / auditoria
  -> Postgres (Docker local / gerenciado em produção) via Prisma
  -> Fontes públicas oficiais (somente via backend)

Container cron (docker-compose)
  -> aguarda GET /api/health responder (start do stack)
  -> dispara UMA sincronização inicial (Radar populado logo após o deploy)
  -> agenda CRON_SCHEDULE (padrão a cada 3h, America/Sao_Paulo) -> POST /api/cron/sync (CRON_SECRET)
       -> syncAllConnectors() sincroniza os conectores habilitados dos tenants ATIVOS
```

## Árvore alvo

```text
auth.ts / auth.config.ts  configuração Auth.js (config Edge-safe com os callbacks jwt/session compartilhados com o middleware)
prisma/schema.prisma       schema único, gera as migrations em prisma/migrations/
prisma/seed.ts             dados de desenvolvimento (super admin, admin municipal, tenant, secretarias e conectores default)
scripts/                   bootstrap-super-admin.mjs (start do container web em produção)
src/
  app/                    rotas, layouts, server actions e handlers
    admin/                área exclusiva do Super Admin (municípios, administradores, usuários, logs)
    dashboard/usuarios/    gestão de usuários pelo administrador municipal
    trocar-senha/          troca de senha (obrigatória no primeiro acesso/pós-reset)
    api/health/            health check (healthcheck do container web + espera do cron)
    api/cron/sync/         Route Handler que dispara a sincronização agendada
  components/             componentes compartilhados (app-shell, stat-card, charts SVG, pagination, forms)
  lib/prisma.ts           singleton do Prisma Client
  lib/roles.ts             papéis globais (SUPER_ADMIN/MUNICIPAL_ADMIN/USER) e rótulos pt-BR
  lib/tenancy.ts           isolamento de tenant + guards (getSessionContext, requireSuperAdmin, requireMunicipalAdmin)
  services/admin/          operações do Super Admin (municípios) e do admin municipal (usuários)
  services/audit.ts        trilha de auditoria com IP (logAudit nunca lança)
  services/organizations/  bootstrap de organização/secretaria + secretarias e conectores default
  services/connectors/     CKAN, Transferegov, TCE-SC, documentos e sync.ts (sincronização sem sessão, usada pelo cron)
  services/normalization/  modelo unificado e deduplicação
  services/classification/ regras por natureza do registro
  services/matching/       aderência explicável de 0 a 100
  types/                   contratos independentes das APIs
  validations/             esquemas Zod (inclui CPF/CNPJ/CEP/UF em br.ts)
docs/                      decisões e operação
```

## Modelo inicial

`tenants` é a raiz de isolamento (com `status` ATIVO/INATIVO e dados cadastrais: CNPJ, contato, endereço). `memberships` liga usuários a tenants e contém o papel, a secretaria e o cargo. Um tenant possui municípios; estes possuem secretarias, fundos e conselhos. Secretarias ligam áreas temáticas e necessidades. Todas as entidades de negócio carregam `tenantId`, timestamps e exclusão lógica quando aplicável. `audit_logs` registra mudanças (com IP) sem conteúdo sensível.

## Decisões — modelo de papéis (Super Admin)

- **Super Admin é uma flag no usuário (`users.is_super_admin`), não uma membership.** Ele não pertence a nenhum município, então um papel por tenant não o representaria. O enum `app_role` ficou intocado (remoção de valores de enum no Postgres é cirúrgica e arriscada); `ORGANIZATION_ADMIN` é o "Administrador do Município" e os novos usuários operacionais nascem `VIEWER`.
- **Um administrador ativo por município é invariante de banco**: índice parcial único `memberships_single_org_admin_idx (tenant_id) WHERE role='ORGANIZATION_ADMIN' AND active`, criado na migração `super_admin_foundation` (que antes rebaixa duplicados históricos, mantendo o mais antigo).
- **Os callbacks `jwt`/`session` moram em `auth.config.ts`** (não em `auth.ts`): o middleware instancia `NextAuth(authConfig)` separadamente e, sem isso, `req.auth.user.role` nunca chegaria ao Edge. Eles são puros — só copiam o que o `authorize()` calculou no sign-in.
- **JWT é fast-path, banco é a verdade.** O papel no token serve para o middleware e para montar menus sem custo; `getSessionContext()` re-deriva papel/tenant/status do banco em todo layout e todo guard de action. Inativar usuário ou município tem efeito no request seguinte, sem esperar o token expirar; tokens antigos (anteriores à feature) degradam para USER até um novo login.
- **Municípios novos nascem prontos**: transação única cria tenant + município + 8 secretarias padrão + conectores default (+ admin opcional com `must_change_password`), e um `after()` pós-resposta dispara `syncTenantConnectors()` — o Radar do município é populado sem esperar a próxima janela da cron.

## Decisões

- Sessão por cookie JWT via Auth.js (Credentials provider, senha com hash bcrypt); segredos nunca chegam ao navegador.
- **Isolamento de tenant é 100% aplicado em código**, não no banco. `src/lib/tenancy.ts` resolve a membership ativa do usuário e expõe `requireTenantMember`/`requireTenantRole`, chamados explicitamente no início de toda Server Action e todo carregamento de página que toca dados de um tenant. Isso é uma mudança deliberada em relação à fase anterior (que usava RLS do Postgres como backstop no banco): agora não há uma segunda camada de proteção caso uma query esqueça o filtro de `tenantId` — um bug em um único Server Action pode vazar dados entre tenants sem que o banco intervenha. Ver `docs/security.md` para o risco associado.
- Cadastro inicial é transacional via `bootstrapOrganization` (`src/services/organizations/bootstrap.ts`), eliminando estado parcial entre tenant, membro, município e conectores default.
- Zod valida entradas no limite do servidor; validação HTML melhora resposta imediata.
- Middleware usa uma config Auth.js separada e enxuta (`auth.config.ts`, sem Prisma/bcrypt) para rodar no Edge Runtime; a verificação de credenciais em si roda apenas no runtime Node.js (Server Actions), nunca no middleware.
- Deploy self-hosted requer `trustHost: true` no Auth.js (sem Vercel não há detecção automática de host confiável).
- **Sincronização de conectores é automática e roda fora da sessão de qualquer usuário.** Não há mais painel `/dashboard/conectores`. Um container `cron` (Alpine + busybox crond, definido em `docker-compose.yml`) chama `POST /api/cron/sync` no start do stack (sincronização inicial) e na agenda `CRON_SCHEDULE` (padrão a cada 3h); a rota é protegida por um segredo compartilhado (`CRON_SECRET`), não por autenticação de usuário, já que não existe usuário logado num disparo agendado. A lógica de sincronização em si (`src/services/connectors/sync.ts`) foi extraída para não depender de sessão/tenant do chamador — ela itera todos os conectores habilitados dos tenants ativos.
- **Por que um container cron em vez de `instrumentation.ts` + agendador in-process**: essa era a abordagem original, mas o Next.js (15.5.20) compila `instrumentation.ts` usando um bundler que não suporta módulos nativos do Node (`crypto`, e o que quer que o pacote de agendamento dependa) mesmo atrás de um guard `NEXT_RUNTIME==='nodejs'` — o guard é uma checagem de runtime, não elimina o código em tempo de build para esse artefato específico. A rota HTTP + cron externo contorna isso completamente e é, na prática, o mesmo padrão usado por cron jobs de plataformas como a Vercel.
