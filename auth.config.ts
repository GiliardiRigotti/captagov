import type { NextAuthConfig } from "next-auth";

/**
 * Config Edge-safe, usada pelo middleware. Não inclui o Credentials
 * provider nem nada que dependa de Prisma/bcrypt (módulos Node.js que não
 * rodam no Edge Runtime) — apenas decide se uma sessão existe.
 * A verificação de credenciais em si roda em auth.ts (Node.js runtime).
 *
 * Os callbacks jwt/session PRECISAM ficar aqui (e não em auth.ts): o
 * middleware instancia NextAuth(authConfig) separadamente, e sem eles o
 * req.auth.user não carregaria role/tenantId. São funções puras: apenas
 * copiam os campos calculados pelo authorize() no sign-in (o único momento
 * em que `user` está presente) do token para a sessão. Tokens antigos, de
 * antes do modelo de papéis, degradam para USER — o dono precisa refazer
 * login para acessar áreas administrativas.
 */
export default {
  // Self-hospedado (sem Vercel), então precisamos confiar explicitamente no
  // Host header recebido — sem isso o Auth.js rejeita todo request em produção.
  trustHost: true,
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    authorized({ auth }) {
      return Boolean(auth?.user);
    },
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.mustChangePassword = user.mustChangePassword;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        session.user.role = token.role ?? "USER";
        session.user.tenantId = token.tenantId ?? null;
        session.user.mustChangePassword = token.mustChangePassword ?? false;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
