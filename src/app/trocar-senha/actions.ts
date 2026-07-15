"use server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { ActionState } from "@/lib/action-state";
import { computeGlobalRole } from "@/lib/roles";
import { getCurrentUserId } from "@/lib/tenancy";
import { changePasswordSchema } from "@/validations/admin";
import { AUDIT_ACTIONS, logAudit } from "@/services/audit";

export async function changePassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sessão expirada." };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { memberships: { where: { active: true }, orderBy: { createdAt: "asc" }, take: 1, select: { tenantId: true, role: true } } },
  });
  if (!user || !user.active) return { ok: false, message: "Sessão expirada." };

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) return { ok: false, message: "Revise os campos indicados.", errors: { currentPassword: ["Senha atual incorreta"] } };

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });

  const membership = user.memberships[0] ?? null;
  await logAudit({
    action: AUDIT_ACTIONS.PASSWORD_CHANGE,
    entityType: "user",
    entityId: userId,
    actorId: userId,
    tenantId: user.isSuperAdmin ? null : (membership?.tenantId ?? null),
  });

  const role = computeGlobalRole({ isSuperAdmin: user.isSuperAdmin, membershipRole: membership?.role ?? null });
  redirect(role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
}
