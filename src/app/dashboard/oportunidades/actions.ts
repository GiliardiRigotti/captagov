"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId, requireTenantMember, requireTenantRole, OPPORTUNITY_MANAGER_ROLES } from "@/lib/tenancy";

export async function toggleFavorite(formData: FormData) {
  const opportunityId = z.string().uuid().parse(formData.get("opportunityId"));
  const userId = await getCurrentUserId();
  if (!userId) throw new Error("Sessão expirada.");
  const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { tenantId: true } });
  if (!opportunity) throw new Error("Oportunidade não encontrada.");
  await requireTenantMember(opportunity.tenantId);

  const existing = await prisma.opportunityFavorite.findUnique({
    where: { opportunityId_userId: { opportunityId, userId } },
  });
  if (existing) {
    await prisma.opportunityFavorite.delete({ where: { opportunityId_userId: { opportunityId, userId } } });
  } else {
    await prisma.opportunityFavorite.create({ data: { tenantId: opportunity.tenantId, opportunityId, userId } });
  }
  revalidatePath("/dashboard/oportunidades");
  revalidatePath(`/dashboard/oportunidades/${opportunityId}`);
}

export async function markReviewed(formData: FormData) {
  const opportunityId = z.string().uuid().parse(formData.get("opportunityId"));
  const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { tenantId: true } });
  if (!opportunity) throw new Error("Oportunidade não encontrada.");
  await requireTenantRole(opportunity.tenantId, OPPORTUNITY_MANAGER_ROLES);
  await prisma.opportunity.update({ where: { id: opportunityId }, data: { validationStatus: "HUMAN_REVIEWED" } });
  revalidatePath(`/dashboard/oportunidades/${opportunityId}`);
}
