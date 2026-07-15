-- CreateEnum
CREATE TYPE "tenant_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "ip_address" TEXT;

-- AlterTable
ALTER TABLE "memberships" ADD COLUMN     "position" TEXT,
ADD COLUMN     "secretariat_id" UUID;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "address_city" TEXT,
ADD COLUMN     "address_line" TEXT,
ADD COLUMN     "cnpj" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "status" "tenant_status" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "zip_code" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "cpf" TEXT,
ADD COLUMN     "is_super_admin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "last_access_at" TIMESTAMPTZ(6),
ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "phone" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "tenants_cnpj_key" ON "tenants"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "users_cpf_key" ON "users"("cpf");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_secretariat_id_fkey" FOREIGN KEY ("secretariat_id") REFERENCES "secretariats"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ============================================================
-- SQL manual (não gerado pelo Prisma):
-- Invariante do novo modelo de acesso: no máximo 1 administrador
-- municipal (ORGANIZATION_ADMIN) ativo por tenant.
-- ============================================================

-- Rebaixa admins duplicados (mantém a membership mais antiga por tenant)
UPDATE "memberships" m SET "role" = 'MUNICIPAL_MANAGER'
WHERE m."role" = 'ORGANIZATION_ADMIN' AND m."active" = true
  AND EXISTS (
    SELECT 1 FROM "memberships" o
    WHERE o."tenant_id" = m."tenant_id" AND o."role" = 'ORGANIZATION_ADMIN'
      AND o."active" = true AND (o."created_at", o."id") < (m."created_at", m."id")
  );

-- No máximo 1 administrador municipal ativo por tenant
CREATE UNIQUE INDEX "memberships_single_org_admin_idx" ON "memberships" ("tenant_id")
  WHERE "role" = 'ORGANIZATION_ADMIN' AND "active" = true;
