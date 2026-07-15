"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeGlobalRole } from "@/lib/roles";

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(8) });
export async function login(formData: FormData) {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/login?error=invalid");
  try {
    // Auditoria de LOGIN/LOGIN_FAILED e lastAccessAt acontecem no authorize()
    // (auth.ts), cobrindo qualquer caminho de sign-in.
    await signIn("credentials", { ...parsed.data, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login?error=credentials");
    throw error;
  }

  // signIn ok — busca papel/estado direto no banco para decidir o destino
  // (determinístico, sem depender do timing do cookie recém-criado).
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: {
      isSuperAdmin: true,
      mustChangePassword: true,
      memberships: { where: { active: true }, orderBy: { createdAt: "asc" }, take: 1, select: { role: true } },
    },
  });
  if (user?.mustChangePassword) redirect("/trocar-senha");
  if (user && computeGlobalRole({ isSuperAdmin: user.isSuperAdmin, membershipRole: user.memberships[0]?.role ?? null }) === "SUPER_ADMIN") {
    redirect("/admin");
  }
  redirect("/dashboard");
}

export async function requestPasswordReset(formData: FormData) {
  const email = z.string().email().safeParse(formData.get("email"));
  if (!email.success) redirect("/login?error=invalid");
  // Sem serviço de e-mail configurado nesta fase: a UI mantém o fluxo de
  // "esqueci minha senha" para uso futuro, mas nenhuma ação é executada aqui.
  redirect("/login?message=reset");
}
