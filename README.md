# CaptaGov

Plataforma multi-tenant para identificar, analisar e acompanhar oportunidades de captação pública com evidências e revisão humana.

## Estado

Fases 1 e 2 implementadas (fundação multi-tenant, conectores TCE-SC/Transferegov, radar com aderência explicável), mais a camada de administração:

- **Três níveis de acesso**: `SUPER_ADMIN` (administra a plataforma em `/admin`), `MUNICIPAL_ADMIN` (um por município, gerencia os usuários do próprio município) e `USER` (operacional). A autorização é re-verificada no banco em cada camada — middleware, layouts e server actions.
- **Painel Super Admin** (`/admin`): dashboard global (cards, gráficos, últimos municípios), CRUD de municípios com criação do administrador e senha inicial, ativar/inativar município (bloqueia login e pausa a sincronização), reset de senha com senha temporária de exibição única, visão global de administradores/usuários e logs de auditoria com IP.
- **Gestão municipal** (`/dashboard/usuarios`): o administrador municipal cadastra/edita/exclui/inativa usuários (com CPF, secretaria e cargo) e reseta senhas; dashboard municipal com usuários por secretaria, crescimento, acessos e distribuição por cargo.
- **Radar carregado no deploy**: o container `cron` espera o app ficar saudável (`/api/health`), dispara uma sincronização inicial e agenda as próximas via `CRON_SCHEDULE` (padrão: a cada 3 horas). Municípios novos disparam a própria sincronização em segundo plano ao serem cadastrados.

## Executar localmente

Requer Docker (Postgres local + agendador de sincronização) e Node.js 22+.

```bash
cp .env.example .env.local
docker compose up -d
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Credenciais criadas pelo seed (`npx prisma db seed`):

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Super Admin | `super@captagov.local` | `superadmin123` |
| Administrador do município | `dev@captagov.local` | `captagov123` |

Usuários operacionais são criados pelo administrador municipal em `/dashboard/usuarios` (senha inicial com troca obrigatória no primeiro acesso).

Veja [docs/setup-without-admin.md](docs/setup-without-admin.md) para instruções sem privilégios administrativos (Windows).

## Sincronização de conectores

O serviço `cron` do `docker-compose.yml` espera o app responder em `/api/health`, dispara **uma sincronização inicial imediata** (o Radar não fica vazio aguardando a próxima janela) e instala a agenda definida em `CRON_SCHEDULE` (padrão `0 */3 * * *`, America/Sao_Paulo). Municípios inativados são pulados pela sincronização. Para disparar manualmente durante o desenvolvimento:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync
```

## Deploy (produção)

`docker compose -f docker-compose.prod.yml up -d --build` executa, no start do container web:

1. `prisma migrate deploy` — migrações aditivas, sem quebrar dados existentes;
2. `scripts/bootstrap-super-admin.mjs` — cria (ou promove) o Super Admin a partir de `SUPER_ADMIN_EMAIL`/`SUPER_ADMIN_PASSWORD` (idempotente; nunca sobrescreve a senha de uma conta existente; senha mínima de 12 caracteres);
3. `next start` — o healthcheck de `/api/health` libera o container `cron`, que dispara a sincronização inicial.

Após um deploy com a atualização de papéis, usuários com sessão antiga devem fazer logout/login para o novo perfil valer no menu.

## Verificação

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Gere `AUTH_SECRET` e `CRON_SECRET` com `openssl rand -base64 32`/`openssl rand -hex 24`. Nunca adicione segredos ao repositório.
