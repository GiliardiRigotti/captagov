import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CONNECTORS } from "./default-connectors";
import { DEFAULT_SECRETARIATS } from "./default-secretariats";
import type { OrganizationInput } from "@/validations/organization";

export class AlreadyMemberError extends Error {
  constructor() {
    super("Usuário já pertence a uma organização.");
    this.name = "AlreadyMemberError";
  }
}

export async function bootstrapOrganization(userId: string, input: OrganizationInput): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.membership.findFirst({ where: { userId } });
    if (existing) throw new AlreadyMemberError();

    const tenant = await tx.tenant.create({
      data: { name: input.organizationName, organizationType: input.organizationType },
    });
    await tx.membership.create({
      data: { tenantId: tenant.id, userId, role: "ORGANIZATION_ADMIN" },
    });
    const municipality = await tx.municipality.create({
      data: {
        tenantId: tenant.id,
        name: input.municipalityName,
        state: input.state.toUpperCase(),
        ibgeCode: input.ibgeCode || null,
      },
    });
    await tx.secretariat.createMany({
      data: DEFAULT_SECRETARIATS.map((secretariat) => ({
        tenantId: tenant.id,
        municipalityId: municipality.id,
        name: secretariat.name,
        acronym: secretariat.acronym,
        keywords: secretariat.keywords,
        isSuggested: true,
      })),
    });
    await tx.auditLog.create({
      data: { tenantId: tenant.id, actorId: userId, action: "CREATE", entityType: "tenant", entityId: tenant.id },
    });
    await tx.connector.createMany({
      data: DEFAULT_CONNECTORS.map((connector) => ({ ...connector, tenantId: tenant.id, configuration: connector.configuration as Prisma.InputJsonValue })),
    });

    return tenant.id;
  });
}
