/**
 * Secretarias padrão criadas junto com cada município novo (tanto no
 * auto-onboarding quanto no cadastro pelo Super Admin). São marcadas com
 * isSuggested=true — o administrador municipal pode editar/complementar
 * depois pela tela de configurações. As keywords alimentam o cálculo de
 * aderência (Match) das oportunidades desde o primeiro sync.
 */
export type DefaultSecretariat = {
  name: string;
  acronym: string;
  keywords: string[];
};

export const DEFAULT_SECRETARIATS: DefaultSecretariat[] = [
  {
    name: "Secretaria de Saúde",
    acronym: "SMS",
    keywords: ["saúde", "atenção básica", "hospital", "ubs", "vigilância sanitária", "sus", "farmácia"],
  },
  {
    name: "Secretaria de Educação",
    acronym: "SME",
    keywords: ["educação", "escola", "creche", "ensino fundamental", "merenda escolar", "transporte escolar", "alfabetização"],
  },
  {
    name: "Secretaria de Obras",
    acronym: "SMO",
    keywords: ["obras", "pavimentação", "infraestrutura", "drenagem", "construção", "saneamento", "mobilidade urbana"],
  },
  {
    name: "Secretaria de Administração",
    acronym: "SMA",
    keywords: ["administração", "gestão pública", "modernização administrativa", "servidores", "patrimônio", "governo digital"],
  },
  {
    name: "Secretaria de Agricultura",
    acronym: "SMAG",
    keywords: ["agricultura", "agricultura familiar", "produtor rural", "agropecuária", "abastecimento", "piscicultura", "estradas rurais"],
  },
  {
    name: "Secretaria de Assistência Social",
    acronym: "SMAS",
    keywords: ["assistência social", "cras", "creas", "bolsa família", "vulnerabilidade", "criança e adolescente", "idoso"],
  },
  {
    name: "Secretaria de Meio Ambiente",
    acronym: "SMMA",
    keywords: ["meio ambiente", "resíduos sólidos", "licenciamento ambiental", "arborização", "recursos hídricos", "educação ambiental"],
  },
  {
    name: "Secretaria de Fazenda",
    acronym: "SMF",
    keywords: ["fazenda", "tributação", "arrecadação", "orçamento", "finanças públicas", "iptu", "contabilidade"],
  },
];
