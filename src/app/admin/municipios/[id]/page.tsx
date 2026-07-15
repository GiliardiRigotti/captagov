import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatCnpj, formatCpf, formatDateTime, formatPhone } from "@/lib/format";
import { AUDIT_ACTION_LABELS, type AuditAction } from "@/services/audit";
import { MunicipalityForm } from "@/components/admin/municipality-form";
import { AdminUserForm } from "@/components/admin/admin-user-form";
import { ResetPasswordButton } from "@/components/reset-password-button";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { StatCard } from "@/components/stat-card";
import { createMunicipalityAdminAction, resetAdminPasswordAction, toggleMunicipalityStatus, updateMunicipalityAction } from "../actions";

export const metadata: Metadata = { title: "Município" };

export default async function MunicipioDetailPage({ searchParams, params }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;

  const tenant = await prisma.tenant.findFirst({
    where: { id, deletedAt: null },
    include: {
      municipalities: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 1 },
      memberships: {
        where: { role: "ORGANIZATION_ADMIN", active: true },
        take: 1,
        include: { user: { select: { id: true, fullName: true, email: true, cpf: true, phone: true, lastAccessAt: true, active: true } } },
      },
      _count: { select: { memberships: { where: { active: true } }, opportunities: { where: { deletedAt: null } } } },
    },
  });
  if (!tenant) notFound();

  const municipality = tenant.municipalities[0];
  const adminMembership = tenant.memberships[0];
  const admin = adminMembership?.user;
  const nextStatus = tenant.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

  const recentLogs = await prisma.auditLog.findMany({
    where: { tenantId: tenant.id },
    orderBy: { createdAt: "desc" },
    take: 6,
    include: { actor: { select: { fullName: true, email: true } } },
  });

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/admin/municipios" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft size={16} />Voltar para municípios
      </Link>

      {created && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Município cadastrado. A primeira sincronização do Radar já foi disparada em segundo plano.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-navy">{tenant.name}</h1>
            <StatusBadge active={tenant.status === "ACTIVE"} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {municipality ? `${municipality.name} · ${municipality.state}` : "Sem município geográfico"}
            {tenant.cnpj ? ` · CNPJ ${formatCnpj(tenant.cnpj)}` : ""}
          </p>
        </div>
        <form action={toggleMunicipalityStatus}>
          <input type="hidden" name="tenantId" value={tenant.id} />
          <input type="hidden" name="status" value={nextStatus} />
          <ConfirmSubmit
            className="btn-secondary"
            message={tenant.status === "ACTIVE"
              ? `Inativar ${tenant.name}? Todos os usuários deste município perderão o acesso e a sincronização será pausada.`
              : `Reativar ${tenant.name}?`}
          >
            {tenant.status === "ACTIVE" ? "Inativar município" : "Ativar município"}
          </ConfirmSubmit>
        </form>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Usuários ativos" value={tenant._count.memberships} icon={Users} />
        <StatCard label="Oportunidades no Radar" value={tenant._count.opportunities} hint="Alimentado pela sincronização automática" />
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-navy">Administrador do município</h2>
        <div className="panel mt-3 p-5">
          {admin ? (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 font-medium text-navy"><ShieldCheck size={16} className="text-teal" />{admin.fullName ?? admin.email}</p>
                <dl className="mt-2 space-y-1 text-sm text-slate-600">
                  <div className="flex gap-2"><dt className="text-slate-500">E-mail:</dt><dd>{admin.email}</dd></div>
                  <div className="flex gap-2"><dt className="text-slate-500">CPF:</dt><dd>{formatCpf(admin.cpf)}</dd></div>
                  <div className="flex gap-2"><dt className="text-slate-500">Telefone:</dt><dd>{formatPhone(admin.phone)}</dd></div>
                  <div className="flex gap-2"><dt className="text-slate-500">Cargo:</dt><dd>{adminMembership.position ?? "—"}</dd></div>
                  <div className="flex gap-2"><dt className="text-slate-500">Último acesso:</dt><dd>{formatDateTime(admin.lastAccessAt)}</dd></div>
                </dl>
              </div>
              <ResetPasswordButton
                action={resetAdminPasswordAction}
                hidden={{ tenantId: tenant.id }}
                label="Resetar senha do administrador"
                confirmMessage={`Gerar nova senha temporária para ${admin.fullName ?? admin.email}? A senha atual deixará de funcionar.`}
              />
            </div>
          ) : (
            <>
              <p className="text-sm text-amber-700">Este município ainda não possui administrador ativo.</p>
              <AdminUserForm action={createMunicipalityAdminAction} tenantId={tenant.id} />
            </>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-navy">Dados cadastrais</h2>
        <div className="mt-3">
          <MunicipalityForm
            action={updateMunicipalityAction}
            tenantId={tenant.id}
            submitLabel="Salvar alterações"
            defaults={{
              name: municipality?.name ?? tenant.name,
              state: municipality?.state,
              ibgeCode: municipality?.ibgeCode ?? undefined,
              cnpj: tenant.cnpj ?? undefined,
              email: tenant.email ?? undefined,
              phone: tenant.phone ?? undefined,
              addressLine: tenant.addressLine ?? undefined,
              addressCity: tenant.addressCity ?? undefined,
              zipCode: tenant.zipCode ?? undefined,
            }}
          />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-navy">Atividade recente</h2>
        <div className="panel mt-3 divide-y">
          {recentLogs.map((log) => (
            <div key={String(log.id)} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <div>
                <p className="font-medium text-navy">{AUDIT_ACTION_LABELS[log.action as AuditAction] ?? log.action}</p>
                <p className="text-xs text-slate-500">{log.actor ? (log.actor.fullName ?? log.actor.email) : "Sistema"} · {log.entityType}</p>
              </div>
              <p className="text-xs text-slate-500">{formatDateTime(log.createdAt)}</p>
            </div>
          ))}
          {!recentLogs.length && <p className="px-5 py-6 text-sm text-slate-500">Nenhuma atividade registrada ainda.</p>}
        </div>
      </section>
    </div>
  );
}
