import { describe, expect, it } from "vitest";
import { organizationSchema } from "./organization";
describe("organizationSchema", () => {
  it("normaliza a UF e aceita um município válido", () => {
    const result = organizationSchema.parse({ organizationName: "Prefeitura de Balneário Camboriú", organizationType: "CITY_HALL", municipalityName: "Balneário Camboriú", state: "sc", ibgeCode: "4202008" });
    expect(result.state).toBe("SC");
  });
  it("rejeita código IBGE incompleto", () => {
    expect(organizationSchema.safeParse({ organizationName: "Prefeitura Municipal", organizationType: "CITY_HALL", municipalityName: "Teste", state: "SC", ibgeCode: "123" }).success).toBe(false);
  });
});
