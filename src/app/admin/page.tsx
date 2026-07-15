import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarPlus, PauseCircle, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { groupByMonth } from "@/lib/charts";
import { formatDate } from "@/lib/format";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { BarList } from "@/components/charts/bar-list";
import { TrendChart } from "@/components/charts/trend-chart";

export const metadata: Metadata = { title: "Administração" };

export default async function AdminDashboard() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalMunicipalities,
    activeMunicipalities,
    inactiveMunicipalities,
    totalUsers,
    totalAdmins,
    newThisMonth,
    municipalitiesByState,
    tenantDates,
    userDates,
    usersByTenant,
    latestTenants,
  ] = await Promise.all([
    prisma.tenant.count({ where: { deletedAt: null } }),
    prisma.tenant.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.tenant.count({ where: { deletedAt: null, status: "INACTIVE" } }),
    prisma.user.count({ where: { isSuperAdmin: false } }),
    prisma.membership.count({ where: { role: "ORGANIZATION_ADMIN", active: true, tenant: { deletedAt: null } } }),
    prisma.tenant.count({ where: { deletedAt: null, createdAt: { gte: startOfMonth } } }),
    prisma.municipality.groupBy({ by: ["state"], where: { deletedAt: null, tenant: { deletedAt: null } }, _count: { _all: true } }),
    prisma.tenant.findMany({ where: { deletedAt: null }, select: { createdAt: true } }),
    prisma.user.findMany({ where: { isSuperAdmin: false }, select: { createdAt: true } }),
    prisma.membership.groupBy({ by: ["tenantId"], where: { active: true, tenant: { deletedAt: null } }, _count: { _all: true } }),
    prisma.tenant.findMany({
      where: { deletedAt: null },
      include: {
        municipalities: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 1 },
        memberships: { where: { role: "ORGANIZATION_ADMIN", active: true }, take: 1, include: { user: { select: { fullName: true, email: true } } } },
        _count: { select: { memberships: { where: { active: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const stateChart = municipalitiesByState
    .map((row) => ({ label: row.state, value: row._count._all }))
    .sort((a, b) => b.value - a.value);

  const topTenantIds = usersByTenant
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 10);
  const tenantNames = new Map(
    (await prisma.tenant.findMany({ where: { id: { in: topTenantIds.map((row) => row.tenantId) } }, select: { id: true, name: true } }))
      .map((tenant) => [tenant.id, tenant.name]),
  );
  const usersByTenantChart = topTenantIds.map((row) => ({ label: tenantNames.get(row.tenantId) ?? "—", value: row._count._all }));

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-medium text-teal">Visão geral da plataforma</p>
        <h1 className="mt-1 text-3xl font-bold text-navy">Dashboard</h1>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total de municípios" value={totalMunicipalities} icon={Building2} />
        <StatCard label="Municípios ativos" value={activeMunicipalities} icon={Building2} />
        <StatCard label="Municípios inativos" value={inactiveMunicipalities} icon={PauseCircle} />
        <StatCard label="Total de usuários" value={totalUsers} icon={Users} />
        <StatCard label="Administradores municipais" value={totalAdmins} icon={ShieldCheck} />
        <StatCard label="Novos municípios no mês" value={newThisMonth} icon={CalendarPlus} hint={`Desde ${formatDate(startOfMonth)}`} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <BarList title="Municípios por estado" items={stateChart} emptyMessage="Nenhum município cadastrado." />
        <BarList title="Usuários por município (top 10)" items={usersByTenantChart} emptyMessage="Nenhum usuário vinculado." />
        <TrendChart title="Crescimento de municípios" hint="Últimos 12 meses" points={groupByMonth(tenantDates.map((row) => row.createdAt), 12)} />
        <TrendChart title="Crescimento de usuários" hint="Últimos 12 meses" points={groupByMonth(userDates.map((row) => row.createdAt), 12)} />
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-navy">Últimos municípios cadastrados</h2>
          <Link href="/admin/municipios" className="text-sm text-teal hover:underline">Ver todos</Link>
        </div>
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Município</th>
                <th className="px-5 py-3">UF</th>
                <th className="px-5 py-3">Administrador</th>
                <th className="px-5 py-3">Usuários</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {latestTenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td className="px-5 py-4">
                    <Link href={`/admin/municipios/${tenant.id}`} className="font-medium text-navy hover:text-teal">{tenant.name}</Link>
                    <p className="text-xs text-slate-500">Criado em {formatDate(tenant.createdAt)}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{tenant.municipalities[0]?.state ?? "—"}</td>
                  <td className="px-5 py-4 text-slate-600">{tenant.memberships[0]?.user.fullName ?? tenant.memberships[0]?.user.email ?? "—"}</td>
                  <td className="px-5 py-4 tabular-nums text-slate-600">{tenant._count.memberships}</td>
                  <td className="px-5 py-4"><StatusBadge active={tenant.status === "ACTIVE"} /></td>
                </tr>
              ))}
              {!latestTenants.length && <tr><td colSpan={5} className="p-10 text-center text-slate-500">Nenhum município cadastrado ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
