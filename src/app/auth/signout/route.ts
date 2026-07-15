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

  // Atrás do proxy reverso (Caddy, sem porta publicada), request.url pode
  // refletir o bind interno do servidor Next.js (0.0.0.0:3000) em vez do
  // host público — usamos os mesmos headers encaminhados que o trustHost
  // do Auth.js já confia (auth.config.ts) para montar a URL correta.
  const requestUrl = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto") ?? requestUrl.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? requestUrl.host;
  return NextResponse.redirect(new URL("/login", `${proto}://${host}`), 303);
}
