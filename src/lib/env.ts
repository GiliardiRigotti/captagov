import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
});

export function getServerEnv() {
  const result = serverSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  });
  if (!result.success) throw new Error("Ambiente não configurado. Preencha .env.local conforme .env.example.");
  return result.data;
}
