-- CreateEnum
CREATE TYPE "organization_type" AS ENUM ('CITY_HALL', 'CONSULTANCY', 'MUNICIPAL_ASSOCIATION', 'PUBLIC_CONSORTIUM', 'NONPROFIT');

-- CreateEnum
CREATE TYPE "app_role" AS ENUM ('PLATFORM_ADMIN', 'ORGANIZATION_ADMIN', 'MUNICIPAL_MANAGER', 'CAPTURE_MANAGER', 'SECRETARIAT_MANAGER', 'PROJECT_EDITOR', 'TECHNICAL_REVIEWER', 'LEGAL_REVIEWER', 'FINANCIAL_REVIEWER', 'VIEWER');

-- CreateEnum
CREATE TYPE "connector_status" AS ENUM ('NOT_TESTED', 'HEALTHY', 'DEGRADED', 'ERROR', 'DISABLED');

-- CreateEnum
CREATE TYPE "connector_run_status" AS ENUM ('RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "organization_type" "organization_type" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "app_role" NOT NULL DEFAULT 'VIEWER',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "municipalities" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "state" CHAR(2) NOT NULL,
    "ibge_code" CHAR(7),
    "population" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "municipalities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "secretariats" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "municipality_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "acronym" TEXT,
    "description" TEXT,
    "is_suggested" BOOLEAN NOT NULL DEFAULT false,
    "competencies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "excluded_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "secretariats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thematic_areas" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thematic_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "secretariat_areas" (
    "secretariat_id" UUID NOT NULL,
    "thematic_area_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,

    CONSTRAINT "secretariat_areas_pkey" PRIMARY KEY ("secretariat_id","thematic_area_id")
);

-- CreateTable
CREATE TABLE "needs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "secretariat_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" SMALLINT,
    "is_suggested" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "needs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "priority_projects" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "secretariat_id" UUID,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "priority_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funds" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "municipality_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "legal_basis" TEXT,
    "active" BOOLEAN,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "councils" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "municipality_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "legal_basis" TEXT,
    "active" BOOLEAN,
    "last_meeting_at" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "councils_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "tenant_id" UUID,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connectors" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "connector_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "status" "connector_status" NOT NULL DEFAULT 'NOT_TESTED',
    "configuration" JSONB NOT NULL DEFAULT '{}',
    "last_checked_at" TIMESTAMPTZ(6),
    "last_synced_at" TIMESTAMPTZ(6),
    "last_error_code" TEXT,
    "last_error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "connectors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connector_runs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "connector_id" UUID NOT NULL,
    "operation" TEXT NOT NULL,
    "status" "connector_run_status" NOT NULL DEFAULT 'RUNNING',
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),
    "duration_ms" INTEGER,
    "received_count" INTEGER NOT NULL DEFAULT 0,
    "inserted_count" INTEGER NOT NULL DEFAULT 0,
    "updated_count" INTEGER NOT NULL DEFAULT 0,
    "ignored_count" INTEGER NOT NULL DEFAULT 0,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB NOT NULL DEFAULT '{}',
    "created_by" UUID,

    CONSTRAINT "connector_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_records" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "connector_id" UUID NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "source_updated_at" TIMESTAMPTZ(6),
    "collected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "record_kind" TEXT NOT NULL,
    "title" TEXT,
    "raw_data" JSONB NOT NULL,
    "normalized_data" JSONB,
    "content_hash" TEXT NOT NULL,
    "validation_status" TEXT NOT NULL DEFAULT 'NOT_ANALYZED',
    "classification" TEXT,
    "classification_evidence" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "source_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connector_record_errors" (
    "id" BIGSERIAL NOT NULL,
    "tenant_id" UUID NOT NULL,
    "connector_run_id" UUID NOT NULL,
    "source_record_id" TEXT,
    "error_code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connector_record_errors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "download_files" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "connector_id" UUID NOT NULL,
    "official_url" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "format" TEXT,
    "size_bytes" BIGINT,
    "reference_period" TEXT,
    "checksum" TEXT,
    "last_imported_at" TIMESTAMPTZ(6),
    "discovered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "download_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunities" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "source_connector_id" UUID NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "source_updated_at" TIMESTAMPTZ(6),
    "collected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "object" TEXT,
    "classification" TEXT NOT NULL,
    "modality" TEXT,
    "grantor_name" TEXT,
    "grantor_code" TEXT,
    "beneficiary_name" TEXT,
    "beneficiary_document" TEXT,
    "jurisdiction" TEXT NOT NULL,
    "state" CHAR(2),
    "municipality_code" TEXT,
    "municipality_name" TEXT,
    "eligible_entity_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "thematic_areas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "total_value" DECIMAL(65,30),
    "minimum_value" DECIMAL(65,30),
    "maximum_value" DECIMAL(65,30),
    "counterpart_required" BOOLEAN,
    "counterpart_description" TEXT,
    "opening_date" DATE,
    "closing_date" DATE,
    "status" TEXT NOT NULL,
    "raw_data_reference" TEXT NOT NULL,
    "confidence_score" SMALLINT NOT NULL DEFAULT 50,
    "validation_status" TEXT NOT NULL DEFAULT 'AUTOMATICALLY_ANALYZED',
    "classification_evidence" JSONB NOT NULL DEFAULT '[]',
    "warning" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_sources" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "opportunity_id" UUID NOT NULL,
    "source_connector_id" UUID NOT NULL,
    "source_record_id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunity_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "opportunity_id" UUID NOT NULL,
    "secretariat_id" UUID NOT NULL,
    "score" SMALLINT NOT NULL,
    "confidence" TEXT NOT NULL,
    "met_criteria" JSONB NOT NULL DEFAULT '[]',
    "unmet_criteria" JSONB NOT NULL DEFAULT '[]',
    "unknown_criteria" JSONB NOT NULL DEFAULT '[]',
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "risks" JSONB NOT NULL DEFAULT '[]',
    "recommendation" TEXT NOT NULL,
    "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunity_favorites" (
    "tenant_id" UUID NOT NULL,
    "opportunity_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunity_favorites_pkey" PRIMARY KEY ("opportunity_id","user_id")
);

-- CreateTable
CREATE TABLE "official_documents" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "opportunity_id" UUID,
    "source_connector_id" UUID,
    "source_record_id" TEXT,
    "title" TEXT NOT NULL,
    "document_type" TEXT NOT NULL DEFAULT 'OTHER',
    "purpose" TEXT NOT NULL DEFAULT 'Consultar regras e evidências oficiais',
    "official_url" TEXT NOT NULL,
    "mime_type" TEXT,
    "file_name" TEXT,
    "source_name" TEXT NOT NULL,
    "source_agency" TEXT,
    "source_updated_at" TIMESTAMPTZ(6),
    "discovered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validation_status" TEXT NOT NULL DEFAULT 'OFFICIAL_SOURCE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "official_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "memberships_user_id_active_idx" ON "memberships"("user_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_tenant_id_user_id_key" ON "memberships"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "municipalities_tenant_id_ibge_code_key" ON "municipalities"("tenant_id", "ibge_code");

-- CreateIndex
CREATE UNIQUE INDEX "secretariats_municipality_id_name_key" ON "secretariats"("municipality_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "thematic_areas_tenant_id_slug_key" ON "thematic_areas"("tenant_id", "slug");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "connectors_tenant_id_enabled_idx" ON "connectors"("tenant_id", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "connectors_tenant_id_connector_key_key" ON "connectors"("tenant_id", "connector_key");

-- CreateIndex
CREATE INDEX "connector_runs_connector_id_started_at_idx" ON "connector_runs"("connector_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "source_records_tenant_id_record_kind_idx" ON "source_records"("tenant_id", "record_kind");

-- CreateIndex
CREATE INDEX "source_records_connector_id_collected_at_idx" ON "source_records"("connector_id", "collected_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "source_records_connector_id_source_record_id_key" ON "source_records"("connector_id", "source_record_id");

-- CreateIndex
CREATE INDEX "connector_record_errors_connector_run_id_idx" ON "connector_record_errors"("connector_run_id");

-- CreateIndex
CREATE INDEX "download_files_connector_id_discovered_at_idx" ON "download_files"("connector_id", "discovered_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "download_files_connector_id_official_url_key" ON "download_files"("connector_id", "official_url");

-- CreateIndex
CREATE INDEX "opportunities_tenant_id_classification_idx" ON "opportunities"("tenant_id", "classification");

-- CreateIndex
CREATE INDEX "opportunities_tenant_id_closing_date_idx" ON "opportunities"("tenant_id", "closing_date");

-- CreateIndex
CREATE UNIQUE INDEX "opportunities_source_connector_id_source_record_id_key" ON "opportunities"("source_connector_id", "source_record_id");

-- CreateIndex
CREATE UNIQUE INDEX "opportunity_sources_opportunity_id_source_connector_id_sour_key" ON "opportunity_sources"("opportunity_id", "source_connector_id", "source_record_id");

-- CreateIndex
CREATE INDEX "matches_secretariat_id_score_idx" ON "matches"("secretariat_id", "score" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "matches_opportunity_id_secretariat_id_key" ON "matches"("opportunity_id", "secretariat_id");

-- CreateIndex
CREATE INDEX "official_documents_opportunity_id_idx" ON "official_documents"("opportunity_id");

-- CreateIndex
CREATE INDEX "official_documents_tenant_id_document_type_source_name_idx" ON "official_documents"("tenant_id", "document_type", "source_name");

-- CreateIndex
CREATE UNIQUE INDEX "official_documents_tenant_id_official_url_key" ON "official_documents"("tenant_id", "official_url");

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "municipalities" ADD CONSTRAINT "municipalities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secretariats" ADD CONSTRAINT "secretariats_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secretariats" ADD CONSTRAINT "secretariats_municipality_id_fkey" FOREIGN KEY ("municipality_id") REFERENCES "municipalities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thematic_areas" ADD CONSTRAINT "thematic_areas_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secretariat_areas" ADD CONSTRAINT "secretariat_areas_secretariat_id_fkey" FOREIGN KEY ("secretariat_id") REFERENCES "secretariats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secretariat_areas" ADD CONSTRAINT "secretariat_areas_thematic_area_id_fkey" FOREIGN KEY ("thematic_area_id") REFERENCES "thematic_areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secretariat_areas" ADD CONSTRAINT "secretariat_areas_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "needs" ADD CONSTRAINT "needs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "needs" ADD CONSTRAINT "needs_secretariat_id_fkey" FOREIGN KEY ("secretariat_id") REFERENCES "secretariats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "priority_projects" ADD CONSTRAINT "priority_projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "priority_projects" ADD CONSTRAINT "priority_projects_secretariat_id_fkey" FOREIGN KEY ("secretariat_id") REFERENCES "secretariats"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_municipality_id_fkey" FOREIGN KEY ("municipality_id") REFERENCES "municipalities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "councils" ADD CONSTRAINT "councils_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "councils" ADD CONSTRAINT "councils_municipality_id_fkey" FOREIGN KEY ("municipality_id") REFERENCES "municipalities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connectors" ADD CONSTRAINT "connectors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connector_runs" ADD CONSTRAINT "connector_runs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connector_runs" ADD CONSTRAINT "connector_runs_connector_id_fkey" FOREIGN KEY ("connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connector_runs" ADD CONSTRAINT "connector_runs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_connector_id_fkey" FOREIGN KEY ("connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connector_record_errors" ADD CONSTRAINT "connector_record_errors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connector_record_errors" ADD CONSTRAINT "connector_record_errors_connector_run_id_fkey" FOREIGN KEY ("connector_run_id") REFERENCES "connector_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_files" ADD CONSTRAINT "download_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "download_files" ADD CONSTRAINT "download_files_connector_id_fkey" FOREIGN KEY ("connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_source_connector_id_fkey" FOREIGN KEY ("source_connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_sources" ADD CONSTRAINT "opportunity_sources_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_sources" ADD CONSTRAINT "opportunity_sources_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_sources" ADD CONSTRAINT "opportunity_sources_source_connector_id_fkey" FOREIGN KEY ("source_connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_secretariat_id_fkey" FOREIGN KEY ("secretariat_id") REFERENCES "secretariats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_favorites" ADD CONSTRAINT "opportunity_favorites_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_favorites" ADD CONSTRAINT "opportunity_favorites_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunity_favorites" ADD CONSTRAINT "opportunity_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_source_connector_id_fkey" FOREIGN KEY ("source_connector_id") REFERENCES "connectors"("id") ON DELETE CASCADE ON UPDATE CASCADE;
