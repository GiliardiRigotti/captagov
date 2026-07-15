import { headers } from "next/headers";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Ações auditadas — usadas também como filtro na tela /admin/logs. */
export const AUDIT_ACTIONS = {
  LOGIN: "LOGIN",
  LOGIN_FAILED: "LOGIN_FAILED",
  LOGOUT: "LOGOUT",
  PASSWORD_CHANGE: "PASSWORD_CHANGE",
  PASSWORD_RESET: "PASSWORD_RESET",
  USER_CREATE: "USER_CREATE",
  USER_UPDATE: "USER_UPDATE",
  USER_DELETE: "USER_DELETE",
  USER_STATUS_CHANGE: "USER_STATUS_CHANGE",
  MUNICIPALITY_CREATE: "MUNICIPALITY_CREATE",
  MUNICIPALITY_UPDATE: "MUNICIPALITY_UPDATE",
  MUNICIPALITY_STATUS_CHANGE: "MUNICIPALITY_STATUS_CHANGE",
  ADMIN_CREATE: "ADMIN_CREATE",
} as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  LOGIN: "Login",
  LOGIN_FAILED: "Tentativa de login",
  LOGOUT: "Logout",
  PASSWORD_CHANGE: "Troca de senha",
  PASSWORD_RESET: "Reset de senha",
  USER_CREATE: "Criação de usuário",
  USER_UPDATE: "Alteração de usuário",
  USER_DELETE: "Exclusão de usuário",
  USER_STATUS_CHANGE: "Ativação/inativação de usuário",
  MUNICIPALITY_CREATE: "Criação de município",
  MUNICIPALITY_UPDATE: "Alteração de município",
  MUNICIPALITY_STATUS_CHANGE: "Ativação/inativação de município",
  ADMIN_CREATE: "Criação de administrador",
};

/**
 * IP do cliente a partir dos headers do request (atrás do Caddy vem em
 * x-forwarded-for). Fora de um request (ex.: sync da cron) retorna null.
 */
export async function getClientIp(): Promise<string | null> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    return headerList.get("x-real-ip");
  } catch {
    return null;
  }
}

export type AuditInput = {
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  tenantId?: string | null;
  actorId?: string | null;
  metadata?: Prisma.InputJsonValue;
  /** Informe explicitamente para pular a leitura de headers (ex.: já capturado antes). */
  ipAddress?: string | null;
};

/**
 * Registra um evento de auditoria. Nunca lança: falha de auditoria não pode
 * derrubar o fluxo de negócio (fica registrada no log do servidor).
 * Nunca receba senhas ou hashes em `metadata`.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    const ipAddress = input.ipAddress !== undefined ? input.ipAddress : await getClientIp();
    await prisma.auditLog.create({
      data: {
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        tenantId: input.tenantId ?? null,
        actorId: input.actorId ?? null,
        metadata: input.metadata ?? {},
        ipAddress,
      },
    });
  } catch (error) {
    console.error("[audit] falha ao registrar evento:", input.action, error);
  }
}
