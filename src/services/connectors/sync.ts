import { createHash } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildConnector, type ConnectorRow } from "@/services/connectors/registry";
import { toOpportunityDraft } from "@/services/normalization/opportunity";
import { scoreOpportunity } from "@/services/matching/score";
import { discoverOfficialDocuments } from "@/services/documents/discovery";
import { DEFAULT_CONNECTORS } from "@/services/organizations/default-connectors";

/**
 * Conectores de sistema (semeados por connectorKey em todo tenant) não têm UI
 * de edição: a configuração definida no código é a fonte da verdade. Antes de
 * cada rodada: (1) realinha a configuração salva no banco com DEFAULT_CONNECTORS,
 * para que mudanças de endpoints/baseUrl alcancem tenants já existentes; e
 * (2) cria os conectores default que faltarem, para que uma fonte de sistema
 * nova (ex.: SC Transferências) alcance tenants criados antes dela sem backfill
 * manual — todo município ativo passa a ter todas as fontes na próxima sync.
 */
async function reconcileDefaultConnectorConfigs(tenantId?: string) {
  for (const def of DEFAULT_CONNECTORS) {
    await prisma.connector.updateMany({
      where: { connectorKey: def.connectorKey, ...(tenantId ? { tenantId } : {}) },
      data: { configuration: def.configuration as Prisma.InputJsonValue },
    });
  }
  const tenants = tenantId
    ? [{ id: tenantId }]
    : await prisma.tenant.findMany({ where: { status: "ACTIVE", deletedAt: null }, select: { id: true } });
  for (const tenant of tenants) {
    await prisma.connector.createMany({
      data: DEFAULT_CONNECTORS.map((def) => ({ ...def, tenantId: tenant.id, configuration: def.configuration as Prisma.InputJsonValue })),
      skipDuplicates: true,
    });
  }
}

function toConnectorRow(connector: { id: string; connectorKey: string; name: string; sourceType: string; configuration: unknown }): ConnectorRow {
  return { id: connector.id, connector_key: connector.connectorKey, name: connector.name, source_type: connector.sourceType, configuration: connector.configuration as Record<string, unknown> };
}

export type SyncResult = { connectorId: string; connectorName: string; status: "SUCCESS" | "PARTIAL" | "FAILED"; received: number; inserted: number; updated: number; ignored: number; errors: number };

/**
 * Sincroniza um único conector. Roda sem sessão de usuário — usado pelo
 * agendador externo (container cron → POST /api/cron/sync) e pelo sync
 * inicial disparado ao criar um município. Isolamento por erro de registro
 * é preservado: um registro com falha não aborta os demais.
 */
export async function syncConnectorRecord(connectorRecord: { id: string; tenantId: string; connectorKey: string; name: string; sourceType: string; configuration: unknown }): Promise<SyncResult> {
  const id = connectorRecord.id;
  const tenantId = connectorRecord.tenantId;
  const connector = buildConnector(toConnectorRow(connectorRecord));
  const started = Date.now();

  const run = await prisma.connectorRun.create({
    data: { tenantId, connectorId: id, operation: "SCHEDULED_SYNC", status: "RUNNING", createdBy: null },
  });

  let received = 0, inserted = 0, updated = 0, ignored = 0, errors = 0;
  let status: "SUCCESS" | "PARTIAL" | "FAILED" = "SUCCESS";
  try {
    const query = connectorRecord.sourceType === "CKAN" ? "edital OR chamamento OR programa OR transferência" : "";
    const limit = connectorRecord.sourceType.startsWith("TRANSFEREGOV_") ? 100 : connectorRecord.sourceType === "CKAN" ? 50 : 5000;
    const records = await connector.search({ query, limit });
    received = records.length;

    const secretariats = await prisma.secretariat.findMany({
      where: { tenantId, deletedAt: null },
      include: { municipality: true, secretariatAreas: { include: { thematicArea: true } }, needs: true },
    });
    const existing = await prisma.sourceRecord.findMany({ where: { connectorId: id }, select: { sourceRecordId: true, contentHash: true } });
    const known = new Map(existing.map((item) => [item.sourceRecordId, item.contentHash]));

    for (const record of records) {
      try {
        const normalized = await connector.normalize(record);
        const first = normalized[0];
        const attrs = first?.attributes ?? {};
        const hash = createHash("sha256").update(JSON.stringify(record.data)).digest("hex");
        const unchanged = known.get(record.sourceId) === hash;

        if (!unchanged) {
          await prisma.sourceRecord.upsert({
            where: { connectorId_sourceRecordId: { connectorId: id, sourceRecordId: record.sourceId } },
            create: {
              tenantId, connectorId: id, sourceRecordId: record.sourceId, sourceUrl: record.sourceUrl,
              sourceUpdatedAt: record.sourceUpdatedAt ?? null, collectedAt: new Date(), recordKind: record.kind,
              title: record.title ?? null, rawData: record.data as Prisma.InputJsonValue, normalizedData: normalized as unknown as Prisma.InputJsonValue,
              classification: first?.kind ?? null,
              classificationEvidence: Array.isArray(attrs.classificationEvidence) ? attrs.classificationEvidence : [],
              contentHash: hash, validationStatus: "NOT_ANALYZED",
            },
            update: {
              sourceUrl: record.sourceUrl, sourceUpdatedAt: record.sourceUpdatedAt ?? null, collectedAt: new Date(),
              recordKind: record.kind, title: record.title ?? null, rawData: record.data as Prisma.InputJsonValue, normalizedData: normalized as unknown as Prisma.InputJsonValue,
              classification: first?.kind ?? null,
              classificationEvidence: Array.isArray(attrs.classificationEvidence) ? attrs.classificationEvidence : [],
              contentHash: hash, validationStatus: "NOT_ANALYZED",
            },
          });
        }

        let opportunityId: string | null = null;
        if (first) {
          const draft = toOpportunityDraft(record, first);
          if (draft) {
            const opportunity = await prisma.opportunity.upsert({
              where: { sourceConnectorId_sourceRecordId: { sourceConnectorId: id, sourceRecordId: record.sourceId } },
              create: {
                tenantId, sourceConnectorId: id, sourceRecordId: record.sourceId, sourceName: connectorRecord.name,
                sourceUrl: record.sourceUrl, sourceUpdatedAt: record.sourceUpdatedAt ?? null, collectedAt: new Date(),
                title: draft.title, description: draft.description ?? null, object: draft.object ?? null,
                classification: draft.classification, modality: draft.modality ?? null,
                grantorName: draft.grantorName ?? null, grantorCode: draft.grantorCode ?? null,
                beneficiaryName: draft.beneficiaryName ?? null, beneficiaryDocument: draft.beneficiaryDocument ?? null,
                jurisdiction: draft.jurisdiction, state: draft.state ?? null, municipalityCode: draft.municipalityCode ?? null,
                municipalityName: draft.municipalityName ?? null, eligibleEntityTypes: draft.eligibleEntityTypes,
                thematicAreas: draft.thematicAreas, keywords: draft.keywords, totalValue: draft.totalValue ?? null,
                openingDate: draft.openingDate ? new Date(draft.openingDate) : null,
                closingDate: draft.closingDate ? new Date(draft.closingDate) : null,
                status: draft.status, rawDataReference: `${id}:${record.sourceId}`, confidenceScore: draft.confidenceScore,
                validationStatus: "AUTOMATICALLY_ANALYZED", classificationEvidence: draft.classificationEvidence,
                warning: draft.warning ?? null,
              },
              update: {
                sourceName: connectorRecord.name, sourceUrl: record.sourceUrl, sourceUpdatedAt: record.sourceUpdatedAt ?? null,
                collectedAt: new Date(), title: draft.title, description: draft.description ?? null, object: draft.object ?? null,
                classification: draft.classification, modality: draft.modality ?? null,
                grantorName: draft.grantorName ?? null, grantorCode: draft.grantorCode ?? null,
                beneficiaryName: draft.beneficiaryName ?? null, beneficiaryDocument: draft.beneficiaryDocument ?? null,
                jurisdiction: draft.jurisdiction, state: draft.state ?? null, municipalityCode: draft.municipalityCode ?? null,
                municipalityName: draft.municipalityName ?? null, eligibleEntityTypes: draft.eligibleEntityTypes,
                thematicAreas: draft.thematicAreas, keywords: draft.keywords, totalValue: draft.totalValue ?? null,
                openingDate: draft.openingDate ? new Date(draft.openingDate) : null,
                closingDate: draft.closingDate ? new Date(draft.closingDate) : null,
                status: draft.status, confidenceScore: draft.confidenceScore, classificationEvidence: draft.classificationEvidence,
                warning: draft.warning ?? null,
              },
            });
            opportunityId = opportunity.id;

            await prisma.opportunitySource.upsert({
              where: { opportunityId_sourceConnectorId_sourceRecordId: { opportunityId: opportunity.id, sourceConnectorId: id, sourceRecordId: record.sourceId } },
              create: { tenantId, opportunityId: opportunity.id, sourceConnectorId: id, sourceRecordId: record.sourceId, sourceUrl: record.sourceUrl, evidence: draft.classificationEvidence },
              update: { sourceUrl: record.sourceUrl, evidence: draft.classificationEvidence },
            });

            for (const secretariat of secretariats) {
              const areaNames = secretariat.secretariatAreas.map((link) => link.thematicArea.name).filter(Boolean);
              const needTitles = secretariat.needs.map((need) => need.title).filter(Boolean);
              const result = scoreOpportunity(
                { jurisdiction: draft.jurisdiction, state: draft.state, municipalityName: draft.municipalityName, eligibleEntityTypes: draft.eligibleEntityTypes, thematicAreas: draft.thematicAreas, keywords: draft.keywords, title: draft.title, description: draft.description, closingDate: draft.closingDate, counterpartRequired: undefined, warning: draft.warning },
                { name: secretariat.name, municipalityName: secretariat.municipality.name, state: secretariat.municipality.state, areas: areaNames, needs: needTitles, competencies: secretariat.competencies, keywords: secretariat.keywords, excludedKeywords: secretariat.excludedKeywords },
              );
              await prisma.match.upsert({
                where: { opportunityId_secretariatId: { opportunityId: opportunity.id, secretariatId: secretariat.id } },
                create: { tenantId, opportunityId: opportunity.id, secretariatId: secretariat.id, score: result.score, confidence: result.confidence, metCriteria: result.met, unmetCriteria: result.unmet, unknownCriteria: result.unknown, evidence: result.evidence, risks: result.risks, recommendation: result.recommendation, calculatedAt: new Date() },
                update: { score: result.score, confidence: result.confidence, metCriteria: result.met, unmetCriteria: result.unmet, unknownCriteria: result.unknown, evidence: result.evidence, risks: result.risks, recommendation: result.recommendation, calculatedAt: new Date() },
              });
            }
          }
        }

        const documents = discoverOfficialDocuments(record.data);
        for (const document of documents) {
          await prisma.officialDocument.upsert({
            where: { tenantId_officialUrl: { tenantId, officialUrl: document.officialUrl } },
            create: {
              tenantId, opportunityId, sourceConnectorId: id, sourceRecordId: record.sourceId, title: document.title,
              documentType: document.documentType, purpose: document.purpose, officialUrl: document.officialUrl,
              mimeType: document.mimeType, fileName: document.fileName, sourceName: connectorRecord.name,
              sourceAgency: typeof first?.attributes?.organization === "string" ? first.attributes.organization : null,
              sourceUpdatedAt: record.sourceUpdatedAt ?? null,
            },
            update: {
              opportunityId, sourceConnectorId: id, sourceRecordId: record.sourceId, title: document.title,
              documentType: document.documentType, purpose: document.purpose, mimeType: document.mimeType,
              fileName: document.fileName, sourceName: connectorRecord.name,
              sourceAgency: typeof first?.attributes?.organization === "string" ? first.attributes.organization : null,
              sourceUpdatedAt: record.sourceUpdatedAt ?? null,
            },
          });
        }

        if (unchanged) ignored++; else if (known.has(record.sourceId)) updated++; else inserted++;
      } catch (error) {
        errors++;
        await prisma.connectorRecordError.create({
          data: { tenantId, connectorRunId: run.id, sourceRecordId: record.sourceId, errorCode: "RECORD_PROCESSING_ERROR", message: error instanceof Error ? error.message : "Erro desconhecido." },
        });
      }
    }

    status = errors === 0 ? "SUCCESS" : errors < received ? "PARTIAL" : "FAILED";
    await prisma.connectorRun.update({
      where: { id: run.id },
      data: { status, finishedAt: new Date(), durationMs: Date.now() - started, receivedCount: received, insertedCount: inserted, updatedCount: updated, ignoredCount: ignored, errorCount: errors, summary: { query } },
    });
    await prisma.connector.update({
      where: { id },
      data: { status: status === "FAILED" ? "ERROR" : "HEALTHY", lastSyncedAt: new Date(), lastErrorCode: status === "FAILED" ? "SYNC_FAILED" : null, lastErrorMessage: status === "FAILED" ? "Todos os registros falharam." : null },
    });
  } catch (error) {
    status = "FAILED";
    await prisma.connectorRun.update({
      where: { id: run.id },
      data: { status: "FAILED", finishedAt: new Date(), durationMs: Date.now() - started, receivedCount: received, errorCount: errors + 1, summary: { message: error instanceof Error ? error.message : "Falha desconhecida." } },
    });
    await prisma.connector.update({
      where: { id },
      data: { status: "ERROR", lastErrorCode: "SYNC_FAILED", lastErrorMessage: error instanceof Error ? error.message : "Falha desconhecida." },
    });
  }

  return { connectorId: id, connectorName: connectorRecord.name, status, received, inserted, updated, ignored, errors };
}

async function syncConnectorList(connectors: Awaited<ReturnType<typeof prisma.connector.findMany>>): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  for (const connector of connectors) {
    try {
      results.push(await syncConnectorRecord(connector));
    } catch (error) {
      results.push({ connectorId: connector.id, connectorName: connector.name, status: "FAILED", received: 0, inserted: 0, updated: 0, ignored: 0, errors: 1 });
      console.error(`[sync] falha não tratada no conector ${connector.name} (${connector.id}):`, error);
    }
  }
  return results;
}

/**
 * Sincroniza todos os conectores habilitados de todos os tenants ATIVOS.
 * Municípios inativados (ou soft-deletados) são pulados até serem reativados.
 * Usado pelo agendador externo (container cron → POST /api/cron/sync).
 */
export async function syncAllConnectors(): Promise<SyncResult[]> {
  await reconcileDefaultConnectorConfigs();
  const connectors = await prisma.connector.findMany({
    where: { enabled: true, tenant: { status: "ACTIVE", deletedAt: null } },
  });
  return syncConnectorList(connectors);
}

/**
 * Sincroniza os conectores de um único tenant — disparado em background
 * (next/server after) logo depois que o Super Admin cadastra um município,
 * para o Radar nascer populado sem esperar a próxima janela da cron.
 */
export async function syncTenantConnectors(tenantId: string): Promise<SyncResult[]> {
  await reconcileDefaultConnectorConfigs(tenantId);
  const connectors = await prisma.connector.findMany({
    where: { enabled: true, tenantId, tenant: { status: "ACTIVE", deletedAt: null } },
  });
  return syncConnectorList(connectors);
}
