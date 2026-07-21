/**
 * Conectores default de todo tenant novo. Antes vinham de um trigger Postgres
 * (`private.seed_system_connectors`, after insert on tenants); agora são
 * inseridos explicitamente na transação de `bootstrapOrganization` e
 * reutilizados pelo botão manual "Adicionar fontes TCE-SC" em
 * dashboard/conectores para tenants pré-existentes.
 */
export type DefaultConnector = {
  connectorKey: string;
  name: string;
  sourceType: string;
  configuration: Record<string, unknown>;
};

export const TCE_SC_CONNECTORS: DefaultConnector[] = [
  {
    connectorKey: "tcesc-municipios",
    name: "TCE-SC — Municípios",
    sourceType: "TCE_SC",
    configuration: { endpoint: "https://servicos.tcesc.tc.br/endpoints-portal-transparencia/municipios.php" },
  },
  {
    connectorKey: "tcesc-unidades-gestoras",
    name: "TCE-SC — Unidades gestoras",
    sourceType: "TCE_SC",
    configuration: { endpoint: "https://servicos.tcesc.tc.br/endpoints-portal-transparencia/unidades-gestoras.php" },
  },
];

export const TRANSFEREGOV_CONNECTORS: DefaultConnector[] = [
  {
    connectorKey: "transferegov-especiais",
    name: "Transferegov — Transferências Especiais",
    sourceType: "TRANSFEREGOV_ESPECIAIS",
    configuration: {
      baseUrl: "https://api.transferegov.gestao.gov.br/transferenciasespeciais",
      endpoints: ["programa_especial", "plano_acao_especial", "documento_habil_especial", "ordem_pagamento_ordem_bancaria_especial", "historico_pagamento_especial", "relatorio_gestao_especial", "plano_trabalho_especial"],
    },
  },
  {
    connectorKey: "transferegov-fundo-a-fundo",
    name: "Transferegov — Fundo a Fundo",
    sourceType: "TRANSFEREGOV_FUNDO_A_FUNDO",
    configuration: {
      baseUrl: "https://api.transferegov.gestao.gov.br/fundoafundo",
      endpoints: ["programa", "programa_beneficiario", "plano_acao", "termo_adesao", "empenho", "relatorio_gestao"],
    },
  },
  {
    connectorKey: "transferegov-ted",
    name: "Transferegov — TED",
    sourceType: "TRANSFEREGOV_TED",
    configuration: {
      baseUrl: "https://api.transferegov.gestao.gov.br/ted",
      endpoints: ["programa", "plano_acao", "termo_execucao", "nota_credito", "evento", "programacao_financeira", "trf"],
    },
  },
  {
    connectorKey: "transferegov-parcerias",
    name: "Transferegov — Parcerias",
    sourceType: "TRANSFEREGOV_PARCERIAS",
    configuration: { baseUrl: "https://api-publica.transferegov.gestao.gov.br/parcerias", endpoints: ["programa", "parceria?in_situacao_parceria=Em Captação"] },
  },
  {
    connectorKey: "transferegov-downloads",
    name: "Transferegov — Downloads",
    sourceType: "TRANSFEREGOV_DOWNLOADS",
    configuration: { baseUrl: "https://api-publica.transferegov.gestao.gov.br/downloads" },
  },
];

export const SCTRANSFERENCIAS_CONNECTORS: DefaultConnector[] = [
  {
    connectorKey: "sctransferencias-editais",
    name: "SC Transferências — Editais",
    sourceType: "SCTRANSFERENCIAS_EDITAIS",
    configuration: { baseUrl: "https://sctransf-api.prod.okd4.ciasc.sc.gov.br/graphql" },
  },
];

export const DEFAULT_CONNECTORS: DefaultConnector[] = [...TCE_SC_CONNECTORS, ...TRANSFEREGOV_CONNECTORS, ...SCTRANSFERENCIAS_CONNECTORS];
