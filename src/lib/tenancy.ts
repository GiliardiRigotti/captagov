import type { AppRole } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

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
