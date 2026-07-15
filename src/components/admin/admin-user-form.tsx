"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { FieldErrors } from "@/components/field-errors";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn-primary" disabled={pending}>{pending ? "Criando…" : "Criar administrador"}</button>;
}

/** Criação do administrador municipal em um município já existente (Super Admin). */
export function AdminUserForm({
  action,
  tenantId,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  tenantId: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="mt-4 grid gap-4 md:grid-cols-2">
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm md:col-span-2 ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {state.message}
        </p>
      )}
      <input type="hidden" name="tenantId" value={tenantId} />
      <label className="label">Nome completo *
        <input className="field" name="fullName" required maxLength={160} />
        <FieldErrors errors={state.errors?.fullName} />
      </label>
      <label className="label">CPF *
        <input className="field" name="cpf" required inputMode="numeric" placeholder="000.000.000-00" />
        <FieldErrors errors={state.errors?.cpf} />
      </label>
      <label className="label">E-mail *
        <input className="field" name="email" type="email" required />
        <FieldErrors errors={state.errors?.email} />
      </label>
      <label className="label">Telefone
        <input className="field" name="phone" inputMode="tel" />
        <FieldErrors errors={state.errors?.phone} />
      </label>
      <label className="label">Cargo
        <input className="field" name="position" maxLength={120} />
        <FieldErrors errors={state.errors?.position} />
      </label>
      <label className="label">Senha inicial *
        <input className="field" name="password" type="password" required minLength={8} autoComplete="new-password" />
        <FieldErrors errors={state.errors?.password} />
        <span className="mt-1 block text-xs text-slate-500">O administrador deverá trocá-la no primeiro acesso.</span>
      </label>
      <div className="md:col-span-2"><Submit /></div>
    </form>
  );
}
