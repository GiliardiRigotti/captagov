import type { AppRole } from "@prisma/client";

/**
 * Papéis globais do novo modelo de acesso (edge-safe: só importa types).
 *
 * - SUPER_ADMIN     → User.isSuperAdmin = true; não pertence a município.
 * - MUNICIPAL_ADMIN → membership ORGANIZATION_ADMIN ativa (1 por tenant,
 *                     garantido pelo índice parcial memberships_single_org_admin_idx).
 * - USER            → qualquer outra membership ativa (padrão VIEWER).
 *
 * O enum AppRole do banco permanece intocado; ele segue valendo para as
 * checagens granulares existentes (STRUCTURE_MANAGER_ROLES etc.).
 */
export type GlobalRole = "SUPER_ADMIN" | "MUNICIPAL_ADMIN" | "USER";

export function computeGlobalRole(input: { isSuperAdmin: boolean; membershipRole?: AppRole | null }): GlobalRole {
  if (input.isSuperAdmin) return "SUPER_ADMIN";
  if (input.membershipRole === "ORGANIZATION_ADMIN") return "MUNICIPAL_ADMIN";
  return "USER";
}

export const GLOBAL_ROLE_LABELS: Record<GlobalRole, string> = {
  SUPER_ADMIN: "Super Admin",
  MUNICIPAL_ADMIN: "Administrador do Município",
  USER: "Usuário",
};

export const APP_ROLE_LABELS: Record<AppRole, string> = {
  PLATFORM_ADMIN: "Administrador da Plataforma",
  ORGANIZATION_ADMIN: "Administrador do Município",
  MUNICIPAL_MANAGER: "Gestor Municipal",
  CAPTURE_MANAGER: "Gestor de Captação",
  SECRETARIAT_MANAGER: "Gestor de Secretaria",
  PROJECT_EDITOR: "Editor de Projetos",
  TECHNICAL_REVIEWER: "Revisor Técnico",
  LEGAL_REVIEWER: "Revisor Jurídico",
  FINANCIAL_REVIEWER: "Revisor Financeiro",
  VIEWER: "Usuário",
};
