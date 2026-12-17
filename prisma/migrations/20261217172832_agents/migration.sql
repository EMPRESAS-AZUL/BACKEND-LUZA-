-- CreateEnum
CREATE TYPE "AgentStatus" AS ENUM ('ACTIVE', 'SETUP_PENDING', 'RULES_ONLY', 'DISCONTINUED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "AgentCompany" AS ENUM ('AZUL360', 'CREDITO360', 'BOTH');

-- CreateEnum
CREATE TYPE "AgentSyncStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "agents" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "area" VARCHAR(160) NOT NULL,
    "company" "AgentCompany",
    "header_line" VARCHAR(200),
    "where_acts" VARCHAR(500),
    "summary" VARCHAR(1000),
    "human_owner" VARCHAR(200),
    "status" "AgentStatus" NOT NULL DEFAULT 'UNKNOWN',
    "status_note" VARCHAR(300),
    "active_rules" INTEGER,
    "handoffs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source_path" VARCHAR(300),
    "source_updated_at" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "content_hash" CHAR(64) NOT NULL,
    "last_sync_id" UUID,
    "removed_from_source_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_revisions" (
    "id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "sync_id" UUID,
    "snapshot" JSONB NOT NULL,
    "changes" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_syncs" (
    "id" UUID NOT NULL,
    "status" "AgentSyncStatus" NOT NULL DEFAULT 'RUNNING',
    "source_commit" VARCHAR(64),
    "actor_id" UUID,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "removed" INTEGER NOT NULL DEFAULT 0,
    "error" VARCHAR(500),
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "agent_syncs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agents_slug_key" ON "agents"("slug");

-- CreateIndex
CREATE INDEX "agents_status_idx" ON "agents"("status");

-- CreateIndex
CREATE INDEX "agents_company_idx" ON "agents"("company");

-- CreateIndex
CREATE UNIQUE INDEX "agent_revisions_agent_id_version_key" ON "agent_revisions"("agent_id", "version");

-- CreateIndex
CREATE INDEX "agent_syncs_started_at_idx" ON "agent_syncs"("started_at");

-- AddForeignKey
ALTER TABLE "agents" ADD CONSTRAINT "agents_last_sync_id_fkey" FOREIGN KEY ("last_sync_id") REFERENCES "agent_syncs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_revisions" ADD CONSTRAINT "agent_revisions_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_revisions" ADD CONSTRAINT "agent_revisions_sync_id_fkey" FOREIGN KEY ("sync_id") REFERENCES "agent_syncs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_syncs" ADD CONSTRAINT "agent_syncs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
