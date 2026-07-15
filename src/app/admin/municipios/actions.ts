"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { AuthorizationError } from "@/lib/tenancy";
import { adminUserSchema, municipalityCreateSchema, municipalityUpdateSchema } from "@/validations/admin";
import {
  DuplicateFieldError,
  createMunicipalityAdmin,
  createMunicipalityWithAdmin,
  resetMunicipalityAdminPassword,
  setMunicipalityStatus,
  updateMunicipality,
} from "@/services/admin/municipalities";
import { syncTenantConnectors } from "@/services/connectors/sync";

const DUPLICATE_MESSAGES: Record<DuplicateFieldError["field"], string> = {
  email: "Já existe um usuário com este e-mail.",
  cpf: "Já existe um usuário com este CPF.",
  cnpj: "Já existe um município com este CNPJ.",
  ibgeCode: "Já existe um município com este código IBGE.",
};

function failure(error: unknown, adminFieldPrefix = false): ActionState {
  if (error instanceof DuplicateFieldError) {
    const field = adminFieldPrefix && (error.field === "email" || error.field === "cpf")
      ? `admin${error.field.charAt(0).toUpperCase()}${error.field.slice(1)}`
      : error.field;
    return { ok: false, message: DUPLICATE_MESSAGES[error.field], errors: { [field]: [DUPLICATE_MESSAGES[error.field]] } };
  }
  if (error instanceof AuthorizationError) return { ok: false, message: error.message };
  throw error;
}

function scheduleInitialSync(tenantId: string) {
  // Fire-and-forget pós-resposta: o Radar do município novo nasce populado
  // sem segurar o formulário nem esperar a próxima janela da cron.
  after(async () => {
    try {
      const results = await syncTenantConnectors(tenantId);
      console.log(`[sync] sync inicial do tenant ${tenantId}:`, results.map((item) => `${item.connectorName}=${item.status}`).join(", "));
    } catch (error) {
      console.error(`[sync] falha no sync inicial do tenant ${tenantId}:`, error);
    }
  });
}

export async function createMunicipality(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = municipalityCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  let tenantId: string;
  try {
    const result = await createMunicipalityWithAdmin(parsed.data);
    tenantId = result.tenantId;
  } catch (error) {
    return failure(error, true);
  }
  scheduleInitialSync(tenantId);
  revalidatePath("/admin/municipios");
  redirect(`/admin/municipios/${tenantId}?created=1`);
}

export async function updateMunicipalityAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const tenantId = z.string().uuid().safeParse(formData.get("tenantId"));
  if (!tenantId.success) return { ok: false, message: "Município inválido." };
  const parsed = municipalityUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  try {
    await updateMunicipality(tenantId.data, parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/municipios");
  revalidatePath(`/admin/municipios/${tenantId.data}`);
  return { ok: true, message: "Dados do município atualizados." };
}

export async function toggleMunicipalityStatus(formData: FormData): Promise<void> {
  const tenantId = z.string().uuid().parse(formData.get("tenantId"));
  const status = z.enum(["ACTIVE", "INACTIVE"]).parse(formData.get("status"));
  await setMunicipalityStatus(tenantId, status);
  revalidatePath("/admin/municipios");
  revalidatePath(`/admin/municipios/${tenantId}`);
}

export async function createMunicipalityAdminAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const tenantId = z.string().uuid().safeParse(formData.get("tenantId"));
  if (!tenantId.success) return { ok: false, message: "Município inválido." };
  const parsed = adminUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };

  try {
    await createMunicipalityAdmin(tenantId.data, parsed.data);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/municipios");
  revalidatePath(`/admin/municipios/${tenantId.data}`);
  return { ok: true, message: "Administrador criado. Ele deverá trocar a senha no primeiro acesso." };
}

export async function resetAdminPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const tenantId = z.string().uuid().safeParse(formData.get("tenantId"));
  if (!tenantId.success) return { ok: false, message: "Município inválido." };

  try {
    const { temporaryPassword } = await resetMunicipalityAdminPassword(tenantId.data);
    return { ok: true, message: "Senha temporária gerada.", data: { temporaryPassword } };
  } catch (error) {
    return failure(error);
  }
}
