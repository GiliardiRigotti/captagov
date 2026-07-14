import { prisma } from "@/lib/prisma";
import { AuthorizationError, STRUCTURE_MANAGER_ROLES, hasTenantRole } from "@/lib/tenancy";
import type { SecretariatInput } from "@/validations/organization";

const list = (value: string) => value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
const slugify = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

export async function createSecretariatProfile(userId: string, input: SecretariatInput): Promise<string> {
  const municipality = await prisma.municipality.findFirst({
    where: { id: input.municipalityId, deletedAt: null },
  });
  if (!municipality || !(await hasTenantRole(municipality.tenantId, userId, STRUCTURE_MANAGER_ROLES))) {
    throw new AuthorizationError();
  }
  const tenantId = municipality.tenantId;
  const areaNames = list(input.thematicAreas);
  const needNames = list(input.needs);

  return prisma.$transaction(async (tx) => {
    const secretariat = await tx.secretariat.create({
      data: {
        tenantId,
        municipalityId: input.municipalityId,
        name: input.name.trim(),
        acronym: input.acronym?.trim() || null,
        description: input.description?.trim() || null,
        competencies: list(input.competencies),
        keywords: list(input.keywords),
        excludedKeywords: list(input.excludedKeywords),
      },
    });

    for (const areaName of areaNames) {
      const slug = slugify(areaName);
      const thematicArea = await tx.thematicArea.upsert({
        where: { tenantId_slug: { tenantId, slug } },
        create: { tenantId, name: areaName, slug },
        update: { name: areaName },
      });
      await tx.secretariatArea.upsert({
        where: { secretariatId_thematicAreaId: { secretariatId: secretariat.id, thematicAreaId: thematicArea.id } },
        create: { secretariatId: secretariat.id, thematicAreaId: thematicArea.id, tenantId },
        update: {},
      });
    }

    if (needNames.length) {
      await tx.need.createMany({
        data: needNames.map((title) => ({ tenantId, secretariatId: secretariat.id, title })),
      });
    }

    await tx.auditLog.create({
      data: { tenantId, actorId: userId, action: "CREATE", entityType: "secretariat", entityId: secretariat.id },
    });

    return secretariat.id;
  });
}
