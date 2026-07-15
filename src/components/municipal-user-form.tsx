"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { FieldErrors } from "@/components/field-errors";

type SecretariatOption = { id: string; name: string };

type UserDefaults = {
  fullName?: string;
  cpf?: string;
  phone?: string;
  email?: string;
  secretariatId?: string;
  position?: string;
};

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : label}</button>;
}

/** Form de usuário do município (criação com senha inicial; edição sem senha). */
export function MunicipalUserForm({
  action,
  secretariats,
  defaults,
  userId,
  submitLabel = "Salvar",
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  secretariats: SecretariatOption[];
  defaults?: UserDefaults;
  userId?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const isEdit = Boolean(userId);

  return (
    <form action={formAction} className="panel grid gap-4 p-5 md:grid-cols-2">
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm md:col-span-2 ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {state.message}
        </p>
      )}
      {userId && <input type="hidden" name="userId" value={userId} />}
      <label className="label">Nome completo *
        <input className="field" name="fullName" defaultValue={defaults?.fullName} required maxLength={160} />
        <FieldErrors errors={state.errors?.fullName} />
      </label>
      <label className="label">CPF *
        <input className="field" name="cpf" defaultValue={defaults?.cpf} required inputMode="numeric" placeholder="000.000.000-00" />
        <FieldErrors errors={state.errors?.cpf} />
      </label>
      <label className="label">E-mail *
        <input className="field" name="email" type="email" defaultValue={defaults?.email} required />
        <FieldErrors errors={state.errors?.email} />
      </label>
      <label className="label">Telefone
        <input className="field" name="phone" defaultValue={defaults?.phone} inputMode="tel" placeholder="(00) 00000-0000" />
        <FieldErrors errors={state.errors?.phone} />
      </label>
      <label className="label">Secretaria
        <select className="field" name="secretariatId" defaultValue={defaults?.secretariatId ?? ""}>
          <option value="">Sem secretaria</option>
          {secretariats.map((secretariat) => <option key={secretariat.id} value={secretariat.id}>{secretariat.name}</option>)}
        </select>
        <FieldErrors errors={state.errors?.secretariatId} />
      </label>
      <label className="label">Cargo
        <input className="field" name="position" defaultValue={defaults?.position} maxLength={120} placeholder="Ex.: Analista de projetos" />
        <FieldErrors errors={state.errors?.position} />
      </label>
      {!isEdit && (
        <label className="label">Senha inicial *
          <input className="field" name="password" type="password" required minLength={8} autoComplete="new-password" />
          <FieldErrors errors={state.errors?.password} />
          <span className="mt-1 block text-xs text-slate-500">O usuário deverá trocá-la no primeiro acesso.</span>
        </label>
      )}
      <div className="md:col-span-2"><Submit label={submitLabel} /></div>
    </form>
  );
}
