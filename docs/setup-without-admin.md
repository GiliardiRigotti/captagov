# Instalação sem administrador (PowerShell)

## Requisitos

Use Node.js 22 LTS no espaço do usuário. O computador inspecionado possui Node 18.16.1, que não recebe as versões corrigidas das dependências atuais; por isso ele não deve ser usado para executar este projeto. Uma distribuição portátil ou um gerenciador instalado no perfil do usuário dispensa privilégios administrativos. Não instale pacotes globais.

## Supabase hospedado

1. Crie um projeto em `supabase.com`.
2. Abra o SQL Editor e execute `supabase/migrations/202607100001_phase1_foundation.sql`.
3. Em Authentication, crie o primeiro usuário (ou habilite o fluxo de convite administrativo).
4. Copie apenas a URL e a chave publicável para `.env.local`.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Variáveis:

- `NEXT_PUBLIC_SUPABASE_URL`: URL pública do projeto.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: chave publicável protegida por RLS.
- `SUPABASE_SERVICE_ROLE_KEY`: reservada a operações futuras exclusivamente no servidor; deixe vazia na Fase 1.
- `OFFICIAL_SOURCE_ALLOWED_DOMAINS`: allowlist futura, separada por vírgulas.

O seed é opcional, explicitamente fictício e só para desenvolvimento. Edite o UUID sentinela em `supabase/seed.sql` antes de executá-lo. Ele nunca roda automaticamente.
