"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { createOrganization, type ActionState } from "@/app/dashboard/estrutura/actions";
const initialState: ActionState = { ok: false, message: "" };
function Submit() { const { pending } = useFormStatus(); return <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar organização"}</button> }
export function OrganizationForm() {
  const [state, action] = useActionState(createOrganization, initialState);
  return <form action={action} className="space-y-5" aria-describedby="form-status"><div className="grid gap-5 sm:grid-cols-2"><label className="label sm:col-span-2">Nome da organização<input className="field" name="organizationName" required minLength={3} placeholder="Prefeitura Municipal de…"/></label><label className="label">Tipo<select className="field" name="organizationType"><option value="CITY_HALL">Prefeitura</option><option value="CONSULTANCY">Consultoria</option><option value="MUNICIPAL_ASSOCIATION">Associação de municípios</option><option value="PUBLIC_CONSORTIUM">Consórcio público</option><option value="NONPROFIT">Entidade sem fins lucrativos</option></select></label><label className="label">Município<input className="field" name="municipalityName" required/></label><label className="label">UF<input className="field uppercase" name="state" maxLength={2} required placeholder="SC"/></label><label className="label">Código IBGE <span className="font-normal text-slate-400">(opcional)</span><input className="field" name="ibgeCode" inputMode="numeric" pattern="[0-9]{7}"/></label></div>{state.message && <p id="form-status" role="status" className={state.ok ? "text-sm text-emerald-700" : "text-sm text-red-700"}>{state.message}</p>}<Submit/></form>;
}
