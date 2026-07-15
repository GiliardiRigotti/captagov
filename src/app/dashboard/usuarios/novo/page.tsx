import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/tenancy";
import { MunicipalUserForm } from "@/components/municipal-user-form";
import { createUser } from "../actions";

export const metadata: Metadata = { title: "Novo usuário" };

export default async function NovoUsuarioPage() {
  const context = await getSessionContext();
  if (!context) redirect("/login");
  if (context.role !== "MUNICIPAL_ADMIN" || !context.tenantId) redirect("/dashboard");

  const secretariats = await prisma.secretariat.findMany({
    where: { tenantId: context.tenantId, deletedAt: null },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard/usuarios" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft size={16} />Voltar para usuários
      </Link>
      <h1 className="mt-3 text-3xl font-bold text-navy">Novo usuário</h1>
      <p className="mt-2 text-sm text-slate-600">O usuário receberá o perfil operacional e deverá trocar a senha no primeiro acesso.</p>
      <div className="mt-7">
        <MunicipalUserForm action={createUser} secretariats={secretariats} submitLabel="Cadastrar usuário" />
      </div>
    </div>
  );
}
