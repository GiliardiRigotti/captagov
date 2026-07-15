import { afterEach, describe, expect, it } from "vitest";
import { getServerEnv } from "./env";
const original = { ...process.env };
afterEach(() => { process.env = { ...original }; });
const setRequired = () => { process.env.DATABASE_URL = "postgresql://x"; process.env.AUTH_SECRET = "a".repeat(32); };
describe("environment", () => {
  it("exige DATABASE_URL e AUTH_SECRET", () => { delete process.env.DATABASE_URL; delete process.env.AUTH_SECRET; expect(() => getServerEnv()).toThrow(/não configurado/); });
  it("não aceita AUTH_SECRET curto", () => { process.env.DATABASE_URL="postgresql://x"; process.env.AUTH_SECRET="short"; expect(() => getServerEnv()).toThrow(/não configurado/); });
  it("aceita configuração válida", () => { setRequired(); expect(getServerEnv().DATABASE_URL).toBe("postgresql://x"); });
  it("aceita opcionais ausentes ou vazios", () => { setRequired(); process.env.CRON_SECRET=""; delete process.env.SUPER_ADMIN_EMAIL; expect(getServerEnv().CRON_SECRET).toBeUndefined(); });
  it("valida CRON_SECRET curto quando presente", () => { setRequired(); process.env.CRON_SECRET="curto"; expect(() => getServerEnv()).toThrow(/não configurado/); });
  it("valida SUPER_ADMIN_EMAIL/PASSWORD quando presentes", () => {
    setRequired();
    process.env.SUPER_ADMIN_EMAIL = "não-é-email";
    expect(() => getServerEnv()).toThrow(/não configurado/);
    process.env.SUPER_ADMIN_EMAIL = "admin@captagov.com.br";
    process.env.SUPER_ADMIN_PASSWORD = "curta";
    expect(() => getServerEnv()).toThrow(/não configurado/);
    process.env.SUPER_ADMIN_PASSWORD = "senha-bem-grande-1";
    expect(getServerEnv().SUPER_ADMIN_EMAIL).toBe("admin@captagov.com.br");
  });
});
