import { describe, expect, it } from "vitest";
import { cepSchema, cnpjSchema, cpfSchema, isValidCnpj, isValidCpf, phoneSchema, ufSchema } from "./br";

describe("isValidCpf", () => {
  it("aceita CPF válido", () => {
    expect(isValidCpf("52998224725")).toBe(true);
  });
  it("rejeita dígitos verificadores errados", () => {
    expect(isValidCpf("52998224724")).toBe(false);
  });
  it("rejeita sequências repetidas", () => {
    expect(isValidCpf("11111111111")).toBe(false);
  });
});

describe("cpfSchema", () => {
  it("normaliza CPF formatado para dígitos", () => {
    expect(cpfSchema.parse("529.982.247-25")).toBe("52998224725");
  });
  it("rejeita CPF incompleto", () => {
    expect(cpfSchema.safeParse("1234567890").success).toBe(false);
  });
});

describe("isValidCnpj", () => {
  it("aceita CNPJ válido", () => {
    expect(isValidCnpj("11222333000181")).toBe(true);
  });
  it("rejeita dígitos verificadores errados", () => {
    expect(isValidCnpj("11222333000180")).toBe(false);
  });
  it("rejeita sequências repetidas", () => {
    expect(isValidCnpj("00000000000000")).toBe(false);
  });
});

describe("cnpjSchema", () => {
  it("normaliza CNPJ formatado para dígitos", () => {
    expect(cnpjSchema.parse("11.222.333/0001-81")).toBe("11222333000181");
  });
});

describe("cepSchema", () => {
  it("normaliza CEP formatado", () => {
    expect(cepSchema.parse("88330-000")).toBe("88330000");
  });
  it("rejeita CEP incompleto", () => {
    expect(cepSchema.safeParse("8833").success).toBe(false);
  });
});

describe("phoneSchema", () => {
  it("aceita celular com 11 dígitos", () => {
    expect(phoneSchema.parse("(47) 99999-1234")).toBe("47999991234");
  });
  it("aceita fixo com 10 dígitos", () => {
    expect(phoneSchema.parse("(47) 3333-1234")).toBe("4733331234");
  });
  it("rejeita telefone sem DDD", () => {
    expect(phoneSchema.safeParse("99991234").success).toBe(false);
  });
});

describe("ufSchema", () => {
  it("normaliza para maiúsculas", () => {
    expect(ufSchema.parse("sc")).toBe("SC");
  });
  it("rejeita UF inexistente", () => {
    expect(ufSchema.safeParse("XX").success).toBe(false);
  });
});
