import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { computeGlobalRole } from "@/lib/roles";
import { AUDIT_ACTIONS, logAudit } from "@/services/audit";
import authConfig from "./auth.config";

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(8) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      // A auditoria de LOGIN/LOGIN_FAILED mora aqui (e não na server action de
      // login) para cobrir também sign-ins feitos direto na rota do Auth.js.
      // authorize só roda no sign-in — nunca na validação de sessão (JWT).
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const failed = (reason: string, extra?: { actorId?: string; tenantId?: string }) =>
          logAudit({
            action: AUDIT_ACTIONS.LOGIN_FAILED,
            entityType: "session",
            actorId: extra?.actorId ?? null,
            tenantId: extra?.tenantId ?? null,
            metadata: { email: parsed.data.email, reason },
          });

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          include: {
            memberships: {
              where: { active: true },
              orderBy: { createdAt: "asc" },
              take: 1,
              include: { tenant: { select: { status: true, deletedAt: true } } },
            },
          },
        });
        if (!user) {
          await failed("unknown_user");
          return null;
        }
        if (!user.active) {
          await failed("inactive_user", { actorId: user.id });
          return null;
        }
        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) {
          await failed("wrong_password", { actorId: user.id });
          return null;
        }
        const membership = user.memberships[0] ?? null;
        // Município inativado (ou excluído) bloqueia o login de todos os seus
        // usuários — só o super admin continua entrando.
        if (!user.isSuperAdmin && membership && (membership.tenant.status === "INACTIVE" || membership.tenant.deletedAt)) {
          await failed("inactive_tenant", { actorId: user.id, tenantId: membership.tenantId });
          return null;
        }

        const tenantId = user.isSuperAdmin ? null : (membership?.tenantId ?? null);
        await prisma.user.update({ where: { id: user.id }, data: { lastAccessAt: new Date() } });
        await logAudit({ action: AUDIT_ACTIONS.LOGIN, entityType: "session", actorId: user.id, tenantId });

        return {
          id: user.id,
          email: user.email,
          name: user.fullName ?? undefined,
          role: computeGlobalRole({ isSuperAdmin: user.isSuperAdmin, membershipRole: membership?.role ?? null }),
          tenantId,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  // callbacks jwt/session herdados de auth.config.ts (compartilhados com o middleware).
});
