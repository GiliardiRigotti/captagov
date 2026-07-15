import { describe, expect, it } from "vitest";
import { changePasswordSchema, municipalUserCreateSchema, municipalityCreateSchema } from "./admin";

const municipalityBase = {
  name: "Balneário Camboriú",
  state: "sc",
  ibgeCode: "4202008",
  cnpj: "11.222.333/0001-81",
  email: "PREFEITURA@bc.sc.gov.br",
  phone: "(47) 3333-1234",
  addressLine: "Rua Central, 100",
  addressCity: "Balneário Camboriú",
  zipCode: "88330-000",
};

describe("municipalityCreateSchema", () => {
  it("normaliza UF, CNPJ, CEP, telefone e e-mail", () => {
    const result = municipalityCreateSchema.parse(municipalityBase);
    expect(result.state).toBe("SC");
    expect(result.cnpj).toBe("11222333000181");
    expect(result.zipCode).toBe("88330000");
    expect(result.phone).toBe("4733331234");
    expect(result.email).toBe("prefeitura@bc.sc.gov.br");
    expect(result.createAdmin).toBe(false);
  });

  it("aceita campos opcionais vazios (FormData)", () => {
    const result = municipalityCreateSchema.parse({ name: "Itajaí", state: "SC", ibgeCode: "", cnpj: "", email: "", phone: "", addressLine: "", addressCity: "", zipCode: "" });
    expect(result.cnpj).toBeUndefined();
    expect(result.ibgeCode).toBeUndefined();
  });

  it("exige dados do administrador quando createAdmin está marcado", () => {
    const result = municipalityCreateSchema.safeParse({ ...municipalityBase, createAdmin: "on" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map((issue) => issue.path[0]);
      expect(fields).toEqual(expect.arrayContaining(["adminFullName", "adminCpf", "adminEmail", "adminPassword"]));
    }
  });

  it("aceita administrador completo", () => {
    const result = municipalityCreateSchema.parse({
      ...municipalityBase,
      createAdmin: "on",
      adminFullName: "Maria da Silva",
      adminCpf: "529.982.247-25",
      adminEmail: "maria@bc.sc.gov.br",
      adminPassword: "senha-segura-1",
    });
    expect(result.adminCpf).toBe("52998224725");
  });

  it("rejeita CNPJ inválido", () => {
    expect(municipalityCreateSchema.safeParse({ ...municipalityBase, cnpj: "11.222.333/0001-80" }).success).toBe(false);
  });
});

describe("municipalUserCreateSchema", () => {
  it("exige CPF válido e senha mínima", () => {
    expect(municipalUserCreateSchema.safeParse({ fullName: "João", cpf: "111.111.111-11", email: "joao@x.gov.br", password: "12345678" }).success).toBe(false);
    expect(municipalUserCreateSchema.safeParse({ fullName: "João Souza", cpf: "529.982.247-25", email: "joao@x.gov.br", password: "1234567" }).success).toBe(false);
    expect(municipalUserCreateSchema.safeParse({ fullName: "João Souza", cpf: "529.982.247-25", email: "joao@x.gov.br", password: "12345678" }).success).toBe(true);
  });

  it("aceita secretaria opcional vazia", () => {
    const result = municipalUserCreateSchema.parse({ fullName: "João Souza", cpf: "52998224725", email: "joao@x.gov.br", password: "12345678", secretariatId: "" });
    expect(result.secretariatId).toBeUndefined();
  });
});

describe("changePasswordSchema", () => {
  it("rejeita confirmação divergente", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "antiga123", newPassword: "novaSenha1", confirmPassword: "outra" }).success).toBe(false);
  });
  it("rejeita nova senha igual à atual", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "mesmaSenha1", newPassword: "mesmaSenha1", confirmPassword: "mesmaSenha1" }).success).toBe(false);
  });
  it("aceita troca válida", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "antiga123", newPassword: "novaSenha1", confirmPassword: "novaSenha1" }).success).toBe(true);
  });
});
