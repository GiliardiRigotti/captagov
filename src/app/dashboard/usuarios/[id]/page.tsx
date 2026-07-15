import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/tenancy";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { MunicipalUserForm } from "@/components/municipal-user-form";
import { ResetPasswordButton } from "@/components/reset-password-button";
import { resetUserPasswordAction, updateUser } from "../actions";

export const metadata: Metadata = { title: "Editar usuário" };

export default async function EditarUsuarioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await getSessionContext();
  if (!context) redirect("/login");
  if (context.role !== "MUNICIPAL_ADMIN" || !context.tenantId) redirect("/dashboard");

  // Escopo do tenant + exclui o administrador municipal (gerido pelo Super Admin).
  const membership = await prisma.membership.findFirst({
    where: { tenantId: context.tenantId, userId: id, role: { not: "ORGANIZATION_ADMIN" } },
    include: { user: true },
  });
  if (!membership) notFound();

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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-navy">{membership.user.fullName ?? membership.user.email}</h1>
            <StatusBadge active={membership.user.active} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Cadastrado em {formatDateTime(membership.createdAt)} · Último acesso {formatDateTime(membership.user.lastAccessAt)}
          </p>
        </div>
        <ResetPasswordButton
          action={resetUserPasswordAction}
          hidden={{ userId: membership.userId }}
          confirmMessage={`Gerar nova senha temporária para ${membership.user.fullName ?? membership.user.email}? A senha atual deixará de funcionar.`}
        />
      </div>
      <div className="mt-7">
        <MunicipalUserForm
          action={updateUser}
          secretariats={secretariats}
          userId={membership.userId}
          submitLabel="Salvar alterações"
          defaults={{
            fullName: membership.user.fullName ?? undefined,
            cpf: membership.user.cpf ?? undefined,
            phone: membership.user.phone ?? undefined,
            email: membership.user.email,
            secretariatId: membership.secretariatId ?? undefined,
            position: membership.position ?? undefined,
          }}
        />
      </div>
    </div>
  );
}
