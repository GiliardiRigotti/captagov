import type { Metadata } from "next";
import Link from "next/link";
import { Filter, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { APP_ROLE_LABELS } from "@/lib/roles";
import { formatDateTime, maskCpf } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";

export const metadata: Metadata = { title: "Usuários" };

export default async function AdminUsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string; tenant?: string; status?: string; page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const size = 20;

  const where: Prisma.UserWhereInput = { isSuperAdmin: false };
  if (params.q) {
    where.OR = [
      { fullName: { contains: params.q, mode: "insensitive" } },
      { email: { contains: params.q, mode: "insensitive" } },
    ];
  }
  if (params.tenant) where.memberships = { some: { tenantId: params.tenant } };
  if (params.status === "active") where.active = true;
  if (params.status === "inactive") where.active = false;

  const [users, count, tenants] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        memberships: {
          where: { active: true },
          orderBy: { createdAt: "asc" },
          take: 1,
          include: { tenant: { select: { id: true, name: true } }, secretariat: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.user.count({ where }),
    prisma.tenant.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-medium text-teal">Gestão da plataforma</p>
        <h1 className="mt-1 text-3xl font-bold text-navy">Usuários</h1>
        <p className="mt-2 text-sm text-slate-600">Visão global somente-leitura. A gestão dos usuários é feita pelo administrador de cada município.</p>
      </div>

      <form className="panel mt-7 grid gap-4 p-5 md:grid-cols-4">
        <label className="label md:col-span-2">Busca
          <div className="relative">
            <Search className="absolute left-3 top-3.5 text-slate-400" size={16} />
            <input className="field pl-9" name="q" defaultValue={params.q} placeholder="Nome ou e-mail" />
          </div>
        </label>
        <label className="label">Município
          <select className="field" name="tenant" defaultValue={params.tenant ?? ""}>
            <option value="">Todos</option>
            {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
          </select>
        </label>
        <label className="label">Status
          <select className="field" name="status" defaultValue={params.status ?? ""}>
            <option value="">Todos</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
        </label>
        <button className="btn-primary md:col-start-4"><Filter size={16} />Filtrar</button>
      </form>

      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Usuário</th>
              <th className="px-5 py-3">CPF</th>
              <th className="px-5 py-3">Município</th>
              <th className="px-5 py-3">Perfil</th>
              <th className="px-5 py-3">Secretaria</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Último acesso</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((user) => {
              const membership = user.memberships[0];
              return (
                <tr key={user.id}>
                  <td className="px-5 py-4">
                    <p className="font-medium text-navy">{user.fullName ?? user.email}</p>
                    <p className="text-xs text-slate-500">{user.email}</p>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">{maskCpf(user.cpf)}</td>
                  <td className="px-5 py-4">
                    {membership ? (
                      <Link href={`/admin/municipios/${membership.tenant.id}`} className="text-navy hover:text-teal">{membership.tenant.name}</Link>
                    ) : (
                      <span className="text-xs text-slate-400">Sem vínculo</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{membership ? APP_ROLE_LABELS[membership.role] : "—"}</span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{membership?.secretariat?.name ?? "—"}</td>
                  <td className="px-5 py-4"><StatusBadge active={user.active} /></td>
                  <td className="px-5 py-4 text-slate-600">{formatDateTime(user.lastAccessAt)}</td>
                </tr>
              );
            })}
            {!users.length && <tr><td colSpan={7} className="p-12 text-center text-slate-500">Nenhum usuário encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(count / size)} pathname="/admin/usuarios" params={params} />
    </div>
  );
}
