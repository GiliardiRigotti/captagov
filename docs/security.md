# Segurança

## Controles da Fase 1

- Supabase Auth com sessão SSR por cookies e verificação de usuário no servidor.
- RLS habilitada em todas as tabelas expostas da fundação.
- Associação ativa ao tenant em toda leitura; escrita limitada a papéis administrativos/gestores.
- Função de bootstrap autenticada, transacional e com privilégio mínimo.
- Validação Zod; mensagens públicas não revelam detalhes internos.
- `.env*` ignorado e `.env.example` sem valores.

## Próximas fases

Uploads terão Storage privado, MIME/tamanho permitidos, nomes gerados, hash e URLs assinadas. URLs externas passarão por HTTPS, allowlist configurável, resolução DNS, bloqueio de IP privado/loopback, limite de redirecionamento e timeout. HTML será sanitizado. Logs nunca conterão tokens, documentos completos ou dados pessoais desnecessários.

RLS é a barreira principal; filtros explícitos por tenant continuam obrigatórios por defesa em profundidade e desempenho. A chave `service_role` só poderá existir em rotas server-only que realmente a exijam.
