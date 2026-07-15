import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { auth } from "@/auth";
import { ChangePasswordForm } from "@/components/change-password-form";

export const metadata: Metadata = { title: "Trocar senha" };

export default async function TrocarSenha() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-6 py-12">
      <div className="panel w-full max-w-md p-8">
        <KeyRound className="text-teal" />
        <h1 className="mt-5 text-2xl font-bold text-navy">Defina uma nova senha</h1>
        <p className="mt-2 text-sm text-slate-600">
          {session.user.mustChangePassword
            ? "Por segurança, troque a senha inicial antes de continuar usando o sistema."
            : "Escolha uma senha com pelo menos 8 caracteres."}
        </p>
        <ChangePasswordForm />
        <form action="/auth/signout" method="post" className="mt-6 text-center">
          <button className="text-sm text-slate-500 underline-offset-2 hover:underline">Sair e entrar com outra conta</button>
        </form>
      </div>
    </main>
  );
}
