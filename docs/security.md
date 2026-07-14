# Segurança

## Controles atuais

- Auth.js (Credentials provider) com sessão JWT por cookie e verificação de usuário no servidor; senhas com hash bcrypt (custo 12), nunca expostas em nenhum `select`.
- Middleware protege `/dashboard/*` no Edge Runtime usando uma config Auth.js enxuta (`auth.config.ts`), sem carregar Prisma/bcrypt nesse caminho.
- **Isolamento de tenant e checagem de papel são aplicados inteiramente em código**, via `src/lib/tenancy.ts` — não há Row Level Security no banco. Toda leitura carrega `where: { tenantId }` explícito; toda escrita passa por `requireTenantRole`/`requireTenantMember` antes de tocar o Prisma.
- Bootstrap de organização é transacional (`prisma.$transaction`) e com verificação de que o usuário ainda não pertence a nenhuma organização.
- Validação Zod; mensagens públicas não revelam detalhes internos.
- `.env*` ignorado e `.env.example` sem valores. `AUTH_SECRET` obrigatório (mínimo 32 caracteres).
- Sem tela de cadastro pública — usuários são criados via `prisma/seed.ts` ou script equivalente, nunca por rota HTTP exposta.
- `POST /api/cron/sync` (dispara a sincronização automática de conectores) é protegida por segredo compartilhado (`CRON_SECRET`) via header `Authorization: Bearer`, não por sessão — retorna 401 sem o segredo correto. Só o container `cron` do `docker-compose.yml` deve conhecer esse valor.

## Risco aceito: sem backstop no banco

Diferente da fase anterior (RLS do Postgres), esta arquitetura **não tem uma segunda camada de proteção contra vazamento entre tenants**. Se uma Server Action ou página nova esquecer o filtro `tenantId` ou a checagem de papel, o banco não vai bloquear a query — o Prisma executa exatamente o que foi pedido. Mitigação atual: todo o padrão de acesso a dados passa pelos helpers de `src/lib/tenancy.ts`, e o code review deve tratar "toda query nova tem `tenantId` explícito?" como checklist obrigatório. Um endurecimento futuro recomendado (fora do escopo desta migração) é um teste automatizado que varre `src/app/dashboard/**` e falha se encontrar uma chamada Prisma sem filtro de tenant.

## Próximas fases

Uploads terão Storage privado, MIME/tamanho permitidos, nomes gerados, hash e URLs assinadas. URLs externas passarão por HTTPS, allowlist configurável, resolução DNS, bloqueio de IP privado/loopback, limite de redirecionamento e timeout. HTML será sanitizado. Logs nunca conterão tokens, documentos completos ou dados pessoais desnecessários.
