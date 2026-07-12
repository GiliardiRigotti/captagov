import { z } from "zod";
import type { ConnectorHealth, NormalizedRecord, PublicDataConnector, RawSourceRecord, SearchParameters } from "@/types/connectors";
import { fetchJson } from "../http";
const municipalitySchema=z.object({codigo_municipio:z.coerce.string(),nome_municipio:z.string()});
const unitSchema=z.object({codigo_unidade:z.coerce.string(),nome_unidade:z.string(),sigla_unidade:z.string().nullable().optional(),nome_municipio:z.string()});
export type TceScDataset="municipalities"|"management-units";
const endpoints={municipalities:"https://servicos.tcesc.tc.br/endpoints-portal-transparencia/municipios.php","management-units":"https://servicos.tcesc.tc.br/endpoints-portal-transparencia/unidades-gestoras.php"} as const;
export class TceScConnector implements PublicDataConnector{
  readonly sourceType="TCE_SC"; readonly name:string;
  constructor(public id:string,private dataset:TceScDataset){this.name=dataset==="municipalities"?"TCE-SC — Municípios":"TCE-SC — Unidades gestoras";}
  private async all(){const data=await fetchJson<unknown[]>(endpoints[this.dataset],{allowedHosts:["tcesc.tc.br"],timeoutMs:25000});const schema=this.dataset==="municipalities"?municipalitySchema:unitSchema;return data.map((item)=>schema.parse(item));}
  async healthCheck():Promise<ConnectorHealth>{const started=Date.now();try{const items=await this.all();return{status:items.length?"HEALTHY":"DEGRADED",checkedAt:new Date().toISOString(),durationMs:Date.now()-started,message:`${items.length} registros disponíveis.`,details:{recordCount:items.length}};}catch(error){return{status:"ERROR",checkedAt:new Date().toISOString(),durationMs:Date.now()-started,message:error instanceof Error?error.message:"Falha desconhecida."};}}
  async search(params:SearchParameters){const query=params.query?.toLocaleLowerCase("pt-BR")??"";const offset=params.offset??0,limit=Math.min(params.limit??500,5000);return (await this.all()).filter(item=>JSON.stringify(item).toLocaleLowerCase("pt-BR").includes(query)).slice(offset,offset+limit).map(item=>this.raw(item));}
  async getById(sourceId:string){return(await this.search({limit:5000})).find(item=>item.sourceId===sourceId)??null;}
  private raw(item:z.infer<typeof municipalitySchema>|z.infer<typeof unitSchema>):RawSourceRecord{const municipality="nome_municipio" in item?item.nome_municipio:"";const sourceId="codigo_unidade" in item?item.codigo_unidade:item.codigo_municipio;return{sourceId,sourceUrl:endpoints[this.dataset],kind:this.dataset==="municipalities"?"TCE_SC_MUNICIPALITY":"TCE_SC_MANAGEMENT_UNIT",title:"nome_unidade" in item?item.nome_unidade:municipality,data:item};}
  async normalize(record:RawSourceRecord):Promise<NormalizedRecord[]>{const municipality=String(record.data.nome_municipio);return[{sourceId:record.sourceId,kind:this.dataset==="municipalities"?"MUNICIPALITY_REFERENCE":"MANAGEMENT_UNIT_REFERENCE",title:record.title??municipality,jurisdiction:"municipal",state:"SC",municipalityCode:this.dataset==="municipalities"?record.sourceId:undefined,municipalityName:municipality,officialUrl:record.sourceUrl,attributes:record.data}];}
}
