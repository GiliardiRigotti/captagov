import type { PublicDataConnector } from "@/types/connectors";
import { CkanConnector } from "./ckan/connector";
import { TceScConnector } from "./tcesc/connector";
import { TransferegovConnector, type TransferegovType } from "./transferegov/connector";
import { ScTransferenciasConnector } from "./sctransferencias/connector";
export type ConnectorRow={id:string;connector_key:string;name:string;source_type:string;configuration:Record<string,unknown>};
export function buildConnector(row:ConnectorRow):PublicDataConnector{
  if(row.connector_key==="tcesc-municipios")return new TceScConnector(row.id,"municipalities");
  if(row.connector_key==="tcesc-unidades-gestoras")return new TceScConnector(row.id,"management-units");
  if(row.source_type==="CKAN"&&typeof row.configuration.baseUrl==="string")return new CkanConnector(row.id,row.name,row.configuration.baseUrl);
  if(row.source_type==="SCTRANSFERENCIAS_EDITAIS"&&typeof row.configuration.baseUrl==="string")return new ScTransferenciasConnector(row.id,{baseUrl:row.configuration.baseUrl},row.name);
  if(row.source_type.startsWith("TRANSFEREGOV_")&&typeof row.configuration.baseUrl==="string")return new TransferegovConnector(row.id,row.source_type as TransferegovType,{baseUrl:row.configuration.baseUrl,endpoint:typeof row.configuration.endpoint==="string"?row.configuration.endpoint:undefined,endpoints:Array.isArray(row.configuration.endpoints)?row.configuration.endpoints.filter((item):item is string=>typeof item==="string"):undefined},row.name);
  throw new Error(`Conector não suportado: ${row.connector_key}`);
}
