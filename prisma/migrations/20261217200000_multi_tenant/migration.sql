-- CreateEnum
CREATE TYPE "OrganizationKind" AS ENUM ('PLATFORM', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "KnowledgeKind" AS ENUM ('COMPANY', 'PRODUCTS', 'AUDIENCE', 'SERVICE', 'TONE', 'GOALS', 'FAQ', 'POLICIES', 'RESTRICTIONS', 'CONTACT', 'OTHER');

-- CreateEnum
CREATE TYPE "KnowledgeSource" AS ENUM ('ONBOARDING', 'MANUAL');

-- CreateEnum
CREATE TYPE "OrganizationAgentStatus" AS ENUM ('SETUP', 'ACTIVE', 'PAUSED');

-- CreateEnum
CREATE TYPE "AgentEditKind" AS ENUM ('CONTRACT', 'BASIC', 'ADVANCED', 'ADMIN');

-- CreateEnum
CREATE TYPE "AiMessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "CreditTransactionType" AS ENUM ('GRANT', 'PURCHASE', 'CONSUMPTION', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "CreditOrderStatus" AS ENUM ('PENDING_PAYMENT', 'PAID', 'CANCELED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "TicketCategory" AS ENUM ('AGENT', 'WHATSAPP', 'CRM', 'CREDITS', 'ACCESS', 'OTHER');

-- CreateEnum
CREATE TYPE "WhatsAppStatus" AS ENUM ('NOT_CONNECTED', 'SETUP_REQUESTED', 'CONNECTED', 'DISCONNECTED');

-- DropIndex
DROP INDEX "clients_document_key";

-- DropIndex
DROP INDEX "lead_sources_name_key";

-- DropIndex
DROP INDEX "pipelines_name_key";

-- DropIndex
DROP INDEX "segments_name_key";

-- AlterTable
ALTER TABLE "activities" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "client_addresses" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "client_contacts" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "deal_stage_changes" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "deals" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "lead_sources" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "notes" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "pipeline_stages" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "pipelines" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "segments" ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "organization_id" UUID NOT NULL DEFAULT '01940000-0000-7000-8000-000000000001';

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "kind" "OrganizationKind" NOT NULL DEFAULT 'CUSTOMER',
    "status" "OrganizationStatus" NOT NULL DEFAULT 'ACTIVE',
    "name" VARCHAR(200) NOT NULL,
    "trade_name" VARCHAR(200),
    "document" VARCHAR(14),
    "email" VARCHAR(254),
    "phone" VARCHAR(32),
    "onboarding_completed_at" TIMESTAMPTZ(3),
    "onboarding_completed_by_id" UUID,
    "credit_balance" INTEGER NOT NULL DEFAULT 0,
    "free_edits_per_month" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_profiles" (
    "organization_id" UUID NOT NULL,
    "quiz_version" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "current_step" INTEGER NOT NULL DEFAULT 0,
    "submitted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_profiles_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "knowledge_entries" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "kind" "KnowledgeKind" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "source" "KnowledgeSource" NOT NULL DEFAULT 'MANUAL',
    "source_key" VARCHAR(80),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "knowledge_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_agents" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "base_agent_id" UUID NOT NULL,
    "display_name" VARCHAR(80) NOT NULL,
    "purpose" VARCHAR(300),
    "status" "OrganizationAgentStatus" NOT NULL DEFAULT 'SETUP',
    "config" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "whatsapp_enabled" BOOLEAN NOT NULL DEFAULT false,
    "contracted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contracted_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_agent_revisions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "kind" "AgentEditKind" NOT NULL,
    "config" JSONB NOT NULL,
    "changes" JSONB,
    "summary" VARCHAR(300) NOT NULL,
    "credits_spent" INTEGER NOT NULL DEFAULT 0,
    "actor_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_agent_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" "AiMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "meta" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_transactions" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "type" "CreditTransactionType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "reference_type" VARCHAR(60),
    "reference_id" VARCHAR(64),
    "actor_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_packages" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "credits" INTEGER NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credit_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_orders" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "organization_id" UUID NOT NULL,
    "package_id" UUID,
    "package_name" VARCHAR(80) NOT NULL,
    "credits" INTEGER NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "status" "CreditOrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "requested_by_id" UUID NOT NULL,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "decision_note" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credit_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "organization_id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "assignee_id" UUID,
    "agent_id" UUID,
    "subject" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "category" "TicketCategory" NOT NULL DEFAULT 'OTHER',
    "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "first_response_due_at" TIMESTAMPTZ(3) NOT NULL,
    "resolution_due_at" TIMESTAMPTZ(3) NOT NULL,
    "first_responded_at" TIMESTAMPTZ(3),
    "resolved_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_messages" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whatsapp_channels" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "phone_number" VARCHAR(20),
    "display_name" VARCHAR(80),
    "status" "WhatsAppStatus" NOT NULL DEFAULT 'NOT_CONNECTED',
    "provider" VARCHAR(40),
    "requested_at" TIMESTAMPTZ(3),
    "requested_by_id" UUID,
    "connected_at" TIMESTAMPTZ(3),
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "whatsapp_channels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_document_key" ON "organizations"("document");

-- CreateIndex
CREATE INDEX "organizations_kind_status_idx" ON "organizations"("kind", "status");

-- CreateIndex
CREATE INDEX "knowledge_entries_organization_id_active_idx" ON "knowledge_entries"("organization_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_entries_organization_id_source_key_key" ON "knowledge_entries"("organization_id", "source_key");

-- CreateIndex
CREATE INDEX "organization_agents_organization_id_status_idx" ON "organization_agents"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "organization_agents_organization_id_base_agent_id_key" ON "organization_agents"("organization_id", "base_agent_id");

-- CreateIndex
CREATE INDEX "organization_agent_revisions_organization_id_kind_created_a_idx" ON "organization_agent_revisions"("organization_id", "kind", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "organization_agent_revisions_agent_id_version_key" ON "organization_agent_revisions"("agent_id", "version");

-- CreateIndex
CREATE INDEX "ai_conversations_organization_id_idx" ON "ai_conversations"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_conversations_agent_id_user_id_key" ON "ai_conversations"("agent_id", "user_id");

-- CreateIndex
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "credit_transactions_organization_id_created_at_idx" ON "credit_transactions"("organization_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "credit_orders_number_key" ON "credit_orders"("number");

-- CreateIndex
CREATE INDEX "credit_orders_organization_id_status_idx" ON "credit_orders"("organization_id", "status");

-- CreateIndex
CREATE INDEX "credit_orders_status_created_at_idx" ON "credit_orders"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_number_key" ON "support_tickets"("number");

-- CreateIndex
CREATE INDEX "support_tickets_organization_id_status_idx" ON "support_tickets"("organization_id", "status");

-- CreateIndex
CREATE INDEX "support_tickets_status_resolution_due_at_idx" ON "support_tickets"("status", "resolution_due_at");

-- CreateIndex
CREATE INDEX "support_tickets_assignee_id_idx" ON "support_tickets"("assignee_id");

-- CreateIndex
CREATE INDEX "support_messages_ticket_id_created_at_idx" ON "support_messages"("ticket_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_channels_organization_id_key" ON "whatsapp_channels"("organization_id");

-- CreateIndex
CREATE INDEX "activities_organization_id_idx" ON "activities"("organization_id");

-- CreateIndex
CREATE INDEX "client_addresses_organization_id_idx" ON "client_addresses"("organization_id");

-- CreateIndex
CREATE INDEX "client_contacts_organization_id_idx" ON "client_contacts"("organization_id");

-- CreateIndex
CREATE INDEX "clients_organization_id_idx" ON "clients"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_organization_id_document_key" ON "clients"("organization_id", "document");

-- CreateIndex
CREATE INDEX "deal_stage_changes_organization_id_idx" ON "deal_stage_changes"("organization_id");

-- CreateIndex
CREATE INDEX "deals_organization_id_idx" ON "deals"("organization_id");

-- CreateIndex
CREATE INDEX "lead_sources_organization_id_idx" ON "lead_sources"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "lead_sources_organization_id_name_key" ON "lead_sources"("organization_id", "name");

-- CreateIndex
CREATE INDEX "leads_organization_id_idx" ON "leads"("organization_id");

-- CreateIndex
CREATE INDEX "notes_organization_id_idx" ON "notes"("organization_id");

-- CreateIndex
CREATE INDEX "pipeline_stages_organization_id_idx" ON "pipeline_stages"("organization_id");

-- CreateIndex
CREATE INDEX "pipelines_organization_id_idx" ON "pipelines"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipelines_organization_id_name_key" ON "pipelines"("organization_id", "name");

-- CreateIndex
CREATE INDEX "segments_organization_id_idx" ON "segments"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "segments_organization_id_name_key" ON "segments"("organization_id", "name");

-- CreateIndex
CREATE INDEX "users_organization_id_idx" ON "users"("organization_id");

-- Empresa da plataforma (equipe interna Azul). Todos os dados existentes passam a pertencer a ela.
INSERT INTO "organizations" ("id", "slug", "kind", "status", "name", "onboarding_completed_at", "updated_at")
VALUES ('01940000-0000-7000-8000-000000000001', 'azul', 'PLATFORM', 'ACTIVE', 'Azul Soluções Empresariais', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Remove o valor padrão usado só para migrar os dados existentes.
ALTER TABLE "activities" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "client_addresses" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "client_contacts" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "clients" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "deal_stage_changes" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "deals" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "lead_sources" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "notes" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "pipeline_stages" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "pipelines" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "segments" ALTER COLUMN "organization_id" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "organization_id" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_sources" ADD CONSTRAINT "lead_sources_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segments" ADD CONSTRAINT "segments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_addresses" ADD CONSTRAINT "client_addresses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_stage_changes" ADD CONSTRAINT "deal_stage_changes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_onboarding_completed_by_id_fkey" FOREIGN KEY ("onboarding_completed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_profiles" ADD CONSTRAINT "organization_profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_entries" ADD CONSTRAINT "knowledge_entries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agents" ADD CONSTRAINT "organization_agents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agents" ADD CONSTRAINT "organization_agents_base_agent_id_fkey" FOREIGN KEY ("base_agent_id") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agents" ADD CONSTRAINT "organization_agents_contracted_by_id_fkey" FOREIGN KEY ("contracted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agent_revisions" ADD CONSTRAINT "organization_agent_revisions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agent_revisions" ADD CONSTRAINT "organization_agent_revisions_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "organization_agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_agent_revisions" ADD CONSTRAINT "organization_agent_revisions_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "organization_agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_orders" ADD CONSTRAINT "credit_orders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_orders" ADD CONSTRAINT "credit_orders_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "credit_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_orders" ADD CONSTRAINT "credit_orders_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_orders" ADD CONSTRAINT "credit_orders_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "organization_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_channels" ADD CONSTRAINT "whatsapp_channels_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_channels" ADD CONSTRAINT "whatsapp_channels_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

