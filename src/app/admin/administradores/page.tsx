import type { Metadata } from "next";
import Link from "next/link";
import { Filter, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatPhone } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { ResetPasswordButton } from "@/components/reset-password-button";
import { resetAdminPasswordAction } from "../municipios/actions";

export const metadata: Metadata = { title: "Administradores" };

export default async function AdministradoresPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const size = 20;

  const where: Prisma.MembershipWhereInput = { role: "ORGANIZATION_ADMIN", active: true, tenant: { deletedAt: null } };
  if (params.q) {
    where.OR = [
      { user: { fullName: { contains: params.q, mode: "insensitive" } } },
      { user: { email: { contains: params.q, mode: "insensitive" } } },
      { tenant: { name: { contains: params.q, mode: "insensitive" } } },
    ];
  }

  const [admins, count] = await prisma.$transaction([
    prisma.membership.findMany({
      where,
      include: {
        user: { select: { fullName: true, email: true, phone: true, active: true, lastAccessAt: true } },
        tenant: { select: { id: true, name: true, status: true, municipalities: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 1, select: { state: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.membership.count({ where }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-medium text-teal">Gestão da plataforma</p>
        <h1 className="mt-1 text-3xl font-bold text-navy">Administradores municipais</h1>
        <p className="mt-2 text-sm text-slate-600">Um administrador principal por município. Criação e substituição acontecem na tela do município.</p>
      </div>

      <form className="panel mt-7 flex flex-wrap items-end gap-4 p-5">
        <label className="label min-w-64 flex-1">Busca
          <div className="relative">
            <Search className="absolute left-3 top-3.5 text-slate-400" size={16} />
            <input className="field pl-9" name="q" defaultValue={params.q} placeholder="Nome, e-mail ou município" />
          </div>
        </label>
        <button className="btn-primary"><Filter size={16} />Filtrar</button>
      </form>

      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Administrador</th>
              <th className="px-5 py-3">Município</th>
              <th className="px-5 py-3">Telefone</th>
              <th className="px-5 py-3">Último acesso</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {admins.map((membership) => (
              <tr key={membership.id}>
                <td className="px-5 py-4">
                  <p className="font-medium text-navy">{membership.user.fullName ?? membership.user.email}</p>
                  <p className="text-xs text-slate-500">{membership.user.email}</p>
                </td>
                <td className="px-5 py-4">
                  <Link href={`/admin/municipios/${membership.tenant.id}`} className="text-navy hover:text-teal">{membership.tenant.name}</Link>
                  <p className="text-xs text-slate-500">{membership.tenant.municipalities[0]?.state ?? ""}</p>
                </td>
                <td className="px-5 py-4 text-slate-600">{formatPhone(membership.user.phone)}</td>
                <td className="px-5 py-4 text-slate-600">{formatDateTime(membership.user.lastAccessAt)}</td>
                <td className="px-5 py-4"><StatusBadge active={membership.user.active && membership.tenant.status === "ACTIVE"} /></td>
                <td className="px-5 py-4">
                  <ResetPasswordButton
                    action={resetAdminPasswordAction}
                    hidden={{ tenantId: membership.tenant.id }}
                    confirmMessage={`Gerar nova senha temporária para ${membership.user.fullName ?? membership.user.email}?`}
                  />
                </td>
              </tr>
            ))}
            {!admins.length && <tr><td colSpan={6} className="p-12 text-center text-slate-500">Nenhum administrador encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(count / size)} pathname="/admin/administradores" params={params} />
    </div>
  );
}
