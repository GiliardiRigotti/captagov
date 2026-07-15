# Implementação — Super Admin, Administração Municipal e Correção do Deploy

> Registro da implementação realizada em 14/07/2026, conforme plano aprovado.
> Verificação final: `lint ✔ · typecheck ✔ · 57 testes ✔ · build de produção ✔`.

## Objetivo

Introduzir três níveis de acesso mantendo o isolamento multi-tenant garantido no backend, e corrigir o problema do Radar de Oportunidades subir vazio após o deploy no Docker.

| Perfil | Representação no banco | Escopo |
|---|---|---|
| `SUPER_ADMIN` | `users.is_super_admin = true` (sem membership) | Plataforma inteira (`/admin`); não pertence a município |
| `MUNICIPAL_ADMIN` | membership `ORGANIZATION_ADMIN` (máx. 1 ativa por tenant — índice parcial único) | Somente o próprio município |
| `USER` | Demais memberships (novos usuários nascem `VIEWER`) | Área operacional do próprio município |

Camadas de proteção (o banco é sempre a fonte da verdade):

1. **Middleware (Edge)** — fast-path pelo papel no JWT; barra deslogados e afasta papéis errados de `/admin` e `/dashboard`.
2. **Layouts/páginas** — `getSessionContext()` recalcula papel/tenant/status **no banco** a cada request (inativação tem efeito imediato).
3. **Server actions/serviços** — `requireSuperAdmin()` / `requireMunicipalAdmin()` dentro de cada serviço; esconder botão nunca substitui o guard.

---

## Fase 1 — Fundação de dados

**Migração** `prisma/migrations/20260714192941_super_admin_foundation/` (100% aditiva, aplicada em banco existente sem perda):

- `User` += `cpf` (único), `phone`, `active`, `isSuperAdmin`, `lastAccessAt`, `mustChangePassword`
- `Tenant` += `status` (`TenantStatus` ATIVO/INATIVO), `cnpj` (único), `email`, `phone`, `addressLine`, `addressCity`, `zipCode`
- `Membership` += `secretariatId` (FK → `Secretariat`, SetNull), `position` (cargo)
- `AuditLog` += `ipAddress`
- SQL manual: rebaixamento de admins duplicados (mantém o mais antigo) + índice parcial único
  `memberships_single_org_admin_idx (tenant_id) WHERE role='ORGANIZATION_ADMIN' AND active`

**Arquivos:** `prisma/schema.prisma`, `src/services/organizations/default-secretariats.ts` (8 secretarias padrão: Saúde, Educação, Obras, Administração, Agricultura, Assistência Social, Meio Ambiente, Fazenda), `src/services/organizations/bootstrap.ts` (cria as 8 no onboarding), `prisma/seed.ts` (super admin dev + secretarias).

## Fase 2 — Papéis e validações puras

- `src/lib/roles.ts` — `GlobalRole`, `computeGlobalRole()`, rótulos pt-BR (`ORGANIZATION_ADMIN` → "Administrador do Município").
- `src/lib/action-state.ts` — `ActionState` centralizado (campo `data` para valores de exibição única).
- `src/validations/br.ts` — CPF/CNPJ **com dígito verificador**, CEP, UF (27), telefone; normalização dígitos-somente; `optionalField()` para FormData.
- `src/validations/admin.ts` — schemas de município (com bloco opcional do admin), usuário municipal e troca de senha.
- `src/lib/format.ts` — `formatCpf`, `maskCpf` (LGPD: `***.982.247-**`), `formatCnpj`, `formatPhone`, `formatCep`, datas pt-BR.
- `src/lib/charts.ts` — `groupByMonth`/`groupByDay` para os gráficos.
- Testes vitest para tudo (57 no total do projeto).

## Fase 3 — Sessão enriquecida, auditoria e troca de senha

- `auth.config.ts` — **callbacks `jwt`/`session` movidos para cá** (o middleware instancia `NextAuth(authConfig)` separadamente; sem isso `req.auth.user.role` não existiria no Edge). Sessão expõe `role`, `tenantId`, `mustChangePassword`.
- `auth.ts` — `authorize()` bloqueia usuário inativo e município inativo/excluído; atualiza `lastAccessAt`; audita `LOGIN` e `LOGIN_FAILED` (com motivo: `unknown_user`, `wrong_password`, `inactive_user`, `inactive_tenant`) — no `authorize()` para cobrir também sign-ins diretos na API.
- `src/services/audit.ts` — `logAudit()` (nunca lança; nunca recebe senha) + `getClientIp()` (`x-forwarded-for`); 13 ações auditadas com rótulos pt-BR.
- `src/app/auth/signout/route.ts` — audita `LOGOUT` antes de limpar o cookie.
- `/trocar-senha` (`page.tsx` + `actions.ts` + `change-password-form.tsx`) — troca obrigatória no 1º acesso/pós-reset; redirect por papel ao concluir.

## Fase 4 — Guards, AppShell por papel e esqueleto `/admin`

- `src/lib/tenancy.ts` += `getSessionContext()`, `requireSuperAdmin()`, `requireMunicipalAdmin(tenantId?)` (tenant **sempre** da sessão, nunca de formulário). Helpers antigos preservados.
- `src/middleware.ts` — gates por papel; tokens antigos degradam para `USER`.
- `src/components/app-shell.tsx` — refatorado para receber `links`/`title`/`subtitle`/`userName` (mesma estética navy/teal).
- `src/app/dashboard/layout.tsx` — menu por papel (+ "Usuários" para admin municipal); aviso bloqueante "Município inativo".
- `src/app/admin/layout.tsx` — re-verificação no banco; menu: Dashboard · Municípios · Administradores · Usuários · Logs.

## Fase 5 — Componentes reutilizáveis (design system)

`stat-card`, `status-badge`, `pagination` (extraída do Radar, que passou a usá-la — sem regressão), `confirm-submit` (confirmação antes de excluir/inativar), `field-errors`, `reset-password-button` (exibe a senha temporária **uma única vez**), `charts/bar-list` e `charts/trend-chart` (**SVG server-side, zero dependências novas**, cores do design system).

## Fase 6 — Super Admin: Municípios

- `src/services/admin/municipalities.ts` — todas as funções iniciam com `requireSuperAdmin()` e auditam:
  - `createMunicipalityWithAdmin` — transação única: tenant (CITY_HALL) + município + 8 secretarias + conectores default + admin opcional (`mustChangePassword=true`); pós-commit, `after()` dispara `syncTenantConnectors()` → **o Radar do município nasce populado**.
  - `updateMunicipality`, `setMunicipalityStatus`, `createMunicipalityAdmin` (recusa 2º admin; o índice parcial cobre corrida), `resetMunicipalityAdminPassword` (senha temporária `crypto.randomBytes`, nunca logada).
- `src/services/admin/errors.ts` — P2002 → mensagens amigáveis (e-mail/CPF/CNPJ/IBGE duplicados).
- `src/services/connectors/sync.ts` — pula tenants INATIVOS; nova `syncTenantConnectors(tenantId)`.
- Telas: `/admin/municipios` (filtros nome/UF/status + paginação + ativar/inativar), `/admin/municipios/novo` (form com seção opcional "Administrador inicial"), `/admin/municipios/[id]` (edição, admin, reset de senha, contadores, atividade recente).

## Fase 7 — Super Admin: Dashboard, Administradores, Usuários, Logs

- `/admin` — cards (total/ativos/inativos municípios, usuários, admins, novos no mês), gráficos (municípios por UF, crescimento de municípios e usuários 12m, usuários por município top 10), tabela de últimos municípios.
- `/admin/administradores` — busca + reset de senha por linha.
- `/admin/usuarios` — visão global somente-leitura (filtros: busca, município, status; CPF mascarado).
- `/admin/logs` — filtros ação/município/período, 50/página, com usuário, entidade e IP.

## Fase 8 — Área municipal

- `src/services/admin/users.ts` — CRUD escopado ao tenant da sessão; recusa alvo fora do tenant, o próprio admin (self) e o administrador do município; exclusão é hard delete com snapshot na auditoria; reset gera senha temporária com troca obrigatória.
- `/dashboard/usuarios` (+ `/novo`, `/[id]`) — tabela (nome, CPF mascarado, secretaria, cargo, contato, status, último acesso), filtros (nome, secretaria, cargo, status), ações (editar, ativar/inativar, excluir, resetar senha).
- `/dashboard` por papel — **admin municipal**: cards (usuários total/ativos/inativos, secretarias, último acesso), gráficos (usuários por secretaria, distribuição por cargo, crescimento 12m, acessos 30d via auditoria LOGIN), últimos usuários; **usuário comum**: visão operacional do Radar (abertas, fechando em 30 dias, favoritas, prazos próximos).
- `/dashboard/configuracoes` — exibe status/CNPJ/contato do tenant e o perfil do usuário logado.

## Fase 9 — Docker, cron, health e bootstrap (correção do Radar vazio)

- `GET /api/health` — checa app + banco; usado pelo healthcheck do `web` e pela espera do `cron`.
- Container `cron` (dev e prod): **espera o health → dispara UMA sincronização inicial → instala a agenda `CRON_SCHEDULE`** (padrão `0 */3 * * *` — a cada 3 horas, America/Sao_Paulo), com log no `docker logs`.
- `scripts/bootstrap-super-admin.mjs` — roda no CMD do Dockerfile após `migrate deploy`; idempotente e promote-only (nunca sobrescreve senha; exige senha ≥ 12 chars; JS puro pois `tsx` não existe na imagem final).
- `Dockerfile` — `COPY scripts` + `CMD migrate deploy && bootstrap && next start`.
- `src/lib/env.ts` — valida os novos opcionais (`CRON_SECRET` ≥ 16, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` ≥ 12); `.env.example` atualizado.

## Fase 10 — Documentação

`README.md`, `docs/security.md` e `docs/architecture.md` atualizados (modelo de papéis, camadas de enforcement, cron nova, bootstrap). Referências antigas a "00h e 12h" corrigidas em todo o projeto.

---

## Validações executadas (ponta a ponta, contra o servidor real)

| Cenário | Resultado |
|---|---|
| Migração em banco existente + seed 2× (idempotente) | ✔ |
| Gates por papel: super → `/admin`; municipal → `/dashboard`; anônimo → `/login`; URLs diretas bloqueadas | ✔ |
| Criação de município (Itajaí) com admin via server action | ✔ tenant + município + 8 secretarias + 7 conectores + admin |
| Sync inicial pós-cadastro (`after()`) | ✔ **47 oportunidades no Radar em segundos** (6/7 conectores; "Parcerias" falhou na API externa — a agenda recupera) |
| Novo admin loga → forçado a `/trocar-senha` → conclui troca | ✔ |
| Município inativado → login recusado (`LOGIN_FAILED/inactive_tenant`) | ✔ |
| **Ataque cross-tenant**: admin de Itajaí tenta inativar/excluir usuária de Balneário Camboriú com POST direto e ID conhecido | ✔ bloqueado (`AuthorizationError`), dados intactos |
| Controle positivo: mesma action pelo admin do tenant correto | ✔ funciona, com auditoria e snapshot |
| Auditoria LOGIN/LOGIN_FAILED/LOGOUT/USER_*/MUNICIPALITY_*/PASSWORD_* com IP | ✔ conferida no banco |
| Cards dos dashboards × SQL manual | ✔ números batem |
| Bootstrap do super admin: sem envs / senha curta / cria / idempotente | ✔ 4 cenários |
| `docker compose config` (dev e prod) | ✔ |

## Credenciais de desenvolvimento (seed)

| Perfil | E-mail | Senha |
|---|---|---|
| Super Admin | `super@captagov.local` | `superadmin123` |
| Administrador do município | `dev@captagov.local` | `captagov123` |

## Deploy em produção (VPS)

Adicionar ao `.env` da VPS:

```env
SUPER_ADMIN_EMAIL=voce@dominio.com.br
SUPER_ADMIN_PASSWORD=senha-com-12-ou-mais-caracteres
# opcional (padrão já é a cada 3h):
CRON_SCHEDULE=0 */3 * * *
```

Depois: `docker compose -f docker-compose.prod.yml up -d --build`. O start executa migrações → bootstrap do super admin → `next start`; o cron espera o health e dispara a sincronização inicial — **o Radar carrega sem esperar a próxima janela**.

## Avisos e pendências conhecidas

- Usuários com sessão anterior ao deploy devem **sair e entrar de novo** para o novo papel valer no menu (tokens antigos degradam para USER; os guards de banco já valem imediatamente).
- "Relatórios" e "Configurações" do menu admin ficaram como fase futura (conforme plano aprovado).
- "Esqueci minha senha" continua stub — resets são feitos pelo administrador (self-service por e-mail é fase futura).
- Sem RLS no banco (risco aceito e documentado em `docs/security.md`): todo acesso cross-tenant fica confinado a `src/services/admin/*` atrás de `requireSuperAdmin()`.
