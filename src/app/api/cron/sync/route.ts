import { NextResponse } from "next/server";
import { syncAllConnectors } from "@/services/connectors/sync";

/**
 * Disparo da sincronização automática de conectores. Chamado por um cron
 * externo (ver serviço `cron` em docker-compose.yml) duas vezes ao dia,
 * nunca por um usuário logado — por isso a autorização é um segredo
 * compartilhado (CRON_SECRET), não uma sessão.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization");
  if (!secret || provided !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const results = await syncAllConnectors();
  return NextResponse.json({ results });
}
