"use client";
import { useFormState,useFormStatus } from "react-dom";
import { addCkan,type ConnectorActionState } from "@/app/dashboard/conectores/actions";
const initial:ConnectorActionState={ok:false,message:""};
function Submit(){const{pending}=useFormStatus();return <button className="btn-primary" disabled={pending}>{pending?"Salvando…":"Adicionar CKAN"}</button>}
export function AddCkanForm(){const[state,action]=useFormState(addCkan,initial);return <form action={action} className="grid gap-4 sm:grid-cols-[1fr_1.4fr_auto]"><label className="label">Nome do portal<input className="field" name="name" required placeholder="Dados Abertos de SC"/></label><label className="label">URL base oficial<input className="field" name="baseUrl" type="url" required placeholder="https://dados.sc.gov.br"/></label><div className="self-end"><Submit/></div>{state.message&&<p className={`text-sm sm:col-span-3 ${state.ok?"text-emerald-700":"text-red-700"}`} role="status">{state.message}</p>}</form>}
