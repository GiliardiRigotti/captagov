"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(8) });
export async function login(formData: FormData) {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/login?error=invalid");
  try {
    await signIn("credentials", { ...parsed.data, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login?error=credentials");
    throw error;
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
