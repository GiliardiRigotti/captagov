# Segurança

## Modelo de acesso (três perfis)

- **`SUPER_ADMIN`** — flag `users.is_super_admin`; não pertence a nenhum município. Único perfil que acessa `/admin` e enxerga dados de todos os tenants (sempre via serviços de `src/services/admin/*`, cada um iniciando com `requireSuperAdmin()`).
- **`MUNICIPAL_ADMIN`** — membership `ORGANIZATION_ADMIN`; no máximo **um ativo por tenant**, garantido no banco pelo índice parcial único `memberships_single_org_admin_idx`. Gerencia apenas os usuários do próprio município.
- **`USER`** — demais memberships (padrão `VIEWER`); sem acesso a áreas administrativas.

A autorização é aplicada em camadas, e **o banco é sempre a fonte da verdade**:

1. **Middleware (Edge)** — fast-path pelo papel gravado no JWT: barra deslogados e afasta papéis errados de `/admin` e `/dashboard`. Tokens antigos (sem papel) degradam para `USER`.
2. **Layouts/páginas** — `getSessionContext()` (em `src/lib/tenancy.ts`) recalcula papel, tenant e status **no banco** a cada request; usuário inativado ou município inativado perde o acesso no request seguinte, mesmo com cookie válido.
3. **Server actions/serviços** — `requireSuperAdmin()` / `requireMunicipalAdmin()` / `requireTenantRole()` dentro de cada serviço. Esconder botão ou menu nunca substitui o guard: toda action revalida a permissão.

## Controles atuais

- Auth.js (Credentials provider) com sessão JWT por cookie; senhas com hash bcrypt (custo 12), nunca expostas em nenhum `select`. O `authorize()` bloqueia usuário inativo e município inativo/excluído, e registra `LOGIN`/`LOGIN_FAILED` (com motivo) na auditoria.
- O JWT carrega `role`/`tenantId` apenas como fast-path de UX (middleware/menus); decisões sensíveis nunca confiam no token — sempre em `getSessionContext()`/guards com consulta fresca ao banco.
- **Senhas administradas**: contas criadas por administradores (municipal ou super) nascem com `must_change_password = true` e o layout força o fluxo `/trocar-senha`. Resets geram senha temporária aleatória (`crypto.randomBytes`) exibida **uma única vez** na UI — nunca persistida em claro, nunca logada, nunca gravada na auditoria.
- **Isolamento de tenant e checagem de papel são aplicados inteiramente em código**, via `src/lib/tenancy.ts` — não há Row Level Security no banco. Toda leitura carrega `where: { tenantId }` explícito (tenant vindo da sessão verificada, nunca de formulário); toda escrita passa pelos guards antes de tocar o Prisma. Gestão municipal recusa alvos fora do tenant da sessão, o próprio admin e o administrador do município (gerido só pelo Super Admin).
- **Auditoria** (`audit_logs` + `src/services/audit.ts`): login/logout/tentativas, troca/reset de senha, criação/alteração/exclusão/ativação de usuários e municípios — com ator, data/hora, entidade afetada e IP (`x-forwarded-for` atrás do proxy). `logAudit` nunca lança (falha de auditoria não derruba o fluxo) e nunca recebe senhas.
- Bootstrap de organização e criação de município/usuário são transacionais (`prisma.$transaction`).
- Validação Zod (CPF/CNPJ com dígito verificador, normalização dígitos-somente); mensagens públicas não revelam detalhes internos; violações de unicidade viram mensagens amigáveis sem vazar dados.
- `.env*` ignorado e `.env.example` sem valores. `AUTH_SECRET` obrigatório (mínimo 32 caracteres); `SUPER_ADMIN_PASSWORD` (bootstrap de produção) exige 12+ e só é usada na criação da conta.
- Sem tela de cadastro pública — o Super Admin cria municípios/administradores; o administrador municipal cria os usuários do seu município.
- `POST /api/cron/sync` protegida por segredo compartilhado (`CRON_SECRET`) via `Authorization: Bearer` — 401 sem o segredo. `GET /api/health` é público e não expõe dados (apenas status).

## Risco aceito: sem backstop no banco

Diferente da fase anterior (RLS do Postgres), esta arquitetura **não tem uma segunda camada de proteção contra vazamento entre tenants**. Se uma Server Action ou página nova esquecer o filtro `tenantId` ou a checagem de papel, o banco não vai bloquear a query — o Prisma executa exatamente o que foi pedido. Mitigação atual: todo o padrão de acesso a dados passa pelos helpers de `src/lib/tenancy.ts`, o acesso cross-tenant fica confinado a `src/services/admin/*` (sempre atrás de `requireSuperAdmin()`), e o code review deve tratar "toda query nova tem `tenantId` explícito?" como checklist obrigatório. Um endurecimento futuro recomendado é um teste automatizado que varre `src/app/dashboard/**` e falha se encontrar uma chamada Prisma sem filtro de tenant.

## Próximas fases

Uploads terão Storage privado, MIME/tamanho permitidos, nomes gerados, hash e URLs assinadas. URLs externas passarão por HTTPS, allowlist configurável, resolução DNS, bloqueio de IP privado/loopback, limite de redirecionamento e timeout. HTML será sanitizado. Logs nunca conterão tokens, documentos completos ou dados pessoais desnecessários. Reset de senha self-service por e-mail (hoje o fluxo "esqueci minha senha" é um stub — resets são feitos pelo administrador).
