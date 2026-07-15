import { Building2, Network, Settings2 } from "lucide-react";
import { OrganizationForm } from "@/components/organization-form";
import { SecretariatForm } from "@/components/secretariat-form";
import { StatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/prisma";
import { formatCnpj, formatPhone } from "@/lib/format";
import { APP_ROLE_LABELS } from "@/lib/roles";
import { getCurrentUserId, resolveCurrentTenant } from "@/lib/tenancy";
import { redirect } from "next/navigation";

const orgLabels: Record<string, string> = { CITY_HALL: "Prefeitura", CONSULTANCY: "Consultoria", MUNICIPAL_ASSOCIATION: "Associação de municípios", PUBLIC_CONSORTIUM: "Consórcio público", NONPROFIT: "Entidade sem fins lucrativos" };

export default async function Page() {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");
  const membership = await resolveCurrentTenant(userId);

  const tenant = membership ? await prisma.tenant.findUnique({ where: { id: membership.tenantId } }) : null;
  const municipalities = membership
    ? await prisma.municipality.findMany({ where: { tenantId: membership.tenantId, deletedAt: null }, orderBy: { name: "asc" } })
    : [];
  const secretariats = membership
    ? await prisma.secretariat.findMany({
        where: { tenantId: membership.tenantId, deletedAt: null },
        orderBy: { name: "asc" },
        include: { municipality: true, secretariatAreas: { include: { thematicArea: true } }, needs: true },
      })
    : [];

  return <div className="mx-auto max-w-6xl"><Settings2 className="text-teal"/><p className="mt-4 text-sm font-medium text-teal">Perfil usado na análise de aderência</p><h1 className="mt-1 text-3xl font-bold text-navy">Entidades e estrutura administrativa</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Configure a organização, os municípios administrados e o perfil multissetorial de cada secretaria. Essas informações orientam os filtros e recomendações do Radar.</p>{tenant&&<section className="panel mt-7 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Building2 className="text-teal"/><div><h2 className="font-semibold text-navy">{tenant.name}</h2><p className="text-sm text-slate-500">{orgLabels[tenant.organizationType]??tenant.organizationType} · {municipalities.length} entidade(s)/município(s) administrado(s) · Seu perfil: {membership?APP_ROLE_LABELS[membership.role]:"—"}</p></div></div><StatusBadge active={tenant.status==="ACTIVE"}/></div><dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-xs font-semibold uppercase text-slate-500">CNPJ</dt><dd className="mt-1 text-slate-600">{formatCnpj(tenant.cnpj)}</dd></div><div><dt className="text-xs font-semibold uppercase text-slate-500">Contato</dt><dd className="mt-1 text-slate-600">{tenant.email??"—"} · {formatPhone(tenant.phone)}</dd></div><div><dt className="text-xs font-semibold uppercase text-slate-500">Endereço</dt><dd className="mt-1 text-slate-600">{tenant.addressLine?`${tenant.addressLine}, ${tenant.addressCity??""}`:"—"}</dd></div></dl><div className="mt-4 flex flex-wrap gap-2">{municipalities.map(m=><span key={m.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm">{m.name} · {m.state}</span>)}</div></section>}<div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]"><div className="space-y-5">{secretariats.map(s=>{return <article className="panel p-6" key={s.id}><h2 className="font-semibold text-navy">{s.name} {s.acronym?`· ${s.acronym}`:""}</h2><p className="mt-1 text-xs text-slate-500">{s.municipality.name} · {s.municipality.state}</p><p className="mt-3 text-sm text-slate-600">{s.description??"Sem descrição institucional."}</p><div className="mt-4 flex flex-wrap gap-2">{s.secretariatAreas.map((link)=><span key={link.thematicAreaId} className="rounded-full bg-teal/10 px-2.5 py-1 text-xs text-teal">{link.thematicArea.name}</span>)}</div><dl className="mt-5 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase text-slate-500">Competências</dt><dd className="mt-1 text-sm text-slate-600">{s.competencies.length?s.competencies.join(" · "):"Não configuradas"}</dd></div><div><dt className="text-xs font-semibold uppercase text-slate-500">Palavras-chave</dt><dd className="mt-1 text-sm text-slate-600">{s.keywords.length?s.keywords.join(" · "):"Não configuradas"}</dd></div></dl></article>})}{!secretariats.length&&tenant&&<div className="panel p-8 text-center text-sm text-slate-500">Cadastre a primeira secretaria ou órgão e informe todos os setores em que atua.</div>}</div><aside className="space-y-5">{!tenant&&<section className="panel p-6"><h2 className="font-semibold text-navy">Organização principal</h2><div className="mt-5"><OrganizationForm/></div></section>}{municipalities.length>0&&<section className="panel p-6"><div className="mb-5 flex items-center gap-2"><Network className="text-teal"/><h2 className="font-semibold text-navy">Nova secretaria ou órgão</h2></div><SecretariatForm municipalities={municipalities}/></section>}</aside></div></div>;
}
