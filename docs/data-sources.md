# Fontes de dados

## Contrato

Cada conector futuro implementará `healthCheck`, `search`, `getById`, `normalize` e, quando aplicável, `getDocuments`. O registro bruto é imutável e o modelo normalizado mantém conector, identificador, URL, datas e evidências. Nenhuma tela consulta APIs públicas diretamente.

## Riscos validados

- CKAN é uma tecnologia, não uma base única. Instâncias e capacidades variam; `package_search`, recursos e DataStore precisam ser descobertos por portal.
- Transferências Especiais e Fundo a Fundo contêm muitos recursos já destinados ou condicionados; não equivalem a edital aberto.
- TED é principalmente instrumento entre órgãos federais e será inteligência/acompanhamento por padrão.
- Parcerias exige leitura do OpenAPI publicado antes de gerar tipos; endpoints não serão inferidos.
- Downloads podem ser grandes. A importação será manual, incremental e fora de requisições comuns.
- TCE-SC enriquece municípios e unidades gestoras; não é fonte direta de oportunidades.
- SIGEF/Incra é fundiário, ficará desativado e não será raspado sem permissão confirmada.
- APIs podem mudar esquema, paginação, disponibilidade e limites. Cada adaptador terá timeout, backoff transitório, cache e observabilidade.

Referências oficiais conferidas para o planejamento: [CKAN Action API](https://docs.ckan.org/en/2.8/api/), [Transferências Especiais](https://docs.api.transferegov.gestao.gov.br/transferenciasespeciais/), [Fundo a Fundo](https://docs.api.transferegov.gestao.gov.br/fundoafundo/), [TED](https://docs.api.transferegov.gestao.gov.br/ted/) e [Parcerias](https://api-publica.transferegov.gestao.gov.br/parcerias/docs).

## Implementado na Fase 2

- CKAN Action API configurável por instância, com `status_show`, `package_search` e `package_show`.
- TCE-SC Municípios: array JSON com `codigo_municipio` e `nome_municipio`.
- TCE-SC Unidades gestoras: array JSON com `codigo_unidade`, `nome_unidade`, `sigla_unidade` e `nome_municipio`.
- Sincronização manual com hash SHA-256, deduplicação por conector/identificador, erros isolados e registro de execução.

Os registros TCE-SC são referências cadastrais. Datasets CKAN são candidatos para análise e nunca recebem automaticamente classificação de oportunidade.

## Implementado na Fase 3

- Transferências Especiais: API pública fixa `/especiais/programas_especiais`, classificada como recurso destinado/transferência especial/acompanhamento.
- Fundo a Fundo: `/programa`, classificado como transferência condicionada e fundo a fundo.
- TED: `/programa`, sempre inteligência/acompanhamento/TED, com aviso explícito de que não é oportunidade municipal por si só.
- Parcerias: `/programa`, conforme o OpenAPI oficial; somente recebe `OPEN_PROGRAM` com janela de captação vigente.
- Downloads: descoberta de links CSV, JSON e ZIP na página oficial; nenhum arquivo pesado é baixado na requisição comum.

Os conectores armazenam as evidências determinísticas usadas na classificação. Endpoints adicionais podem ser incluídos sem alterar o contrato comum.

TCE-SC e Transferegov são conectores fixos de sistema e são provisionados automaticamente para cada tenant. Somente instâncias CKAN permanecem configuráveis pelo administrador, pois cada portal possui domínio e capacidades próprios.

## SC Transferências (CGE-SC)

- Fonte estadual (Estado de SC → municípios/OSCs), complementar ao Transferegov (federal). É a **primeira fonte de jurisdição estadual** (`jurisdiction: "state"`, `state: "SC"`).
- Endpoint GraphQL (POST) `https://sctransf-api.prod.okd4.ciasc.sc.gov.br/graphql`, operação `Editais`, paginado por `paginacao: {pagina, tamanho}`. O helper `fetchGraphql` valida host/HTTPS e trata `errors` como os demais conectores.
- Classificação: `OPEN_PROGRAM` quando `disponibilidade = "Disponível"` **e** a data corrente está dentro de `dtinicioproposta`/`dtterminoproposta`; caso contrário `MONITORING`.
- **Não há página de detalhe por edital.** A "fonte" navegável é a página de consulta `https://consultas.sctransferencias.cge.sc.gov.br/editais`; o edital em si é um PDF em `.../programa-documento/edital/{cdprogramatransferencia}`, injetado no `data` do registro e capturado pelo pipeline comum de documentos (`discoverOfficialDocuments`) como `PUBLIC_NOTICE`.
- Risco: host de infraestrutura (cluster OKD/CIASC) sem OpenAPI/SLA público como o Transferegov. Schema derivado de captura; mitigado com timeout, teto de páginas e classificação conservadora. Só o documento `edital` é conhecido — eventuais anexos não são enumeráveis por ora.
