import Link from "next/link";
import { Download, ExternalLink, FileSearch, Filter } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId, resolveCurrentTenant } from "@/lib/tenancy";
import { redirect } from "next/navigation";

const typeLabels: Record<string, string> = { PUBLIC_NOTICE: "Edital", PUBLIC_CALL: "Chamamento", MANUAL: "Manual", GUIDE: "Guia ou cartilha", ORDINANCE: "Portaria", RESOLUTION: "Resolução", AGREEMENT: "Termo", WORK_PLAN: "Plano de trabalho", ACTION_PLAN: "Plano de ação", REPORT: "Relatório", ELIGIBILITY_DOCUMENT: "Habilitação", OTHER: "Outro documento" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; source?: string; purpose?: string }> }) {
  const p = await searchParams;
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");
  const membership = await resolveCurrentTenant(userId);

  let docs: Prisma.OfficialDocumentGetPayload<{ include: { opportunity: { select: { id: true; title: true; classification: true } } } }>[] = [];
  let sources: string[] = [];
  let types: string[] = [];

  if (membership) {
    const where: Prisma.OfficialDocumentWhereInput = { tenantId: membership.tenantId, deletedAt: null };
    if (p.q) where.OR = [{ title: { contains: p.q, mode: "insensitive" } }, { sourceAgency: { contains: p.q, mode: "insensitive" } }];
    if (p.type) where.documentType = p.type;
    if (p.source) where.sourceName = p.source;
    if (p.purpose) where.purpose = { contains: p.purpose, mode: "insensitive" };

    docs = await prisma.officialDocument.findMany({
      where,
      include: { opportunity: { select: { id: true, title: true, classification: true } } },
      orderBy: { discoveredAt: "desc" },
      take: 200,
    });
    const facets = await prisma.officialDocument.findMany({ where: { tenantId: membership.tenantId, deletedAt: null }, select: { documentType: true, sourceName: true } });
    sources = [...new Set(facets.map((x) => x.sourceName))].sort();
    types = [...new Set(facets.map((x) => x.documentType))].sort();
  }

  return <div className="mx-auto max-w-7xl"><div className="flex items-end justify-between"><div><p className="text-sm font-medium text-teal">Catálogo automático</p><h1 className="mt-1 text-3xl font-bold text-navy">Documentos oficiais</h1><p className="mt-2 text-sm text-slate-600">Documentos encontrados nas fontes sincronizadas. Abra a origem ou baixe diretamente.</p></div><FileSearch className="text-teal" size={34}/></div><form className="panel mt-7 grid gap-4 p-5 md:grid-cols-[2fr_1fr_1fr_1fr_auto]"><label className="label">Título ou órgão<input className="field" name="q" defaultValue={p.q}/></label><label className="label">Tipo<select className="field" name="type" defaultValue={p.type??""}><option value="">Todos</option>{types.map(t=><option key={t} value={t}>{typeLabels[t]??t}</option>)}</select></label><label className="label">Fonte<select className="field" name="source" defaultValue={p.source??""}><option value="">Todas</option>{sources.map(s=><option key={s}>{s}</option>)}</select></label><label className="label">Uso pretendido<select className="field" name="purpose" defaultValue={p.purpose??""}><option value="">Qualquer</option><option value="elegibilidade">Elegibilidade</option><option value="prazo">Prazos</option><option value="proposta">Elaboração da proposta</option><option value="execução">Execução</option><option value="prestação">Prestação de contas</option></select></label><button className="btn-primary self-end"><Filter size={16}/>Filtrar</button></form><div className="panel mt-5 overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="border-b bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Documento</th><th className="px-5 py-3">Tipo</th><th className="px-5 py-3">Para que serve</th><th className="px-5 py-3">Oportunidade relacionada</th><th className="px-5 py-3">Fonte</th><th className="px-5 py-3">Ações</th></tr></thead><tbody className="divide-y">{docs.map(d=>{return <tr key={d.id}><td className="px-5 py-4"><p className="font-medium text-navy">{d.title}</p><p className="mt-1 text-xs text-slate-500">{d.fileName??d.mimeType??"Documento web"}</p></td><td className="px-5 py-4">{typeLabels[d.documentType]??d.documentType}</td><td className="max-w-xs px-5 py-4 text-slate-600">{d.purpose}</td><td className="px-5 py-4">{d.opportunity?<Link className="text-teal hover:underline" href={`/dashboard/oportunidades/${d.opportunity.id}`}>{d.opportunity.title}</Link>:<span className="text-slate-400">Registro de acompanhamento</span>}</td><td className="px-5 py-4">{d.sourceName}</td><td className="px-5 py-4"><div className="flex gap-2"><a className="btn-secondary" href={d.officialUrl} target="_blank" rel="noreferrer"><ExternalLink size={15}/>Original</a><a className="btn-primary" href={d.officialUrl} download><Download size={15}/>Baixar</a></div></td></tr>})}{!docs.length&&<tr><td colSpan={6} className="p-12 text-center text-slate-500">Nenhum documento catalogado ainda. A sincronização automática roda a cada 3 horas.</td></tr>}</tbody></table></div></div>;
}
