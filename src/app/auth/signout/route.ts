import { NextResponse } from "next/server";
import { auth, signOut } from "@/auth";
import { AUDIT_ACTIONS, logAudit } from "@/services/audit";

export async function POST(request: Request) {
  // Captura a sessão ANTES do signOut — depois dele o cookie já foi limpo.
  const session = await auth();
  if (session?.user?.id) {
    await logAudit({
      action: AUDIT_ACTIONS.LOGOUT,
      entityType: "session",
      actorId: session.user.id,
      tenantId: session.user.tenantId ?? null,
    });
  }
  await signOut({ redirect: false });
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
