import { z } from "zod";

/** Remove tudo que não for dígito (CPF/CNPJ/CEP/telefone chegam formatados do form). */
export const onlyDigits = (value: string): string => value.replace(/\D/g, "");

/**
 * Torna um schema opcional aceitando também string vazia vinda de FormData
 * (input não preenchido) — normalizada para undefined antes da validação.
 */
export const optionalField = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === "string" && value.trim() === "") return undefined;
    return value;
  }, schema.optional());

export function isValidCpf(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export function isValidCnpj(cnpj: string): boolean {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const digit = (length: number) => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(cnpj[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}

export const cpfSchema = z
  .string({ required_error: "Informe o CPF" })
  .trim()
  .transform(onlyDigits)
  .refine((value) => value.length === 11, "O CPF deve ter 11 dígitos")
  .refine(isValidCpf, "CPF inválido");

export const cnpjSchema = z
  .string()
  .trim()
  .transform(onlyDigits)
  .refine((value) => value.length === 14, "O CNPJ deve ter 14 dígitos")
  .refine(isValidCnpj, "CNPJ inválido");

export const cepSchema = z
  .string()
  .trim()
  .transform(onlyDigits)
  .refine((value) => value.length === 8, "O CEP deve ter 8 dígitos");

export const phoneSchema = z
  .string()
  .trim()
  .transform(onlyDigits)
  .refine((value) => value.length === 10 || value.length === 11, "Informe o telefone com DDD (10 ou 11 dígitos)");

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export const ufSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.enum(UFS, { errorMap: () => ({ message: "UF inválida" }) }));
