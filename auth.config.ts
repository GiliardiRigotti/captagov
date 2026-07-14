import type { NextAuthConfig } from "next-auth";

/**
 * Config Edge-safe, usada pelo middleware. Não inclui o Credentials
 * provider nem nada que dependa de Prisma/bcrypt (módulos Node.js que não
 * rodam no Edge Runtime) — apenas decide se uma sessão existe.
 * A verificação de credenciais em si roda em auth.ts (Node.js runtime).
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
  },
} satisfies NextAuthConfig;
