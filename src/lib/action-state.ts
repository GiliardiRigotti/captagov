/**
 * Estado padrão devolvido pelas server actions consumidas via useActionState.
 * `data` carrega valores de exibição única (ex.: senha temporária gerada num
 * reset) — nunca é persistido nem logado.
 */
export type ActionState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string[]>;
  data?: Record<string, string>;
};

export const initialActionState: ActionState = { ok: false, message: "" };
