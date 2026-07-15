import type { DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";
import type { GlobalRole } from "@/lib/roles";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: GlobalRole;
      tenantId: string | null;
      mustChangePassword: boolean;
    } & DefaultSession["user"];
  }

  /** Objeto devolvido pelo authorize() — origem dos campos copiados para o JWT. */
  interface User {
    role: GlobalRole;
    tenantId: string | null;
    mustChangePassword: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    role?: GlobalRole;
    tenantId?: string | null;
    mustChangePassword?: boolean;
  }
}
