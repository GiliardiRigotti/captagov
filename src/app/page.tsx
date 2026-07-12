import Link from "next/link";
import { ArrowRight, CheckCircle2, Landmark, ShieldCheck } from "lucide-react";

export default function Home() {
  return <main className="min-h-screen bg-white">
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5" aria-label="Principal">
      <Link href="/" className="flex items-center gap-2 text-xl font-bold text-navy"><span className="grid h-9 w-9 place-items-center rounded-lg bg-teal text-white"><Landmark size={20}/></span>CaptaGov</Link>
      <Link href="/login" className="btn-secondary">Entrar</Link>
    </nav>
    <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[1.15fr_.85fr] lg:py-28">
      <div><p className="mb-4 text-sm font-semibold uppercase tracking-[.18em] text-teal">Inteligência para o setor público</p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight text-navy sm:text-6xl">Oportunidades públicas, analisadas com responsabilidade.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">Organize a estrutura municipal, encontre fontes oficiais e transforme evidências em projetos de captação acompanháveis.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/login" className="btn-primary">Acessar a plataforma <ArrowRight size={17}/></Link><Link href="#principios" className="btn-secondary">Conhecer princípios</Link></div>
      </div>
      <div className="panel overflow-hidden p-3"><div className="rounded-lg bg-navy p-6 text-white"><p className="text-sm text-teal-100">Visão de trabalho</p><p className="mt-2 text-2xl font-semibold">Da fonte oficial à decisão</p></div>
        <ul className="space-y-5 p-6 text-sm text-slate-600">{["Classificação que distingue edital, recurso destinado e acompanhamento", "Aderência explicável — nunca uma promessa de elegibilidade", "Separação segura dos dados de cada organização"].map((item) => <li key={item} className="flex gap-3"><CheckCircle2 className="mt-0.5 shrink-0 text-teal" size={19}/><span>{item}</span></li>)}</ul>
      </div>
    </section>
    <section id="principios" className="border-t bg-mist"><div className="mx-auto grid max-w-7xl gap-6 px-6 py-14 md:grid-cols-3">{[[ShieldCheck,"Fonte verificável","Toda conclusão mantém o vínculo com sua origem oficial."],[Landmark,"Linguagem pública","Informação clara para equipes técnicas e gestores."],[CheckCircle2,"Revisão humana","Análises preliminares deixam incertezas e riscos visíveis."]].map(([Icon,title,text]) => { const I = Icon as typeof ShieldCheck; return <article key={String(title)}><I className="text-teal"/><h2 className="mt-4 font-semibold text-navy">{String(title)}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{String(text)}</p></article>})}</div></section>
  </main>;
}
