import type { Metadata } from "next";
import { Filter } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTION_LABELS, type AuditAction } from "@/services/audit";
import { Pagination } from "@/components/pagination";

export const metadata: Metadata = { title: "Logs de auditoria" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ action?: string; tenant?: string; from?: string; to?: string; page?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const size = 50;

  const where: Prisma.AuditLogWhereInput = {};
  if (params.action) where.action = params.action;
  if (params.tenant) where.tenantId = params.tenant;
  if (params.from && DATE_RE.test(params.from)) where.createdAt = { ...(where.createdAt as object), gte: new Date(`${params.from}T00:00:00-03:00`) };
  if (params.to && DATE_RE.test(params.to)) where.createdAt = { ...(where.createdAt as object), lte: new Date(`${params.to}T23:59:59-03:00`) };

  const [logs, count, tenants] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        actor: { select: { fullName: true, email: true } },
        tenant: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.auditLog.count({ where }),
    prisma.tenant.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div>
        <p className="text-sm font-medium text-teal">Auditoria</p>
        <h1 className="mt-1 text-3xl font-bold text-navy">Logs do sistema</h1>
        <p className="mt-2 text-sm text-slate-600">Ações relevantes registradas com usuário, data/hora, IP e entidade afetada.</p>
      </div>

      <form className="panel mt-7 grid gap-4 p-5 md:grid-cols-5">
        <label className="label">Ação
          <select className="field" name="action" defaultValue={params.action ?? ""}>
            <option value="">Todas</option>
            {Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="label">Município
          <select className="field" name="tenant" defaultValue={params.tenant ?? ""}>
            <option value="">Todos</option>
            {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
          </select>
        </label>
        <label className="label">De
          <input className="field" type="date" name="from" defaultValue={params.from} />
        </label>
        <label className="label">Até
          <input className="field" type="date" name="to" defaultValue={params.to} />
        </label>
        <button className="btn-primary self-end"><Filter size={16} />Filtrar</button>
      </form>

      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Data/hora</th>
              <th className="px-5 py-3">Usuário</th>
              <th className="px-5 py-3">Ação</th>
              <th className="px-5 py-3">Entidade</th>
              <th className="px-5 py-3">IP</th>
              <th className="px-5 py-3">Município</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.map((log) => (
              <tr key={String(log.id)}>
                <td className="px-5 py-3 whitespace-nowrap text-slate-600">{formatDateTime(log.createdAt)}</td>
                <td className="px-5 py-3">{log.actor ? (log.actor.fullName ?? log.actor.email) : <span className="text-slate-400">Sistema</span>}</td>
                <td className="px-5 py-3">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{AUDIT_ACTION_LABELS[log.action as AuditAction] ?? log.action}</span>
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {log.entityType}
                  {log.entityId && <span className="ml-1 font-mono text-xs text-slate-400">{log.entityId.slice(0, 8)}…</span>}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-600">{log.ipAddress ?? "—"}</td>
                <td className="px-5 py-3 text-slate-600">{log.tenant?.name ?? "—"}</td>
              </tr>
            ))}
            {!logs.length && <tr><td colSpan={6} className="p-12 text-center text-slate-500">Nenhum registro para os filtros selecionados.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(count / size)} pathname="/admin/logs" params={params} />
    </div>
  );
}
