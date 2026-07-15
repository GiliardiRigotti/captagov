"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { changePassword } from "@/app/trocar-senha/actions";
import { initialActionState, type ActionState } from "@/lib/action-state";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn-primary w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar nova senha"}</button>;
}

function FieldErrors({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-xs text-red-600">{errors[0]}</p>;
}

export function ChangePasswordForm() {
  const [state, action] = useActionState<ActionState, FormData>(changePassword, initialActionState);
  return (
    <form action={action} className="mt-7 space-y-5">
      {!state.ok && state.message && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.message}</p>}
      <label className="block label">
        Senha atual
        <input className="field" name="currentPassword" type="password" autoComplete="current-password" required />
        <FieldErrors errors={state.errors?.currentPassword} />
      </label>
      <label className="block label">
        Nova senha
        <input className="field" name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
        <FieldErrors errors={state.errors?.newPassword} />
      </label>
      <label className="block label">
        Confirmar nova senha
        <input className="field" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required />
        <FieldErrors errors={state.errors?.confirmPassword} />
      </label>
      <Submit />
    </form>
  );
}
