"use client";
import { useActionState } from "react";
import { initialActionState, type ActionState } from "@/lib/action-state";

/**
 * Botão de reset de senha com confirmação e exibição ÚNICA da senha
 * temporária devolvida pela action (ela não é persistida em claro nem
 * aparece em logs — se fechar a tela, é preciso gerar outra).
 */
export function ResetPasswordButton({
  action,
  hidden,
  label = "Resetar senha",
  confirmMessage,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  hidden: Record<string, string>;
  label?: string;
  confirmMessage: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <div>
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(confirmMessage)) event.preventDefault();
        }}
      >
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <button className="btn-secondary" disabled={pending}>{pending ? "Gerando…" : label}</button>
      </form>
      {!state.ok && state.message && <p className="mt-2 text-xs text-red-600">{state.message}</p>}
      {state.ok && state.data?.temporaryPassword && (
        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p>
            Senha temporária: <code className="font-mono font-semibold">{state.data.temporaryPassword}</code>
          </p>
          <p className="mt-1 text-xs">Anote agora — ela não será exibida novamente. A troca será exigida no primeiro acesso.</p>
        </div>
      )}
    </div>
  );
}
