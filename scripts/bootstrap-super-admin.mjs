/**
 * Bootstrap idempotente do Super Admin em produção. Roda no start do
 * container web (ver CMD do Dockerfile), depois do `prisma migrate deploy`.
 *
 * Lê SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD do ambiente:
 *  - ausentes            → não faz nada (log e exit 0);
 *  - usuário não existe  → cria com isSuperAdmin=true (senha ≥ 12 chars);
 *  - usuário já existe   → apenas garante isSuperAdmin/active (promote-only,
 *                          NUNCA sobrescreve a senha de uma conta existente).
 *
 * JS puro (sem tsx, que é devDependency e não existe na imagem final);
 * usa apenas dependências de produção: @prisma/client e bcryptjs.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD;

if (!email || !password) {
  console.log("[bootstrap] SUPER_ADMIN_EMAIL/SUPER_ADMIN_PASSWORD não definidos — bootstrap ignorado.");
  process.exit(0);
}
if (!/^\S+@\S+\.\S+$/.test(email)) {
  console.error("[bootstrap] SUPER_ADMIN_EMAIL inválido.");
  process.exit(1);
}
if (password.length < 12) {
  console.error("[bootstrap] SUPER_ADMIN_PASSWORD deve ter pelo menos 12 caracteres.");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.isSuperAdmin && existing.active) {
      console.log(`[bootstrap] Super admin ${email} já existe — nada a fazer.`);
    } else {
      await prisma.user.update({ where: { id: existing.id }, data: { isSuperAdmin: true, active: true } });
      console.log(`[bootstrap] Usuário ${email} promovido a super admin (senha preservada).`);
    }
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: { email, passwordHash, fullName: "Super Admin", isSuperAdmin: true },
    });
    console.log(`[bootstrap] Super admin ${email} criado.`);
  }
} catch (error) {
  console.error("[bootstrap] Falha ao garantir o super admin:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
