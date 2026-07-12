# CaptaGov

Plataforma multi-tenant para identificar, analisar e acompanhar oportunidades de captação pública com evidências e revisão humana.

## Estado

Fases 1 e 2 implementadas: fundação multi-tenant, autenticação Supabase SSR, estrutura municipal, RLS, conectores configuráveis CKAN/TCE-SC, saúde, sincronização manual, armazenamento bruto e normalização inicial. O Radar ainda não converte datasets em oportunidades sem evidência.

## Executar no Windows sem administrador

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Preencha em `.env.local` a URL e a chave publicável do projeto Supabase hospedado. Aplique `supabase/migrations/202607100001_phase1_foundation.sql` no SQL Editor do Supabase. Veja [docs/setup-without-admin.md](docs/setup-without-admin.md).

## Verificação

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Nunca adicione a chave `SUPABASE_SERVICE_ROLE_KEY` ao código cliente ou ao repositório.
