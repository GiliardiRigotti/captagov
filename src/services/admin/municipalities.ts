import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { Prisma, TenantStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireSuperAdmin } from "@/lib/tenancy";
import { DEFAULT_CONNECTORS } from "@/services/organizations/default-connectors";
import { DEFAULT_SECRETARIATS } from "@/services/organizations/default-secretariats";
import { AUDIT_ACTIONS, logAudit } from "@/services/audit";
import type { AdminUserInput, MunicipalityCreateInput, MunicipalityUpdateInput } from "@/validations/admin";

/**
 * Operações de município exclusivas do Super Admin. Todas as funções chamam
 * requireSuperAdmin() internamente (o guard nunca fica só na UI) e registram
 * auditoria. "Município" = Tenant (dados cadastrais/status) + Municipality
 * (nome/UF/IBGE), sempre criados juntos.
 */

export { DuplicateFieldError } from "./errors";
import { translateUniqueViolation } from "./errors";

function tenantDataFrom(input: MunicipalityUpdateInput) {
  return {
    name: input.name,
    cnpj: input.cnpj ?? null,
    email: input.email ?? null,
    phone: input.phone ?? null,
    addressLine: input.addressLine ?? null,
    addressCity: input.addressCity ?? null,
    zipCode: input.zipCode ?? null,
  };
}

async function createAdminUserInTransaction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  admin: AdminUserInput,
): Promise<string> {
  const passwordHash = await bcrypt.hash(admin.password, 12);
  const user = await tx.user.create({
    data: {
      email: admin.email,
      passwordHash,
      fullName: admin.fullName,
      cpf: admin.cpf,
      phone: admin.phone ?? null,
      // Senha inicial definida pelo Super Admin: força troca no 1º acesso.
      mustChangePassword: true,
    },
  });
  await tx.membership.create({
    data: { tenantId, userId: user.id, role: "ORGANIZATION_ADMIN", position: admin.position ?? null },
  });
  return user.id;
}

export async function createMunicipalityWithAdmin(input: MunicipalityCreateInput): Promise<{ tenantId: string; adminUserId?: string }> {
  const { userId: actorId } = await requireSuperAdmin();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { ...tenantDataFrom(input), organizationType: "CITY_HALL" },
      });
      const municipality = await tx.municipality.create({
        data: { tenantId: tenant.id, name: input.name, state: input.state, ibgeCode: input.ibgeCode ?? null },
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
      await tx.connector.createMany({
        data: DEFAULT_CONNECTORS.map((connector) => ({ ...connector, tenantId: tenant.id, configuration: connector.configuration as Prisma.InputJsonValue })),
      });

      let adminUserId: string | undefined;
      if (input.createAdmin && input.adminFullName && input.adminEmail && input.adminCpf && input.adminPassword) {
        adminUserId = await createAdminUserInTransaction(tx, tenant.id, {
          fullName: input.adminFullName,
          email: input.adminEmail,
          cpf: input.adminCpf,
          phone: input.adminPhone,
          position: input.adminPosition,
          password: input.adminPassword,
        });
      }
      return { tenantId: tenant.id, adminUserId };
    });

    await logAudit({ action: AUDIT_ACTIONS.MUNICIPALITY_CREATE, entityType: "tenant", entityId: result.tenantId, tenantId: result.tenantId, actorId, metadata: { name: input.name, state: input.state } });
    if (result.adminUserId) {
      await logAudit({ action: AUDIT_ACTIONS.ADMIN_CREATE, entityType: "user", entityId: result.adminUserId, tenantId: result.tenantId, actorId, metadata: { email: input.adminEmail ?? "" } });
    }
    return result;
  } catch (error) {
    translateUniqueViolation(error);
  }
}

export async function updateMunicipality(tenantId: string, input: MunicipalityUpdateInput): Promise<void> {
  const { userId: actorId } = await requireSuperAdmin();

  try {
    await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.update({ where: { id: tenantId }, data: tenantDataFrom(input) });
      const municipality = await tx.municipality.findFirst({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "asc" } });
      if (municipality) {
        await tx.municipality.update({
          where: { id: municipality.id },
          data: { name: input.name, state: input.state, ibgeCode: input.ibgeCode ?? null },
        });
      } else {
        await tx.municipality.create({
          data: { tenantId: tenant.id, name: input.name, state: input.state, ibgeCode: input.ibgeCode ?? null },
        });
      }
    });
  } catch (error) {
    translateUniqueViolation(error);
  }

  await logAudit({ action: AUDIT_ACTIONS.MUNICIPALITY_UPDATE, entityType: "tenant", entityId: tenantId, tenantId, actorId, metadata: { name: input.name, state: input.state } });
}

export async function setMunicipalityStatus(tenantId: string, status: TenantStatus): Promise<void> {
  const { userId: actorId } = await requireSuperAdmin();
  await prisma.tenant.update({ where: { id: tenantId }, data: { status } });
  await logAudit({ action: AUDIT_ACTIONS.MUNICIPALITY_STATUS_CHANGE, entityType: "tenant", entityId: tenantId, tenantId, actorId, metadata: { status } });
}

export async function createMunicipalityAdmin(tenantId: string, input: AdminUserInput): Promise<{ userId: string }> {
  const { userId: actorId } = await requireSuperAdmin();

  const existingAdmin = await prisma.membership.findFirst({ where: { tenantId, role: "ORGANIZATION_ADMIN", active: true } });
  if (existingAdmin) throw new AuthorizationError("Este município já possui um administrador ativo.");

  try {
    const userId = await prisma.$transaction((tx) => createAdminUserInTransaction(tx, tenantId, input));
    await logAudit({ action: AUDIT_ACTIONS.ADMIN_CREATE, entityType: "user", entityId: userId, tenantId, actorId, metadata: { email: input.email } });
    return { userId };
  } catch (error) {
    // O índice parcial memberships_single_org_admin_idx cobre corrida entre
    // duas criações simultâneas; P2002 de email/cpf também cai aqui.
    translateUniqueViolation(error);
  }
}

/**
 * Gera uma senha temporária para o administrador ativo do município e força
 * a troca no próximo login. A senha é retornada UMA única vez para exibição
 * na UI — nunca vai para logs nem auditoria.
 */
export async function resetMunicipalityAdminPassword(tenantId: string): Promise<{ temporaryPassword: string }> {
  const { userId: actorId } = await requireSuperAdmin();

  const adminMembership = await prisma.membership.findFirst({
    where: { tenantId, role: "ORGANIZATION_ADMIN", active: true },
    select: { userId: true },
  });
  if (!adminMembership) throw new AuthorizationError("Este município não possui administrador ativo.");

  const temporaryPassword = randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  await prisma.user.update({
    where: { id: adminMembership.userId },
    data: { passwordHash, mustChangePassword: true },
  });
  await logAudit({ action: AUDIT_ACTIONS.PASSWORD_RESET, entityType: "user", entityId: adminMembership.userId, tenantId, actorId });

  return { temporaryPassword };
}
