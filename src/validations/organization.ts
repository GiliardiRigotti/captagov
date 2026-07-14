import { z } from "zod";

export const organizationSchema = z.object({
  organizationName: z.string().trim().min(3, "Informe o nome da organização").max(160),
  organizationType: z.enum(["CITY_HALL", "CONSULTANCY", "MUNICIPAL_ASSOCIATION", "PUBLIC_CONSORTIUM", "NONPROFIT"]),
  municipalityName: z.string().trim().min(2, "Informe o município").max(120),
  state: z.string().length(2, "Use a sigla da UF").transform((value) => value.toUpperCase()),
  ibgeCode: z.string().regex(/^\d{7}$/, "O código IBGE deve ter 7 dígitos").optional().or(z.literal("")),
});
export type OrganizationInput = z.infer<typeof organizationSchema>;

export const secretariatSchema = z.object({
  municipalityId: z.string().uuid(),
  name: z.string().trim().min(3, "Informe o nome da secretaria").max(160),
  acronym: z.string().trim().max(20).optional(),
  description: z.string().trim().max(1000).optional(),
  thematicAreas: z.string().max(2000).default(""),
  needs: z.string().max(3000).default(""),
  competencies: z.string().max(3000).default(""),
  keywords: z.string().max(2000).default(""),
  excludedKeywords: z.string().max(2000).default(""),
});
export type SecretariatInput = z.infer<typeof secretariatSchema>;
