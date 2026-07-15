import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Filter, Plus, Search, Users } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/tenancy";
import { formatDateTime, formatPhone, maskCpf } from "@/lib/format";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { ResetPasswordButton } from "@/components/reset-password-button";
import { deleteUser, resetUserPasswordAction, toggleUserActive } from "./actions";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsuariosPage({ searchParams }: { searchParams: Promise<{ q?: string; secretaria?: string; cargo?: string; status?: string; page?: string; created?: string }> }) {
  const params = await searchParams;
  const context = await getSessionContext();
  if (!context) redirect("/login");
  // Página exclusiva do administrador municipal (a action revalida de novo).
  if (context.role !== "MUNICIPAL_ADMIN" || !context.tenantId) redirect("/dashboard");
  const tenantId = context.tenantId;

  const page = Math.max(1, Number(params.page) || 1);
  const size = 20;

  const where: Prisma.MembershipWhereInput = { tenantId, role: { not: "ORGANIZATION_ADMIN" } };
  if (params.q) {
    where.user = {
      OR: [
        { fullName: { contains: params.q, mode: "insensitive" } },
        { email: { contains: params.q, mode: "insensitive" } },
      ],
    };
  }
  if (params.secretaria) where.secretariatId = params.secretaria;
  if (params.cargo) where.position = { contains: params.cargo, mode: "insensitive" };
  if (params.status === "active") where.user = { ...(where.user as object), active: true };
  if (params.status === "inactive") where.user = { ...(where.user as object), active: false };

  const [memberships, count, secretariats] = await Promise.all([
    prisma.membership.findMany({
      where,
      include: { user: true, secretariat: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.membership.count({ where }),
    prisma.secretariat.findMany({ where: { tenantId, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal">Gestão do município</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Usuários</h1>
          <p className="mt-2 text-sm text-slate-600">Cadastre e gerencie os usuários operacionais do seu município.</p>
        </div>
        <Link href="/dashboard/usuarios/novo" className="btn-primary"><Plus size={16} />Novo usuário</Link>
      </div>

      {params.created && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Usuário criado. Ele deverá trocar a senha inicial no primeiro acesso.
        </p>
      )}

      <form className="panel mt-7 grid gap-4 p-5 md:grid-cols-5">
        <label className="label md:col-span-2">Busca
          <div className="relative">
            <Search className="absolute left-3 top-3.5 text-slate-400" size={16} />
            <input className="field pl-9" name="q" defaultValue={params.q} placeholder="Nome ou e-mail" />
          </div>
        </label>
        <label className="label">Secretaria
          <select className="field" name="secretaria" defaultValue={params.secretaria ?? ""}>
            <option value="">Todas</option>
            {secretariats.map((secretariat) => <option key={secretariat.id} value={secretariat.id}>{secretariat.name}</option>)}
          </select>
        </label>
        <label className="label">Cargo
          <input className="field" name="cargo" defaultValue={params.cargo} placeholder="Qualquer" />
        </label>
        <div className="flex items-end gap-3">
          <label className="label flex-1">Status
            <select className="field" name="status" defaultValue={params.status ?? ""}>
              <option value="">Todos</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </label>
          <button className="btn-primary"><Filter size={16} />Filtrar</button>
        </div>
      </form>

      <div className="panel mt-5 overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Nome</th>
              <th className="px-5 py-3">CPF</th>
              <th className="px-5 py-3">Secretaria</th>
              <th className="px-5 py-3">Cargo</th>
              <th className="px-5 py-3">Contato</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Último acesso</th>
              <th className="px-5 py-3">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {memberships.map((membership) => (
              <tr key={membership.id}>
                <td className="px-5 py-4">
                  <Link href={`/dashboard/usuarios/${membership.userId}`} className="font-medium text-navy hover:text-teal">
                    {membership.user.fullName ?? membership.user.email}
                  </Link>
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-600">{maskCpf(membership.user.cpf)}</td>
                <td className="px-5 py-4 text-slate-600">{membership.secretariat?.name ?? "—"}</td>
                <td className="px-5 py-4 text-slate-600">{membership.position ?? "—"}</td>
                <td className="px-5 py-4">
                  <p className="text-slate-600">{membership.user.email}</p>
                  <p className="text-xs text-slate-500">{formatPhone(membership.user.phone)}</p>
                </td>
                <td className="px-5 py-4"><StatusBadge active={membership.user.active} /></td>
                <td className="px-5 py-4 text-slate-600">{formatDateTime(membership.user.lastAccessAt)}</td>
                <td className="px-5 py-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <Link href={`/dashboard/usuarios/${membership.userId}`} className="btn-secondary">Editar</Link>
                      <form action={toggleUserActive}>
                        <input type="hidden" name="userId" value={membership.userId} />
                        <input type="hidden" name="active" value={membership.user.active ? "false" : "true"} />
                        <ConfirmSubmit
                          className="btn-secondary"
                          message={membership.user.active
                            ? `Inativar ${membership.user.fullName ?? membership.user.email}? O acesso será bloqueado.`
                            : `Reativar ${membership.user.fullName ?? membership.user.email}?`}
                        >
                          {membership.user.active ? "Inativar" : "Ativar"}
                        </ConfirmSubmit>
                      </form>
                      <form action={deleteUser}>
                        <input type="hidden" name="userId" value={membership.userId} />
                        <ConfirmSubmit
                          className="btn-secondary text-red-700"
                          message={`Excluir definitivamente ${membership.user.fullName ?? membership.user.email}? Esta ação não pode ser desfeita.`}
                        >
                          Excluir
                        </ConfirmSubmit>
                      </form>
                    </div>
                    <ResetPasswordButton
                      action={resetUserPasswordAction}
                      hidden={{ userId: membership.userId }}
                      confirmMessage={`Gerar nova senha temporária para ${membership.user.fullName ?? membership.user.email}?`}
                    />
                  </div>
                </td>
              </tr>
            ))}
            {!memberships.length && (
              <tr>
                <td colSpan={8} className="p-12 text-center text-slate-500">
                  <Users className="mx-auto mb-3 text-slate-300" size={32} />
                  Nenhum usuário cadastrado ainda. Comece em “Novo usuário”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(count / size)} pathname="/dashboard/usuarios" params={params} />
    </div>
  );
}
