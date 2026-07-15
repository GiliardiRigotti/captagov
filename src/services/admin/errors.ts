export class DuplicateFieldError extends Error {
  constructor(public readonly field: "email" | "cpf" | "cnpj" | "ibgeCode") {
    super(`Valor duplicado para ${field}.`);
    this.name = "DuplicateFieldError";
  }
}

/** Converte P2002 (unique violation) do Prisma em erro amigável de campo. */
export function translateUniqueViolation(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002") {
    const target = String((error as { meta?: { target?: unknown } }).meta?.target ?? "");
    if (target.includes("email")) throw new DuplicateFieldError("email");
    if (target.includes("cpf")) throw new DuplicateFieldError("cpf");
    if (target.includes("cnpj")) throw new DuplicateFieldError("cnpj");
    if (target.includes("ibge")) throw new DuplicateFieldError("ibgeCode");
  }
  throw error;
}
