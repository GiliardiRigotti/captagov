"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { FieldErrors } from "@/components/field-errors";
import { UFS } from "@/validations/br";

type MunicipalityDefaults = {
  name?: string;
  state?: string;
  ibgeCode?: string;
  cnpj?: string;
  email?: string;
  phone?: string;
  addressLine?: string;
  addressCity?: string;
  zipCode?: string;
};

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : label}</button>;
}

/**
 * Form de município usado no cadastro (Super Admin, com seção opcional do
 * administrador inicial) e na edição (defaults + tenantId, sem seção admin).
 */
export function MunicipalityForm({
  action,
  defaults,
  tenantId,
  withAdminSection = false,
  submitLabel = "Salvar",
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  defaults?: MunicipalityDefaults;
  tenantId?: string;
  withAdminSection?: boolean;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initialActionState);
  const [createAdmin, setCreateAdmin] = useState(false);

  return (
    <form action={formAction} className="space-y-6">
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {state.message}
        </p>
      )}
      {tenantId && <input type="hidden" name="tenantId" value={tenantId} />}

      <div className="panel grid gap-4 p-5 md:grid-cols-2">
        <h2 className="text-sm font-semibold text-navy md:col-span-2">Dados do município</h2>
        <label className="label">Nome do município *
          <input className="field" name="name" defaultValue={defaults?.name} required maxLength={120} />
          <FieldErrors errors={state.errors?.name} />
        </label>
        <label className="label">Estado (UF) *
          <select className="field" name="state" defaultValue={defaults?.state ?? ""} required>
            <option value="" disabled>Selecione</option>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </select>
          <FieldErrors errors={state.errors?.state} />
        </label>
        <label className="label">Código IBGE
          <input className="field" name="ibgeCode" defaultValue={defaults?.ibgeCode} inputMode="numeric" placeholder="7 dígitos" />
          <FieldErrors errors={state.errors?.ibgeCode} />
        </label>
        <label className="label">CNPJ
          <input className="field" name="cnpj" defaultValue={defaults?.cnpj} inputMode="numeric" placeholder="00.000.000/0000-00" />
          <FieldErrors errors={state.errors?.cnpj} />
        </label>
        <label className="label">E-mail institucional
          <input className="field" name="email" type="email" defaultValue={defaults?.email} />
          <FieldErrors errors={state.errors?.email} />
        </label>
        <label className="label">Telefone
          <input className="field" name="phone" defaultValue={defaults?.phone} inputMode="tel" placeholder="(00) 0000-0000" />
          <FieldErrors errors={state.errors?.phone} />
        </label>
        <label className="label md:col-span-2">Endereço
          <input className="field" name="addressLine" defaultValue={defaults?.addressLine} maxLength={200} />
          <FieldErrors errors={state.errors?.addressLine} />
        </label>
        <label className="label">Cidade
          <input className="field" name="addressCity" defaultValue={defaults?.addressCity} maxLength={120} />
          <FieldErrors errors={state.errors?.addressCity} />
        </label>
        <label className="label">CEP
          <input className="field" name="zipCode" defaultValue={defaults?.zipCode} inputMode="numeric" placeholder="00000-000" />
          <FieldErrors errors={state.errors?.zipCode} />
        </label>
      </div>

      {withAdminSection && (
        <div className="panel p-5">
          <label className="flex items-center gap-3 text-sm font-semibold text-navy">
            <input
              type="checkbox"
              name="createAdmin"
              className="h-4 w-4 accent-teal"
              checked={createAdmin}
              onChange={(event) => setCreateAdmin(event.target.checked)}
            />
            Criar o administrador do município agora
          </label>
          {createAdmin && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="label">Nome completo *
                <input className="field" name="adminFullName" required maxLength={160} />
                <FieldErrors errors={state.errors?.adminFullName} />
              </label>
              <label className="label">CPF *
                <input className="field" name="adminCpf" required inputMode="numeric" placeholder="000.000.000-00" />
                <FieldErrors errors={state.errors?.adminCpf} />
              </label>
              <label className="label">E-mail *
                <input className="field" name="adminEmail" type="email" required />
                <FieldErrors errors={state.errors?.adminEmail} />
              </label>
              <label className="label">Telefone
                <input className="field" name="adminPhone" inputMode="tel" />
                <FieldErrors errors={state.errors?.adminPhone} />
              </label>
              <label className="label">Cargo
                <input className="field" name="adminPosition" maxLength={120} placeholder="Ex.: Secretário de Administração" />
                <FieldErrors errors={state.errors?.adminPosition} />
              </label>
              <label className="label">Senha inicial *
                <input className="field" name="adminPassword" type="password" required minLength={8} autoComplete="new-password" />
                <FieldErrors errors={state.errors?.adminPassword} />
                <span className="mt-1 block text-xs text-slate-500">O administrador deverá trocá-la no primeiro acesso.</span>
              </label>
            </div>
          )}
        </div>
      )}

      <Submit label={submitLabel} />
    </form>
  );
}
