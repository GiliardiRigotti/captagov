import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Filter, Plus, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { UFS } from "@/validations/br";
import { toggleMunicipalityStatus } from "./actions";

export const metadata: Metadata = { title: "Municípios" };

export default async function MunicipiosPage({ searchParams }: { searchParams: Promise<{ q?: string; uf?: string; status?: string; page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const size = 20;

  const where: Prisma.TenantWhereInput = { deletedAt: null };
  if (params.status === "ACTIVE" || params.status === "INACTIVE") where.status = params.status;
  if (params.uf) where.municipalities = { some: { state: params.uf, deletedAt: null } };
  if (params.q) {
    where.OR = [
      { name: { contains: params.q, mode: "insensitive" } },
      { municipalities: { some: { name: { contains: params.q, mode: "insensitive" }, deletedAt: null } } },
    ];
  }

  const [tenants, count] = await prisma.$transaction([
    prisma.tenant.findMany({
      where,
      include: {
        municipalities: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 1 },
        memberships: { where: { role: "ORGANIZATION_ADMIN", active: true }, take: 1, include: { user: { select: { fullName: true, email: true } } } },
        _count: { select: { memberships: { where: { active: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.tenant.count({ where }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal">Gestão da plataforma</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Municípios</h1>
          <p className="mt-2 text-sm text-slate-600">Cadastre municípios, defina o administrador e controle o acesso.</p>
        </div>
        <Link href="/admin/municipios/novo" className="btn-primary"><Plus size={16} />Novo município</Link>
      </div>

      <form className="panel mt-7 grid gap-4 p-5 md:grid-cols-4">
        <label className="label md:col-span-2">Busca
          <div className="relative">
            <Search className="absolute left-3 top-3.5 text-slate-400" size={16} />
            <input className="field pl-9" name="q" defaultValue={params.q} placeholder="Nome do município" />
          </div>
        </label>
        <label className="label">UF
          <select className="field" name="uf" defaultValue={params.uf ?? ""}>
            <option value="">Todas</option>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </select>
        </label>
        <label className="label">Status
          <select className="field" name="status" defaultValue={params.status ?? ""}>
            <option value="">Todos</option>
            <option value="ACTIVE">Ativo</option>
            <option value="INACTIVE">Inativo</option>
          </select>
        </label>
        <button className="btn-primary self-end md:col-start-4"><Filter size={16} />Filtrar</button>
      </form>

      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Município</th>
              <th className="px-5 py-3">UF</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Administrador</th>
              <th className="px-5 py-3">Usuários</th>
              <th className="px-5 py-3">Criado em</th>
              <th className="px-5 py-3">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tenants.map((tenant) => {
              const municipality = tenant.municipalities[0];
              const admin = tenant.memberships[0]?.user;
              const nextStatus = tenant.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
              return (
                <tr key={tenant.id}>
                  <td className="px-5 py-4">
                    <Link href={`/admin/municipios/${tenant.id}`} className="font-medium text-navy hover:text-teal">{tenant.name}</Link>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{municipality?.state ?? "—"}</td>
                  <td className="px-5 py-4"><StatusBadge active={tenant.status === "ACTIVE"} /></td>
                  <td className="px-5 py-4">
                    {admin ? (
                      <>
                        <p className="text-slate-700">{admin.fullName ?? admin.email}</p>
                        <p className="text-xs text-slate-500">{admin.email}</p>
                      </>
                    ) : (
                      <span className="text-xs text-amber-700">Sem administrador</span>
                    )}
                  </td>
                  <td className="px-5 py-4 tabular-nums text-slate-600">{tenant._count.memberships}</td>
                  <td className="px-5 py-4 text-slate-600">{formatDate(tenant.createdAt)}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/municipios/${tenant.id}`} className="btn-secondary">Visualizar</Link>
                      <form action={toggleMunicipalityStatus}>
                        <input type="hidden" name="tenantId" value={tenant.id} />
                        <input type="hidden" name="status" value={nextStatus} />
                        <ConfirmSubmit
                          className="btn-secondary"
                          message={tenant.status === "ACTIVE"
                            ? `Inativar ${tenant.name}? Todos os usuários deste município perderão o acesso.`
                            : `Reativar ${tenant.name}?`}
                        >
                          {tenant.status === "ACTIVE" ? "Inativar" : "Ativar"}
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!tenants.length && (
              <tr>
                <td colSpan={7} className="p-12 text-center text-slate-500">
                  <Building2 className="mx-auto mb-3 text-slate-300" size={32} />
                  Nenhum município encontrado. Cadastre o primeiro em “Novo município”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(count / size)} pathname="/admin/municipios" params={params} />
    </div>
  );
}
