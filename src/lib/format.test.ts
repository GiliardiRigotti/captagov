import { describe, expect, it } from "vitest";
import { formatCep, formatCnpj, formatCpf, formatPhone, maskCpf } from "./format";

describe("formatCpf / maskCpf", () => {
  it("formata CPF completo", () => {
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });
  it("mascara o CPF para listagens", () => {
    expect(maskCpf("52998224725")).toBe("***.982.247-**");
  });
  it("retorna travessão para vazio", () => {
    expect(maskCpf(null)).toBe("—");
  });
});

describe("formatCnpj", () => {
  it("formata CNPJ completo", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });
});

describe("formatPhone", () => {
  it("formata celular (11 dígitos)", () => {
    expect(formatPhone("47999991234")).toBe("(47) 99999-1234");
  });
  it("formata fixo (10 dígitos)", () => {
    expect(formatPhone("4733331234")).toBe("(47) 3333-1234");
  });
});

describe("formatCep", () => {
  it("formata CEP", () => {
    expect(formatCep("88330000")).toBe("88330-000");
  });
});
