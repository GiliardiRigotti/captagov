import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Health check sem autenticação: usado pelo healthcheck do container web e
 * pelo container cron (que espera o app ficar saudável antes de disparar o
 * sync inicial). Confere também a conexão com o banco.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
