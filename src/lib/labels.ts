export const classificationLabels: Record<string, string> = {
  OPEN_PROGRAM: "Programa aberto",
  DESTINED_RESOURCE: "Recurso destinado",
  CONDITIONAL_TRANSFER: "Transferência condicionada",
  SPECIAL_TRANSFER: "Transferência especial",
  FUND_TO_FUND: "Fundo a fundo",
  INTELLIGENCE: "Inteligência",
  MONITORING: "Acompanhamento",
  TED: "TED",
  OTHER: "Precisa de validação",
};

export const validationStatusLabels: Record<string, string> = {
  NOT_ANALYZED: "Não analisado",
  AUTOMATICALLY_ANALYZED: "Análise automática",
  HUMAN_REVIEWED: "Revisado manualmente",
  OFFICIAL_SOURCE: "Fonte oficial",
};

export const classificationLabel = (value: string) => classificationLabels[value] ?? value;
export const validationStatusLabel = (value: string) => validationStatusLabels[value] ?? value;
