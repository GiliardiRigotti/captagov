# CaptaGov

Plataforma multi-tenant para identificar, analisar e acompanhar oportunidades de captação pública com evidências e revisão humana.

## Estado

Fases 1 e 2 implementadas: fundação multi-tenant, autenticação própria (Auth.js/Credentials), estrutura municipal, isolamento de tenant aplicado em código, conectores TCE-SC/Transferegov com sincronização automática duas vezes ao dia (00h e 12h), armazenamento bruto e normalização inicial. O Radar ainda não converte datasets em oportunidades sem evidência.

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

O comando de seed cria um usuário de desenvolvimento e imprime o e-mail/senha no terminal — use-os em `/login`.

Credenciais de acesso (via `npx prisma db seed`):
- E-mail: `dev@captagov.local`
- Senha: `captagov123`

Veja [docs/setup-without-admin.md](docs/setup-without-admin.md) para instruções sem privilégios administrativos (Windows).

## Sincronização de conectores

Não há mais uma tela manual de conectores. O serviço `docker-compose.yml` sobe um container `cron` que chama `POST /api/cron/sync` às 00h e 12h (horário de Brasília), sincronizando TCE-SC e Transferegov para todos os tenants. Para disparar manualmente durante o desenvolvimento:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync
```

## Verificação

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Gere `AUTH_SECRET` e `CRON_SECRET` com `openssl rand -base64 32`/`openssl rand -hex 24`. Nunca adicione segredos ao repositório.
