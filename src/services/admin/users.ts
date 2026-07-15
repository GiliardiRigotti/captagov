import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireMunicipalAdmin } from "@/lib/tenancy";
import { AUDIT_ACTIONS, logAudit } from "@/services/audit";
import { translateUniqueViolation } from "./errors";
import type { MunicipalUserCreateInput, MunicipalUserUpdateInput } from "@/validations/admin";

/**
 * Gestão de usuários operacionais pelo administrador municipal. Todas as
 * funções chamam requireMunicipalAdmin() internamente e trabalham SEMPRE no
 * tenant da sessão — o tenant nunca vem de formulário. O administrador do
 * município (ORGANIZATION_ADMIN) não é gerenciável por aqui: ele pertence ao
 * Super Admin.
 */

/** Localiza a membership do alvo no tenant do admin, recusando o próprio admin municipal. */
async function getManagedMembership(tenantId: string, targetUserId: string) {
  const membership = await prisma.membership.findFirst({
    where: { tenantId, userId: targetUserId },
    include: { user: true },
  });
  if (!membership) throw new AuthorizationError("Usuário não encontrado neste município.");
  if (membership.role === "ORGANIZATION_ADMIN") {
    throw new AuthorizationError("O administrador do município é gerenciado pelo Super Admin.");
  }
  return membership;
}

async function assertSecretariatInTenant(tenantId: string, secretariatId?: string) {
  if (!secretariatId) return;
  const secretariat = await prisma.secretariat.findFirst({ where: { id: secretariatId, tenantId, deletedAt: null } });
  if (!secretariat) throw new AuthorizationError("Secretaria inválida para este município.");
}

export async function createMunicipalUser(input: MunicipalUserCreateInput): Promise<{ userId: string }> {
  const { userId: actorId, tenantId } = await requireMunicipalAdmin();
  await assertSecretariatInTenant(tenantId, input.secretariatId);

  try {
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          cpf: input.cpf,
          phone: input.phone ?? null,
          // Senha inicial definida pelo admin: força troca no 1º acesso.
          mustChangePassword: true,
        },
      });
      await tx.membership.create({
        data: { tenantId, userId: created.id, role: "VIEWER", secretariatId: input.secretariatId ?? null, position: input.position ?? null },
      });
      return created;
    });
    await logAudit({ action: AUDIT_ACTIONS.USER_CREATE, entityType: "user", entityId: user.id, tenantId, actorId, metadata: { email: input.email } });
    return { userId: user.id };
  } catch (error) {
    translateUniqueViolation(error);
  }
}

export async function updateMunicipalUser(targetUserId: string, input: MunicipalUserUpdateInput): Promise<void> {
  const { userId: actorId, tenantId } = await requireMunicipalAdmin();
  const membership = await getManagedMembership(tenantId, targetUserId);
  await assertSecretariatInTenant(tenantId, input.secretariatId);

  try {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: membership.userId },
        data: { fullName: input.fullName, email: input.email, cpf: input.cpf, phone: input.phone ?? null },
      }),
      prisma.membership.update({
        where: { id: membership.id },
        data: { secretariatId: input.secretariatId ?? null, position: input.position ?? null },
      }),
    ]);
  } catch (error) {
    translateUniqueViolation(error);
  }
  await logAudit({ action: AUDIT_ACTIONS.USER_UPDATE, entityType: "user", entityId: targetUserId, tenantId, actorId, metadata: { email: input.email } });
}

export async function setMunicipalUserActive(targetUserId: string, active: boolean): Promise<void> {
  const { userId: actorId, tenantId } = await requireMunicipalAdmin();
  const membership = await getManagedMembership(tenantId, targetUserId);

  await prisma.user.update({ where: { id: membership.userId }, data: { active } });
  await logAudit({
    action: AUDIT_ACTIONS.USER_STATUS_CHANGE,
    entityType: "user",
    entityId: targetUserId,
    tenantId,
    actorId,
    metadata: { email: membership.user.email, active },
  });
}

/**
 * Exclusão definitiva (hard delete). Guardas: o alvo precisa pertencer ao
 * tenant do admin, não pode ser o próprio admin nem o administrador do
 * município. Memberships/favoritos caem em cascata; audit_logs preservam o
 * histórico com actor_id → NULL e os dados no metadata abaixo.
 */
export async function deleteMunicipalUser(targetUserId: string): Promise<void> {
  const { userId: actorId, tenantId } = await requireMunicipalAdmin();
  if (targetUserId === actorId) throw new AuthorizationError("Você não pode excluir a própria conta.");
  const membership = await getManagedMembership(tenantId, targetUserId);

  const snapshot = { email: membership.user.email, fullName: membership.user.fullName ?? "" };
  await prisma.user.delete({ where: { id: membership.userId } });
  await logAudit({ action: AUDIT_ACTIONS.USER_DELETE, entityType: "user", entityId: targetUserId, tenantId, actorId, metadata: snapshot });
}

/** Senha temporária de exibição única + troca obrigatória no próximo login. */
export async function resetMunicipalUserPassword(targetUserId: string): Promise<{ temporaryPassword: string }> {
  const { userId: actorId, tenantId } = await requireMunicipalAdmin();
  const membership = await getManagedMembership(tenantId, targetUserId);

  const temporaryPassword = randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  await prisma.user.update({ where: { id: membership.userId }, data: { passwordHash, mustChangePassword: true } });
  await logAudit({ action: AUDIT_ACTIONS.PASSWORD_RESET, entityType: "user", entityId: targetUserId, tenantId, actorId });

  return { temporaryPassword };
}
