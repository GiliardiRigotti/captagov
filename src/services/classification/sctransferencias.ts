import type{ClassificationResult}from"./transferegov";
const date=(value:unknown)=>typeof value==="string"&&value?new Date(value):null;
const day=(value:unknown)=>typeof value==="string"?value.slice(0,10):"";
// Situação vem da própria fonte ("Disponível"/"Indisponível"); normaliza acento antes de comparar.
const isDisponivel=(value:unknown)=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()==="disponivel";
export function classifyEdital(data:Record<string,unknown>,now=new Date()):ClassificationResult{
  const inicio=date(data.dtinicioproposta),termino=date(data.dtterminoproposta);
  const dentroDaJanela=(!inicio||inicio<=now)&&(!termino||termino>=now);
  if(isDisponivel(data.disponibilidade)&&dentroDaJanela)return{primary:"OPEN_PROGRAM",labels:["OPEN_PROGRAM"],evidence:["Edital com situação 'Disponível' no SC Transferências.",...(termino?[`Prazo de proposta até ${day(data.dtterminoproposta)}.`]:[])],warning:"Confirme objeto, elegibilidade e prazos no edital oficial (PDF)."};
  return{primary:"MONITORING",labels:["MONITORING"],evidence:[`Edital com situação '${String(data.disponibilidade??"não informada")}' no SC Transferências.`],warning:"Registro de acompanhamento; janela de propostas não vigente."};
}
