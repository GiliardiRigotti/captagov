import Link from "next/link";
import { AlertCircle, Landmark, LockKeyhole } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { login, requestPasswordReset } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  return <main className="grid min-h-screen lg:grid-cols-[.8fr_1.2fr]">
    <aside className="hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between"><Link href="/" className="flex items-center gap-2 text-xl font-bold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-teal"><Landmark size={20}/></span>CaptaGov</Link><div><p className="text-3xl font-semibold leading-tight">Decisões melhores começam com fontes confiáveis.</p><p className="mt-4 text-sm leading-6 text-slate-300">Ambiente seguro para equipes municipais e organizações parceiras.</p></div><p className="text-xs text-slate-400">Análise preliminar sujeita à validação técnica e jurídica.</p></aside>
    <section className="flex items-center justify-center px-6 py-12"><div className="w-full max-w-md"><Link href="/" className="mb-10 flex items-center gap-2 font-bold text-navy lg:hidden"><Landmark className="text-teal"/>CaptaGov</Link><LockKeyhole className="text-teal"/><h1 className="mt-5 text-3xl font-bold text-navy">Acesse sua organização</h1><p className="mt-2 text-sm text-slate-600">Use as credenciais fornecidas pelo administrador.</p>
      {!configured && <div role="status" className="mt-6 flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><AlertCircle className="shrink-0" size={19}/><span>Supabase ainda não configurado. Crie <code>.env.local</code> conforme o guia de instalação.</span></div>}
      {params.error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">Não foi possível entrar. Confira os dados e tente novamente.</p>}
      {params.message === "reset" && <p role="status" className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Se o e-mail estiver cadastrado, as instruções serão enviadas.</p>}
      <form action={login} className="mt-7 space-y-5"><label className="block label">E-mail<input className="field" name="email" type="email" autoComplete="email" required placeholder="nome@municipio.gov.br"/></label><label className="block label">Senha<input className="field" name="password" type="password" autoComplete="current-password" minLength={8} required/></label><button disabled={!configured} className="btn-primary w-full">Entrar</button></form>
      {!configured && <Link href="/dashboard" className="btn-secondary mt-3 w-full">Explorar ambiente de configuração</Link>}
      <details className="mt-5 text-sm"><summary className="cursor-pointer text-teal">Esqueci minha senha</summary><form action={requestPasswordReset} className="mt-3 flex gap-2"><label className="sr-only" htmlFor="reset-email">E-mail</label><input id="reset-email" className="field mt-0" name="email" type="email" required placeholder="Seu e-mail"/><button className="btn-secondary" disabled={!configured}>Enviar</button></form></details>
      <p className="mt-10 text-xs leading-5 text-slate-500">Ao acessar, você concorda com os termos de uso e a política de privacidade da sua organização.</p></div></section>
  </main>;
}
