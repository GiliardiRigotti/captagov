export type ConnectorHealth = { status: "HEALTHY" | "DEGRADED" | "ERROR"; checkedAt: string; durationMs: number; message: string; details?: Record<string, unknown> };
export type SearchParameters = { query?: string; limit?: number; offset?: number };
export type RawSourceRecord = { sourceId: string; sourceUrl: string; sourceUpdatedAt?: string; kind: string; title?: string; data: Record<string, unknown> };
export type NormalizedRecord = { sourceId: string; kind: string; title: string; jurisdiction: "federal" | "state" | "municipal" | "other"; state?: string; municipalityCode?: string; municipalityName?: string; officialUrl: string; attributes: Record<string, unknown> };
export interface PublicDataConnector {
  id: string; name: string; sourceType: string;
  healthCheck(): Promise<ConnectorHealth>;
  search(params: SearchParameters): Promise<RawSourceRecord[]>;
  getById(sourceId: string): Promise<RawSourceRecord | null>;
  normalize(record: RawSourceRecord): Promise<NormalizedRecord[]>;
}
