"use server";
import { revalidatePath } from "next/cache";
import { organizationSchema, secretariatSchema } from "@/validations/organization";
import { getCurrentUserId, AuthorizationError } from "@/lib/tenancy";
import { bootstrapOrganization, AlreadyMemberError } from "@/services/organizations/bootstrap";
import { createSecretariatProfile } from "@/services/organizations/secretariat";

export type { ActionState } from "@/lib/action-state";
import type { ActionState } from "@/lib/action-state";

export async function createOrganization(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = organizationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sessão expirada." };
  try {
    await bootstrapOrganization(userId, parsed.data);
  } catch (error) {
    if (error instanceof AlreadyMemberError) return { ok: false, message: "Você já pertence a uma organização." };
    return { ok: false, message: "Não foi possível salvar. Verifique seu acesso ou tente novamente." };
  }
  revalidatePath("/dashboard/configuracoes");
  return { ok: true, message: "Organização e município cadastrados com segurança." };
}

export async function createSecretariat(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = secretariatSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sessão expirada." };
  try {
    await createSecretariatProfile(userId, parsed.data);
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, message: "Não foi possível cadastrar a secretaria." };
    return { ok: false, message: "Não foi possível cadastrar a secretaria." };
  }
  revalidatePath("/dashboard/configuracoes");
  return { ok: true, message: "Secretaria cadastrada." };
}
