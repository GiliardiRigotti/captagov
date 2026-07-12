import { afterEach, describe, expect, it } from "vitest";
import { getPublicEnv, isSupabaseConfigured } from "./env";
const original = { ...process.env };
afterEach(() => { process.env = { ...original }; });
describe("environment", () => {
  it("identifica ambiente ainda não configurado", () => { delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; expect(isSupabaseConfigured()).toBe(false); });
  it("não aceita URL inválida", () => { process.env.NEXT_PUBLIC_SUPABASE_URL="not-a-url"; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="key"; expect(() => getPublicEnv()).toThrow(/Supabase/); });
});
