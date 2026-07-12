"use server";
import { revalidatePath } from "next/cache";
import { organizationSchema, secretariatSchema } from "@/validations/organization";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { ok: boolean; message: string; errors?: Record<string, string[]> };
export async function createOrganization(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = organizationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { error } = await supabase.rpc("bootstrap_organization", {
    organization_name: parsed.data.organizationName,
    organization_type: parsed.data.organizationType,
    municipality_name: parsed.data.municipalityName,
    municipality_state: parsed.data.state,
    municipality_ibge_code: parsed.data.ibgeCode || null,
  });
  if (error) return { ok: false, message: "Não foi possível salvar. Verifique seu acesso ou tente novamente." };
  revalidatePath("/dashboard/configuracoes");
  return { ok: true, message: "Organização e município cadastrados com segurança." };
}

export async function createSecretariat(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = secretariatSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos indicados.", errors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const list = (value: string) => value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
  const { data: secretariatId, error } = await supabase.rpc("create_secretariat_profile", {
    target_municipality_id: parsed.data.municipalityId,
    secretariat_name: parsed.data.name,
    secretariat_acronym: parsed.data.acronym || null,
    secretariat_description: parsed.data.description || null,
    area_names: list(parsed.data.thematicAreas),
    need_names: list(parsed.data.needs),
  });
  if (error) return { ok: false, message: "Não foi possível cadastrar a secretaria." };
  if(secretariatId){const{error:profileError}=await supabase.from("secretariats").update({competencies:list(parsed.data.competencies),keywords:list(parsed.data.keywords),excluded_keywords:list(parsed.data.excludedKeywords)}).eq("id",secretariatId);if(profileError)return{ok:false,message:"Secretaria criada, mas aplique a migration de perfis para salvar competências e palavras-chave."};}
  revalidatePath("/dashboard/configuracoes");
  return { ok: true, message: "Secretaria cadastrada." };
}
