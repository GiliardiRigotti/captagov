import Link from "next/link";
import { Filter, Heart, Radar, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId, resolveCurrentTenant } from "@/lib/tenancy";
import { redirect } from "next/navigation";
import { toggleFavorite } from "./actions";

const labels: Record<string, string> = { OPEN_PROGRAM: "Programa aberto", DESTINED_RESOURCE: "Recurso destinado", CONDITIONAL_TRANSFER: "Transferência condicionada", INTELLIGENCE: "Inteligência", MONITORING: "Acompanhamento", TED: "TED", OTHER: "Precisa de validação" };
const recipientLabels: Record<string, string> = { MUNICIPAL_FUND: "Fundo municipal", MUNICIPALITY: "Município / prefeitura", STATE: "Estado", FEDERAL_DISTRICT: "Distrito Federal", PUBLIC_CONSORTIUM: "Consórcio público", NONPROFIT: "Organização da sociedade civil", SPECIFIC_BENEFICIARY: "Beneficiário específico" };

export default async function RadarPage({ searchParams }: { searchParams: Promise<{ q?: string; classification?: string; source?: string; modality?: string; recipient?: string; minScore?: string; page?: string }> }) {
  const params = await searchParams;
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");
  const membership = await resolveCurrentTenant(userId);
  const page = Math.max(1, Number(params.page) || 1), size = 20;

  let rows: (Prisma.OpportunityGetPayload<{ include: { matches: { include: { secretariat: true } }; opportunityFavorites: true } }> & { best?: { score: number; confidence: string; secretariat: { name: string } } })[] = [];
  let count = 0;
  let sourceNames: string[] = [];
  let modalities: string[] = [];

  if (membership) {
    const where: Prisma.OpportunityWhereInput = { tenantId: membership.tenantId, deletedAt: null };
    if (params.q) where.OR = [{ title: { contains: params.q, mode: "insensitive" } }, { description: { contains: params.q, mode: "insensitive" } }];
    if (params.classification) where.classification = params.classification;
    if (params.source) where.sourceName = params.source;
    if (params.modality) where.modality = params.modality;
    if (params.recipient) where.eligibleEntityTypes = { has: params.recipient };

    const [data, total] = await prisma.$transaction([
      prisma.opportunity.findMany({
        where,
        include: {
          matches: { orderBy: { score: "desc" }, take: 1, include: { secretariat: true } },
          opportunityFavorites: { where: { userId } },
        },
        orderBy: { closingDate: { sort: "asc", nulls: "last" } },
        skip: (page - 1) * size,
        take: size,
      }),
      prisma.opportunity.count({ where }),
    ]);
    count = total;
    rows = data
      .map((item) => ({ ...item, best: item.matches[0] }))
      .filter((item) => !params.minScore || (item.best?.score ?? 0) >= Number(params.minScore));

    const facets = await prisma.opportunity.findMany({ where: { tenantId: membership.tenantId, deletedAt: null }, select: { sourceName: true, modality: true } });
    sourceNames = Array.from(new Set(facets.map((item) => item.sourceName))).sort();
    modalities = Array.from(new Set(facets.map((item) => item.modality).filter((item): item is string => Boolean(item)))).sort();
  }

  return <div className="mx-auto max-w-7xl"><div className="flex items-end justify-between gap-4"><div><p className="text-sm font-medium text-teal">Registros classificados</p><h1 className="mt-1 text-3xl font-bold text-navy">Radar de oportunidades</h1><p className="mt-2 text-sm text-slate-600">Resultados preliminares com fonte oficial e aderência explicável.</p></div><Radar className="text-teal" size={34}/></div>
<form className="panel mt-7 grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-7"><label className="label xl:col-span-2">Busca<div className="relative"><Search className="absolute left-3 top-3.5 text-slate-400" size={16}/><input className="field pl-9" name="q" defaultValue={params.q}/></div></label><label className="label">Entidade destinatária<select className="field" name="recipient" defaultValue={params.recipient??""}><option value="">Todas</option>{Object.entries(recipientLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="label">Modalidade oficial<select className="field" name="modality" defaultValue={params.modality??""}><option value="">Todas</option>{modalities.map(value=><option key={value}>{value}</option>)}</select></label><label className="label">Natureza CaptaGov<select className="field" name="classification" defaultValue={params.classification??""}><option value="">Todas</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="label">Fonte<select className="field" name="source" defaultValue={params.source??""}><option value="">Todas</option>{sourceNames.map(name=><option key={name}>{name}</option>)}</select></label><label className="label">Aderência mínima<select className="field" name="minScore" defaultValue={params.minScore??""}><option value="">Qualquer</option><option value="70">70 — Alta</option><option value="45">45 — Moderada</option></select></label><button className="btn-primary self-end"><Filter size={16}/>Filtrar</button></form>
<div className="panel mt-5 overflow-x-auto"><table className="w-full min-w-[950px] text-left text-sm"><thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Oportunidade</th><th className="px-5 py-3">Classificação</th><th className="px-5 py-3">Fonte</th><th className="px-5 py-3">Prazo</th><th className="px-5 py-3">Melhor aderência</th><th className="px-5 py-3"></th></tr></thead><tbody className="divide-y">{rows.map(item=>{const favorite=item.opportunityFavorites.length>0;return <tr key={item.id}><td className="px-5 py-4"><Link href={`/dashboard/oportunidades/${item.id}`} className="font-medium text-navy hover:text-teal">{item.title}</Link><p className="mt-1 text-xs text-slate-500">{item.grantorName??"Órgão não informado"}</p></td><td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{labels[item.classification]??item.classification}</span></td><td className="px-5 py-4 text-slate-600">{item.sourceName}</td><td className="px-5 py-4">{item.closingDate?new Intl.DateTimeFormat("pt-BR").format(item.closingDate):"Não localizado"}</td><td className="px-5 py-4">{item.best?<><span className="font-semibold text-teal">{item.best.score}/100</span><p className="text-xs text-slate-500">{item.best.secretariat?.name??"Secretaria"} · {item.best.confidence}</p></>:"Não calculada"}</td><td className="px-5 py-4"><form action={toggleFavorite}><input type="hidden" name="opportunityId" value={item.id}/><button aria-label={favorite?"Remover dos favoritos":"Adicionar aos favoritos"} className="rounded-lg p-2 hover:bg-slate-100"><Heart size={18} className={favorite?"fill-red-500 text-red-500":"text-slate-400"}/></button></form></td></tr>})}{!rows.length&&<tr><td colSpan={6} className="p-12 text-center text-slate-500">Nenhum registro encontrado. A sincronização automática roda às 00h e 12h, ou ajuste os filtros.</td></tr>}</tbody></table></div>{count>size&&<nav className="mt-4 flex justify-end gap-2"><span className="text-sm text-slate-500">Página {page} de {Math.ceil(count/size)}</span>{page>1&&<Link className="btn-secondary" href={{pathname:"/dashboard/oportunidades",query:{...params,page:page-1}}}>Anterior</Link>}{page<Math.ceil(count/size)&&<Link className="btn-secondary" href={{pathname:"/dashboard/oportunidades",query:{...params,page:page+1}}}>Próxima</Link>}</nav>}</div>;
}
