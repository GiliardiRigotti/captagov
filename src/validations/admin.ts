import { z } from "zod";
import { cepSchema, cnpjSchema, cpfSchema, optionalField, phoneSchema, ufSchema } from "./br";

const passwordSchema = z
  .string({ required_error: "Informe a senha" })
  .min(8, "A senha deve ter no mínimo 8 caracteres")
  .max(72, "A senha deve ter no máximo 72 caracteres");

const fullNameSchema = z.string({ required_error: "Informe o nome" }).trim().min(3, "Informe o nome completo").max(160);

const emailSchema = z.string({ required_error: "Informe o e-mail" }).trim().toLowerCase().email("E-mail inválido");

const positionSchema = z.string().trim().max(120);

/** Campos cadastrais do município (Tenant + Municipality). */
const municipalityBaseFields = {
  name: z.string({ required_error: "Informe o nome do município" }).trim().min(2, "Informe o nome do município").max(120),
  state: ufSchema,
  ibgeCode: optionalField(z.string().trim().regex(/^\d{7}$/, "O código IBGE deve ter 7 dígitos")),
  cnpj: optionalField(cnpjSchema),
  email: optionalField(z.string().trim().toLowerCase().email("E-mail inválido")),
  phone: optionalField(phoneSchema),
  addressLine: optionalField(z.string().trim().max(200)),
  addressCity: optionalField(z.string().trim().max(120)),
  zipCode: optionalField(cepSchema),
};

/** Dados do administrador municipal (criado pelo Super Admin). */
export const adminUserSchema = z.object({
  fullName: fullNameSchema,
  cpf: cpfSchema,
  phone: optionalField(phoneSchema),
  email: emailSchema,
  position: optionalField(positionSchema),
  password: passwordSchema,
});
export type AdminUserInput = z.infer<typeof adminUserSchema>;

export const municipalityCreateSchema = z
  .object({
    ...municipalityBaseFields,
    createAdmin: z.preprocess((value) => value === "on" || value === "true" || value === true, z.boolean()).default(false),
    adminFullName: optionalField(fullNameSchema),
    adminCpf: optionalField(cpfSchema),
    adminPhone: optionalField(phoneSchema),
    adminEmail: optionalField(emailSchema),
    adminPosition: optionalField(positionSchema),
    adminPassword: optionalField(passwordSchema),
  })
  .superRefine((data, ctx) => {
    if (!data.createAdmin) return;
    if (!data.adminFullName) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adminFullName"], message: "Informe o nome do administrador" });
    if (!data.adminCpf) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adminCpf"], message: "Informe o CPF do administrador" });
    if (!data.adminEmail) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adminEmail"], message: "Informe o e-mail do administrador" });
    if (!data.adminPassword) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adminPassword"], message: "Informe a senha inicial" });
  });
export type MunicipalityCreateInput = z.infer<typeof municipalityCreateSchema>;

export const municipalityUpdateSchema = z.object(municipalityBaseFields);
export type MunicipalityUpdateInput = z.infer<typeof municipalityUpdateSchema>;

/** Usuário operacional do município (criado pelo administrador municipal). */
export const municipalUserCreateSchema = z.object({
  fullName: fullNameSchema,
  cpf: cpfSchema,
  phone: optionalField(phoneSchema),
  email: emailSchema,
  secretariatId: optionalField(z.string().uuid("Secretaria inválida")),
  position: optionalField(positionSchema),
  password: passwordSchema,
});
export type MunicipalUserCreateInput = z.infer<typeof municipalUserCreateSchema>;

export const municipalUserUpdateSchema = z.object({
  fullName: fullNameSchema,
  cpf: cpfSchema,
  phone: optionalField(phoneSchema),
  email: emailSchema,
  secretariatId: optionalField(z.string().uuid("Secretaria inválida")),
  position: optionalField(positionSchema),
});
export type MunicipalUserUpdateInput = z.infer<typeof municipalUserUpdateSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: "Informe a senha atual" }).min(1, "Informe a senha atual"),
    newPassword: passwordSchema,
    confirmPassword: z.string({ required_error: "Confirme a nova senha" }),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "As senhas não conferem" });
    }
    if (data.newPassword === data.currentPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["newPassword"], message: "A nova senha deve ser diferente da atual" });
    }
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
