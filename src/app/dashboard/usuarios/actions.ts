"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { AuthorizationError } from "@/lib/tenancy";
import { municipalUserCreateSchema, municipalUserUpdateSchema } from "@/validations/admin";
import { DuplicateFieldError } from "@/services/admin/errors";
import {
  createMunicipalUser,
  deleteMunicipalUser,
  resetMunicipalUserPassword,
  setMunicipalUserActive,
  updateMunicipalUser,
} from "@/services/admin/users";

const DUPLICATE_MESSAGES: Record<DuplicateFieldError["field"], string> = {
  email: "Já existe um usuário com este e-mail.",
  cpf: "Já existe um usuário com este CPF.",
  cnpj: "Valor duplicado.",
  ibgeCode: "Valor duplicado.",
};

function failure(error: unknown): ActionState {
  if (error instanceof DuplicateFieldError) {
    return { ok: false, message: DUPLICATE_MESSAGES[error.field], errors: { [error.field]: [DUPLICATE_MESSAGES[error.field]] } };
  }
  if (error instanceof AuthorizationError) return { ok: false, message: error.message };
  throw error;
}

export async function createUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = municipalUserCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  try {
    await createMunicipalUser(parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/usuarios");
  redirect("/dashboard/usuarios?created=1");
}

export async function updateUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const userId = z.string().uuid().safeParse(formData.get("userId"));
  if (!userId.success) return { ok: false, message: "Usuário inválido." };
  const parsed = municipalUserUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  try {
    await updateMunicipalUser(userId.data, parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/dashboard/usuarios");
  revalidatePath(`/dashboard/usuarios/${userId.data}`);
  return { ok: true, message: "Dados do usuário atualizados." };
}

export async function toggleUserActive(formData: FormData): Promise<void> {
  const userId = z.string().uuid().parse(formData.get("userId"));
  const active = formData.get("active") === "true";
  await setMunicipalUserActive(userId, active);
  revalidatePath("/dashboard/usuarios");
}

export async function deleteUser(formData: FormData): Promise<void> {
  const userId = z.string().uuid().parse(formData.get("userId"));
  await deleteMunicipalUser(userId);
  revalidatePath("/dashboard/usuarios");
}

export async function resetUserPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const userId = z.string().uuid().safeParse(formData.get("userId"));
  if (!userId.success) return { ok: false, message: "Usuário inválido." };

  try {
    const { temporaryPassword } = await resetMunicipalUserPassword(userId.data);
    return { ok: true, message: "Senha temporária gerada.", data: { temporaryPassword } };
  } catch (error) {
    return failure(error);
  }
}
