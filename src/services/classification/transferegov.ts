export type SafeClassification="OPEN_PROGRAM"|"CONDITIONAL_TRANSFER"|"DESTINED_RESOURCE"|"MONITORING"|"INTELLIGENCE"|"SPECIAL_TRANSFER"|"FUND_TO_FUND"|"TED";
export type ClassificationResult={primary:SafeClassification;labels:SafeClassification[];evidence:string[];warning?:string};
const date=(value:unknown)=>typeof value==="string"&&value?new Date(`${value}T23:59:59-03:00`):null;
export function classifyTransferegov(type:string,data:Record<string,unknown>,now=new Date()):ClassificationResult{
  if(type==="TRANSFEREGOV_ESPECIAIS")return{primary:"DESTINED_RESOURCE",labels:["DESTINED_RESOURCE","SPECIAL_TRANSFER","MONITORING"],evidence:["modalidade_programa=ESPECIAL","Fonte de transferências especiais; não representa edital aberto."],warning:"Recurso especial destinado ou em acompanhamento; confirme beneficiário e plano de ação."};
  if(type==="TRANSFEREGOV_FUNDO_A_FUNDO")return{primary:"CONDITIONAL_TRANSFER",labels:["CONDITIONAL_TRANSFER","FUND_TO_FUND"],evidence:["modalidade_programa=FUNDO_A_FUNDO","O recebimento pode depender de fundo, conselho, habilitação e adesão."],warning:"Não afirmar possibilidade de solicitação sem evidência documental."};
  if(type==="TRANSFEREGOV_TED")return{primary:"INTELLIGENCE",labels:["INTELLIGENCE","MONITORING","TED"],evidence:["Registro do módulo TED."],warning:"TED é utilizado principalmente entre órgãos e entidades federais e não representa, por si só, oportunidade municipal."};
  const ends=[data.dt_fim_beneficiario_espontaneo,data.dt_fim_beneficiario_especifico,data.dt_fim_beneficiario_emenda].map(date).filter((item):item is Date=>Boolean(item));
  const starts=[data.dt_inicio_beneficiario_espontaneo,data.dt_inicio_beneficiario_especifico,data.dt_inicio_beneficiario_emenda].map(date).filter((item):item is Date=>Boolean(item));
  const open=ends.some(end=>end>=now)&&(!starts.length||starts.some(start=>start<=now));
  return open?{primary:"OPEN_PROGRAM",labels:["OPEN_PROGRAM"],evidence:["Programa de Parcerias com janela de captação vigente."],warning:"Elegibilidade ainda depende das regras e do público do programa."}:{primary:"INTELLIGENCE",labels:["INTELLIGENCE"],evidence:["Nenhuma janela vigente foi confirmada nos campos de captação."],warning:"Não apresentar como oportunidade aberta."};
}
export function classifyParceria(data:Record<string,unknown>):ClassificationResult{
  const situacao=String(data.in_situacao_parceria??"");
  const publicacao=Array.isArray(data.publicacoes_parceria)?data.publicacoes_parceria[0]as Record<string,unknown>|undefined:undefined;
  if(situacao==="Em Captação")return{primary:"OPEN_PROGRAM",labels:["OPEN_PROGRAM"],evidence:["Parceria com situação 'Em Captação' na API oficial.",...(typeof publicacao?.ds_documento_publicado==="string"?[`Publicação: ${publicacao.ds_documento_publicado}.`]:[])],warning:"Confirme objeto, elegibilidade e prazos na página oficial da parceria."};
  return{primary:"MONITORING",labels:["MONITORING"],evidence:[`Parceria com situação '${situacao||"não informada"}' na API oficial.`],warning:"Registro de acompanhamento; não representa oportunidade aberta."};
}
