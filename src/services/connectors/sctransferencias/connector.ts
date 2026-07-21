import type{ConnectorHealth,NormalizedRecord,PublicDataConnector,RawSourceRecord,SearchParameters}from"@/types/connectors";
import{fetchGraphql}from"../http";
import{classifyEdital}from"@/services/classification/sctransferencias";
// Página pública navegável usada como "fonte"; a fonte não tem página de detalhe por edital.
const PORTAL_EDITAIS_URL="https://consultas.sctransferencias.cge.sc.gov.br/editais";
const ALLOWED_HOST="ciasc.sc.gov.br";
const PAGE_SIZE=50;
const MAX_PAGES=40; // teto de segurança; a fonte informa totalPaginas e paramos antes.
const EDITAIS_QUERY=`query Editais($pagina: Float!, $tamanho: Float!) {
  editais(paginacao: {pagina: $pagina, tamanho: $tamanho}) {
    dados { cdprogramatransferencia nmprogramatransferencia cdunidadegestora nmunidadegestora nmgestao dtpublicacao dtinicioproposta dtterminoproposta cdinstrumento deinstrumento detipochamamentopublico disponibilidade }
    paginacao { totalRegistros totalPaginas paginaAtual }
  }
}`;
type Edital=Record<string,unknown>&{cdprogramatransferencia?:number|string;nmprogramatransferencia?:string};
type EditaisPage={dados?:Edital[];paginacao?:{totalPaginas?:number}};
export class ScTransferenciasConnector implements PublicDataConnector{
  readonly sourceType="SCTRANSFERENCIAS_EDITAIS";readonly name:string;private readonly origin:string;
  constructor(public id:string,private config:{baseUrl:string},name?:string){this.name=name??"SC Transferências — Editais";this.origin=new URL(config.baseUrl).origin;}
  // PDF do edital servido pela mesma API, derivado do código do programa.
  private editalPdfUrl(cd:string){return`${this.origin}/programa-documento/edital/${cd}`;}
  private async page(pagina:number,tamanho:number):Promise<EditaisPage>{const data=await fetchGraphql<{editais?:EditaisPage}>(this.config.baseUrl,{operationName:"Editais",query:EDITAIS_QUERY,variables:{pagina,tamanho}},{allowedHosts:[ALLOWED_HOST],timeoutMs:25000});return data.editais??{};}
  private async records(limit:number){const collected:Edital[]=[];for(let pagina=1;pagina<=MAX_PAGES;pagina++){const{dados=[],paginacao}=await this.page(pagina,PAGE_SIZE);collected.push(...dados);if(collected.length>=limit||dados.length<PAGE_SIZE||pagina>=(paginacao?.totalPaginas??pagina))break;}return collected.slice(0,limit);}
  async healthCheck():Promise<ConnectorHealth>{const started=Date.now();try{const{dados=[]}=await this.page(1,1);return{status:dados.length?"HEALTHY":"DEGRADED",checkedAt:new Date().toISOString(),durationMs:Date.now()-started,message:`${dados.length} edital(is) obtido(s) no teste.`};}catch(error){return{status:"ERROR",checkedAt:new Date().toISOString(),durationMs:Date.now()-started,message:error instanceof Error?error.message:"Falha desconhecida."};}}
  async search(params:SearchParameters){const query=params.query?.toLocaleLowerCase("pt-BR");return(await this.records(params.limit??500)).filter(item=>!query||JSON.stringify(item).toLocaleLowerCase("pt-BR").includes(query)).map(item=>this.raw(item));}
  async getById(sourceId:string){return(await this.search({limit:5000})).find(item=>item.sourceId===sourceId)??null;}
  private raw(item:Edital):RawSourceRecord{const cd=String(item.cdprogramatransferencia??"");
    // A URL do PDF entra no data para ser descoberta pelo pipeline comum (discoverOfficialDocuments).
    return{sourceId:cd,sourceUrl:PORTAL_EDITAIS_URL,kind:this.sourceType,title:String(item.nmprogramatransferencia??`Edital ${cd}`),data:{...item,edital:cd?this.editalPdfUrl(cd):undefined}};}
  async normalize(record:RawSourceRecord):Promise<NormalizedRecord[]>{const classification=classifyEdital(record.data);return[{sourceId:record.sourceId,kind:classification.primary,title:record.title??record.sourceId,jurisdiction:"state",state:"SC",officialUrl:record.sourceUrl,attributes:{...record.data,classificationLabels:classification.labels,classificationEvidence:classification.evidence,warning:classification.warning}}];}
}
