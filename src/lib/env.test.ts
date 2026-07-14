import { afterEach, describe, expect, it } from "vitest";
import { getServerEnv } from "./env";
const original = { ...process.env };
afterEach(() => { process.env = { ...original }; });
describe("environment", () => {
  it("exige DATABASE_URL e AUTH_SECRET", () => { delete process.env.DATABASE_URL; delete process.env.AUTH_SECRET; expect(() => getServerEnv()).toThrow(/não configurado/); });
  it("não aceita AUTH_SECRET curto", () => { process.env.DATABASE_URL="postgresql://x"; process.env.AUTH_SECRET="short"; expect(() => getServerEnv()).toThrow(/não configurado/); });
  it("aceita configuração válida", () => { process.env.DATABASE_URL="postgresql://x"; process.env.AUTH_SECRET="a".repeat(32); expect(getServerEnv().DATABASE_URL).toBe("postgresql://x"); });
});
