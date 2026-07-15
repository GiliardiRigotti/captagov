import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, CalendarClock, CheckCircle2, Clock3, Heart, Landmark, PauseCircle, Radar, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionContext, type SessionContext } from "@/lib/tenancy";
import { groupByDay, groupByMonth } from "@/lib/charts";
import { formatDate, formatDateTime } from "@/lib/format";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { BarList } from "@/components/charts/bar-list";
import { TrendChart } from "@/components/charts/trend-chart";

export default async function Dashboard() {
  const context = await getSessionContext();
  if (!context) redirect("/login");
  if (!context.tenantId) return <OnboardingView />;
  if (context.role === "MUNICIPAL_ADMIN") return <MunicipalAdminDashboard context={context} />;
  return <OperationalDashboard context={context} />;
}

/** Usuário autenticado sem organização — fluxo de onboarding legado. */
function OnboardingView() {
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal">Fase 1 · Fundação</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Visão geral</h1>
          <p className="mt-2 text-sm text-slate-600">Configure a estrutura que será usada para avaliar aderência.</p>
        </div>
        <Link className="btn-primary" href="/dashboard/estrutura">Cadastrar município <ArrowRight size={17} /></Link>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[[Building2, "Estrutura municipal", "Município, secretarias e áreas"], [CheckCircle2, "Base segura", "Isolamento por organização aplicado em cada consulta"], [Clock3, "Próxima etapa", "Conectores e sincronização automática"]].map(([Icon, title, text]) => {
          const I = Icon as typeof Building2;
          return (
            <section className="panel p-5" key={String(title)}>
              <I className="text-teal" />
              <h2 className="mt-4 font-semibold text-navy">{String(title)}</h2>
              <p className="mt-1 text-sm text-slate-500">{String(text)}</p>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Dashboard de gestão do administrador municipal. */
async function MunicipalAdminDashboard({ context }: { context: SessionContext }) {
  const tenantId = context.tenantId!;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers,
    inactiveUsers,
    secretariatCount,
    lastAccess,
    membershipsBySecretariat,
    membershipDates,
    loginEvents,
    membershipsByPosition,
    latestMemberships,
  ] = await Promise.all([
    prisma.membership.count({ where: { tenantId, active: true } }),
    prisma.membership.count({ where: { tenantId, active: true, user: { active: true } } }),
    prisma.membership.count({ where: { tenantId, user: { active: false } } }),
    prisma.secretariat.count({ where: { tenantId, deletedAt: null } }),
    prisma.user.findFirst({
      where: { memberships: { some: { tenantId } }, lastAccessAt: { not: null } },
      orderBy: { lastAccessAt: "desc" },
      select: { fullName: true, email: true, lastAccessAt: true },
    }),
    prisma.membership.groupBy({ by: ["secretariatId"], where: { tenantId, active: true }, _count: { _all: true } }),
    prisma.membership.findMany({ where: { tenantId }, select: { createdAt: true } }),
    prisma.auditLog.findMany({ where: { tenantId, action: "LOGIN", createdAt: { gte: thirtyDaysAgo } }, select: { createdAt: true } }),
    prisma.membership.groupBy({ by: ["position"], where: { tenantId, active: true }, _count: { _all: true } }),
    prisma.membership.findMany({
      where: { tenantId, role: { not: "ORGANIZATION_ADMIN" } },
      include: { user: { select: { fullName: true, email: true, active: true, lastAccessAt: true } }, secretariat: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const secretariatNames = new Map(
    (await prisma.secretariat.findMany({
      where: { id: { in: membershipsBySecretariat.map((row) => row.secretariatId).filter((id): id is string => Boolean(id)) } },
      select: { id: true, name: true },
    })).map((secretariat) => [secretariat.id, secretariat.name]),
  );
  const bySecretariat = membershipsBySecretariat
    .map((row) => ({ label: row.secretariatId ? (secretariatNames.get(row.secretariatId) ?? "—") : "Sem secretaria", value: row._count._all }))
    .sort((a, b) => b.value - a.value);
  const byPosition = membershipsByPosition
    .map((row) => ({ label: row.position ?? "Sem cargo", value: row._count._all }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal">Gestão do município</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Visão geral</h1>
          <p className="mt-2 text-sm text-slate-600">{context.tenantName}</p>
        </div>
        <Link className="btn-primary" href="/dashboard/usuarios">Gerenciar usuários <ArrowRight size={17} /></Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total de usuários" value={totalUsers} icon={Users} />
        <StatCard label="Usuários ativos" value={activeUsers} icon={CheckCircle2} />
        <StatCard label="Usuários inativos" value={inactiveUsers} icon={PauseCircle} />
        <StatCard label="Secretarias" value={secretariatCount} icon={Landmark} />
        <StatCard
          label="Último acesso"
          value={lastAccess?.lastAccessAt ? formatDate(lastAccess.lastAccessAt) : "—"}
          hint={lastAccess ? `${lastAccess.fullName ?? lastAccess.email} · ${formatDateTime(lastAccess.lastAccessAt)}` : "Nenhum acesso registrado"}
          icon={CalendarClock}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <BarList title="Usuários por secretaria" items={bySecretariat} emptyMessage="Nenhum usuário vinculado a secretaria." />
        <BarList title="Distribuição por cargo" items={byPosition} emptyMessage="Nenhum cargo informado." />
        <TrendChart title="Crescimento de usuários" hint="Últimos 12 meses" points={groupByMonth(membershipDates.map((row) => row.createdAt), 12)} />
        <TrendChart title="Acessos ao sistema" hint="Logins nos últimos 30 dias" points={groupByDay(loginEvents.map((row) => row.createdAt), 30)} />
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-navy">Últimos usuários cadastrados</h2>
          <Link href="/dashboard/usuarios" className="text-sm text-teal hover:underline">Ver todos</Link>
        </div>
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Nome</th>
                <th className="px-5 py-3">Secretaria</th>
                <th className="px-5 py-3">Cargo</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Último acesso</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {latestMemberships.map((membership) => (
                <tr key={membership.id}>
                  <td className="px-5 py-4">
                    <Link href={`/dashboard/usuarios/${membership.userId}`} className="font-medium text-navy hover:text-teal">
                      {membership.user.fullName ?? membership.user.email}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{membership.secretariat?.name ?? "—"}</td>
                  <td className="px-5 py-4 text-slate-600">{membership.position ?? "—"}</td>
                  <td className="px-5 py-4"><StatusBadge active={membership.user.active} /></td>
                  <td className="px-5 py-4 text-slate-600">{formatDateTime(membership.user.lastAccessAt)}</td>
                </tr>
              ))}
              {!latestMemberships.length && (
                <tr><td colSpan={5} className="p-10 text-center text-slate-500">Nenhum usuário operacional cadastrado ainda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** Visão operacional do usuário comum — foco no Radar. */
async function OperationalDashboard({ context }: { context: SessionContext }) {
  const tenantId = context.tenantId!;
  const today = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [openCount, closingSoonCount, favoriteCount, closingSoon] = await Promise.all([
    prisma.opportunity.count({ where: { tenantId, deletedAt: null, OR: [{ closingDate: null }, { closingDate: { gte: today } }] } }),
    prisma.opportunity.count({ where: { tenantId, deletedAt: null, closingDate: { gte: today, lte: in30Days } } }),
    prisma.opportunityFavorite.count({ where: { tenantId, userId: context.userId } }),
    prisma.opportunity.findMany({
      where: { tenantId, deletedAt: null, closingDate: { gte: today } },
      orderBy: { closingDate: "asc" },
      take: 5,
      select: { id: true, title: true, sourceName: true, closingDate: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal">{context.tenantName}</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Visão geral</h1>
          <p className="mt-2 text-sm text-slate-600">Acompanhe as oportunidades de captação do seu município.</p>
        </div>
        <Link className="btn-primary" href="/dashboard/oportunidades">Abrir Radar <ArrowRight size={17} /></Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <StatCard label="Oportunidades abertas" value={openCount} icon={Radar} />
        <StatCard label="Fechando em 30 dias" value={closingSoonCount} icon={CalendarClock} />
        <StatCard label="Minhas favoritas" value={favoriteCount} icon={Heart} />
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-navy">Prazos mais próximos</h2>
        <div className="panel mt-3 divide-y">
          {closingSoon.map((opportunity) => (
            <Link key={opportunity.id} href={`/dashboard/oportunidades/${opportunity.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm hover:bg-slate-50">
              <div>
                <p className="font-medium text-navy">{opportunity.title}</p>
                <p className="text-xs text-slate-500">{opportunity.sourceName}</p>
              </div>
              <p className="text-xs font-medium text-slate-600">{formatDate(opportunity.closingDate)}</p>
            </Link>
          ))}
          {!closingSoon.length && <p className="px-5 py-8 text-center text-sm text-slate-500">Nenhuma oportunidade com prazo definido no momento.</p>}
        </div>
      </div>
    </div>
  );
}
