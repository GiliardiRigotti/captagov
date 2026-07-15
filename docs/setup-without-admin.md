# Instalação sem administrador (PowerShell)

## Requisitos

Use Node.js 22 LTS no espaço do usuário. Uma distribuição portátil ou um gerenciador instalado no perfil do usuário dispensa privilégios administrativos. Não instale pacotes globais.

O banco de dados roda em um container Postgres local via Docker — Docker Desktop pode ser instalado sem privilégios administrativos em muitos ambientes corporativos (verifique a política local); caso não seja possível, use uma instância Postgres 16 gerenciada externamente e aponte `DATABASE_URL` para ela.

## Banco de dados e autenticação (self-hosted)

1. Suba o Postgres local: `docker compose up -d`.
2. Copie `.env.example` para `.env.local` e gere um `AUTH_SECRET` (`openssl rand -base64 32`) e um `CRON_SECRET` (`openssl rand -hex 24`) — ambos strings aleatórias, sem formato específico exigido.
3. Aplique o schema: `npx prisma migrate dev`.
4. Rode o seed (`npx prisma db seed`) — ele cria o primeiro usuário e organização de desenvolvimento e imprime o e-mail/senha no terminal.

```powershell
Copy-Item .env.example .env.local
docker compose up -d
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Variáveis:

- `DATABASE_URL`: string de conexão Postgres (`postgresql://captagov:captagov@localhost:5433/captagov?schema=public` para o Docker Compose incluído no repositório).
- `AUTH_SECRET`: segredo usado pelo Auth.js para assinar sessões — obrigatório, mínimo 32 caracteres.
- `CRON_SECRET`: segredo compartilhado com o container `cron` (também definido em `docker-compose.yml`) para autorizar `POST /api/cron/sync` — obrigatório para a sincronização automática funcionar.
- `OFFICIAL_SOURCE_ALLOWED_DOMAINS`: allowlist futura, separada por vírgulas.

Não há tela de cadastro pública: o Super Admin cria municípios e administradores em `/admin`; o administrador municipal cria os usuários do próprio município em `/dashboard/usuarios`. Também não há painel manual de conectores: `docker compose up -d` já sobe o container `cron` que sincroniza TCE-SC/Transferegov automaticamente no start e depois a cada 3 horas (CRON_SCHEDULE).
