import type { AppRole, TenantStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeGlobalRole, type GlobalRole } from "@/lib/roles";

export class AuthorizationError extends Error {
  constructor(message = "Acesso negado.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

// Listas de papéis permitidos por área, copiadas exatamente das RLS policies
// originais (supabase/migrations/*.sql) — a matriz de papéis não foi
// simplificada nesta migração.
export const STRUCTURE_MANAGER_ROLES: AppRole[] = ["ORGANIZATION_ADMIN", "MUNICIPAL_MANAGER", "SECRETARIAT_MANAGER"];
export const OPPORTUNITY_MANAGER_ROLES: AppRole[] = ["ORGANIZATION_ADMIN", "MUNICIPAL_MANAGER", "CAPTURE_MANAGER", "SECRETARIAT_MANAGER"];

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function isTenantMember(tenantId: string, userId: string): Promise<boolean> {
  const membership = await prisma.membership.findFirst({ where: { tenantId, userId, active: true } });
  return membership !== null;
}

export async function hasTenantRole(tenantId: string, userId: string, allowedRoles: AppRole[]): Promise<boolean> {
  const membership = await prisma.membership.findFirst({ where: { tenantId, userId, active: true, role: { in: allowedRoles } } });
  return membership !== null;
}

/** Primeira membership ativa do usuário — não há seletor de tenant na UI. */
export async function resolveCurrentTenant(userId: string): Promise<{ tenantId: string; role: AppRole } | null> {
  const membership = await prisma.membership.findFirst({ where: { userId, active: true }, orderBy: { createdAt: "asc" } });
  if (!membership) return null;
  return { tenantId: membership.tenantId, role: membership.role };
}

export async function requireTenantMember(tenantId: string): Promise<{ userId: string }> {
  const userId = await getCurrentUserId();
  if (!userId) throw new AuthorizationError("Sessão expirada.");
  if (!(await isTenantMember(tenantId, userId))) throw new AuthorizationError();
  return { userId };
}

export async function requireTenantRole(tenantId: string, allowedRoles: AppRole[]): Promise<{ userId: string }> {
  const userId = await getCurrentUserId();
  if (!userId) throw new AuthorizationError("Sessão expirada.");
  if (!(await hasTenantRole(tenantId, userId, allowedRoles))) throw new AuthorizationError();
  return { userId };
}

/**
 * Contexto de acesso recalculado no BANCO a cada chamada — nunca confia no
 * papel gravado no JWT (que só é atualizado no login). É a fonte da verdade
 * para layouts, páginas e guards administrativos.
 */
export type SessionContext = {
  userId: string;
  email: string;
  fullName: string | null;
  role: GlobalRole;
  tenantId: string | null;
  tenantName: string | null;
  tenantStatus: TenantStatus | null;
  mustChangePassword: boolean;
};

export async function getSessionContext(): Promise<SessionContext | null> {
  const session = await auth();
  const sessionUserId = session?.user?.id;
  if (!sessionUserId) return null;

  const user = await prisma.user.findUnique({
    where: { id: sessionUserId },
    include: {
      memberships: {
        where: { active: true },
        orderBy: { createdAt: "asc" },
        take: 1,
        include: { tenant: { select: { id: true, name: true, status: true, deletedAt: true } } },
      },
    },
  });
  // Usuário inativado (ou excluído) perde o acesso no request seguinte,
  // mesmo com o cookie de sessão ainda vivo.
  if (!user || !user.active) return null;

  const membership = user.memberships[0] && !user.memberships[0].tenant.deletedAt ? user.memberships[0] : null;
  const isSuperAdmin = user.isSuperAdmin;
  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: computeGlobalRole({ isSuperAdmin, membershipRole: membership?.role ?? null }),
    tenantId: isSuperAdmin ? null : (membership?.tenantId ?? null),
    tenantName: isSuperAdmin ? null : (membership?.tenant.name ?? null),
    tenantStatus: isSuperAdmin ? null : (membership?.tenant.status ?? null),
    mustChangePassword: user.mustChangePassword,
  };
}

/** Exclusivo do Super Admin (telas e actions de /admin). */
export async function requireSuperAdmin(): Promise<{ userId: string }> {
  const context = await getSessionContext();
  if (!context) throw new AuthorizationError("Sessão expirada.");
  if (context.role !== "SUPER_ADMIN") throw new AuthorizationError();
  return { userId: context.userId };
}

/**
 * Exclusivo do administrador municipal, sempre no escopo do próprio tenant
 * (ACTIVE). Quando `tenantId` é informado, exige que seja o da sessão —
 * nunca aceite tenant vindo de formulário sem passar por aqui.
 */
export async function requireMunicipalAdmin(tenantId?: string): Promise<{ userId: string; tenantId: string }> {
  const context = await getSessionContext();
  if (!context) throw new AuthorizationError("Sessão expirada.");
  if (context.role !== "MUNICIPAL_ADMIN" || !context.tenantId) throw new AuthorizationError();
  if (context.tenantStatus !== "ACTIVE") throw new AuthorizationError("Município inativo.");
  if (tenantId && tenantId !== context.tenantId) throw new AuthorizationError();
  return { userId: context.userId, tenantId: context.tenantId };
}
