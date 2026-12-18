-- CreateEnum
CREATE TYPE "ConversationChannel" AS ENUM ('WHATSAPP');

-- CreateEnum
CREATE TYPE "ConversationStatus" AS ENUM ('OPEN', 'WAITING_HUMAN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ConversationHandler" AS ENUM ('AGENT', 'HUMAN');

-- CreateEnum
CREATE TYPE "ConversationMessageAuthor" AS ENUM ('CONTACT', 'AGENT', 'HUMAN', 'SYSTEM');

-- CreateEnum
CREATE TYPE "MessageDeliveryStatus" AS ENUM ('RECEIVED', 'PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- CreateEnum
CREATE TYPE "AgentEventType" AS ENUM ('CONVERSATION_STARTED', 'CONVERSATION_CLOSED', 'HANDOFF_REQUESTED', 'HUMAN_TOOK_OVER', 'RETURNED_TO_AGENT', 'LEAD_CREATED', 'ACTIVITY_SCHEDULED', 'ERROR', 'NOTE');

-- CreateTable
CREATE TABLE "agent_conversations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "agent_id" UUID,
    "channel" "ConversationChannel" NOT NULL DEFAULT 'WHATSAPP',
    "external_id" VARCHAR(120) NOT NULL,
    "contact_name" VARCHAR(160),
    "contact_phone" VARCHAR(20) NOT NULL,
    "status" "ConversationStatus" NOT NULL DEFAULT 'OPEN',
    "handler" "ConversationHandler" NOT NULL DEFAULT 'AGENT',
    "assigned_user_id" UUID,
    "lead_id" UUID,
    "summary" VARCHAR(1000),
    "unread_count" INTEGER NOT NULL DEFAULT 0,
    "last_message_at" TIMESTAMPTZ(3),
    "last_message_preview" VARCHAR(200),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agent_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_conversation_messages" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "author" "ConversationMessageAuthor" NOT NULL,
    "author_user_id" UUID,
    "body" TEXT NOT NULL,
    "external_id" VARCHAR(120),
    "delivery_status" "MessageDeliveryStatus" NOT NULL DEFAULT 'RECEIVED',
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_conversation_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_events" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "agent_id" UUID,
    "conversation_id" UUID,
    "type" "AgentEventType" NOT NULL,
    "summary" VARCHAR(300) NOT NULL,
    "metadata" JSONB,
    "actor_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_runtime_keys" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "prefix" VARCHAR(16) NOT NULL,
    "created_by_id" UUID,
    "last_used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_runtime_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agent_conversations_organization_id_status_last_message_at_idx" ON "agent_conversations"("organization_id", "status", "last_message_at");

-- CreateIndex
CREATE INDEX "agent_conversations_organization_id_agent_id_idx" ON "agent_conversations"("organization_id", "agent_id");

-- CreateIndex
CREATE INDEX "agent_conversations_assigned_user_id_idx" ON "agent_conversations"("assigned_user_id");

-- CreateIndex
CREATE INDEX "agent_conversations_lead_id_idx" ON "agent_conversations"("lead_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_conversations_organization_id_external_id_key" ON "agent_conversations"("organization_id", "external_id");

-- CreateIndex
CREATE INDEX "agent_conversation_messages_conversation_id_created_at_idx" ON "agent_conversation_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "agent_conversation_messages_organization_id_delivery_status_idx" ON "agent_conversation_messages"("organization_id", "delivery_status");

-- CreateIndex
CREATE INDEX "agent_conversation_messages_author_user_id_idx" ON "agent_conversation_messages"("author_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_conversation_messages_conversation_id_external_id_key" ON "agent_conversation_messages"("conversation_id", "external_id");

-- CreateIndex
CREATE INDEX "agent_events_organization_id_created_at_idx" ON "agent_events"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "agent_events_agent_id_idx" ON "agent_events"("agent_id");

-- CreateIndex
CREATE INDEX "agent_events_conversation_id_idx" ON "agent_events"("conversation_id");

-- CreateIndex
CREATE INDEX "agent_events_actor_user_id_idx" ON "agent_events"("actor_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_runtime_keys_token_hash_key" ON "agent_runtime_keys"("token_hash");

-- CreateIndex
CREATE INDEX "agent_runtime_keys_organization_id_revoked_at_idx" ON "agent_runtime_keys"("organization_id", "revoked_at");

-- CreateIndex
CREATE INDEX "agent_runtime_keys_created_by_id_idx" ON "agent_runtime_keys"("created_by_id");

-- AddForeignKey
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "organization_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversation_messages" ADD CONSTRAINT "agent_conversation_messages_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversation_messages" ADD CONSTRAINT "agent_conversation_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "agent_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversation_messages" ADD CONSTRAINT "agent_conversation_messages_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_events" ADD CONSTRAINT "agent_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_events" ADD CONSTRAINT "agent_events_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "organization_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_events" ADD CONSTRAINT "agent_events_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "agent_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_events" ADD CONSTRAINT "agent_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runtime_keys" ADD CONSTRAINT "agent_runtime_keys_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runtime_keys" ADD CONSTRAINT "agent_runtime_keys_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Segurança no Supabase: RLS ligado, sem políticas (a API conecta como dono das tabelas).
ALTER TABLE "agent_conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_conversation_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_runtime_keys" ENABLE ROW LEVEL SECURITY;

-- Descrições
COMMENT ON TABLE "agent_conversations" IS 'Central de agentes: conversas do WhatsApp atendidas pelas agentes da empresa (ou assumidas por um humano).';
COMMENT ON TABLE "agent_conversation_messages" IS 'Central de agentes: mensagens de cada conversa (contato, agente, humano da empresa ou sistema).';
COMMENT ON TABLE "agent_events" IS 'Central de agentes: linha do tempo do que as agentes fizeram (conversas, leads criados, pedidos de humano, erros).';
COMMENT ON TABLE "agent_runtime_keys" IS 'Chaves do runtime das agentes, uma ativa por empresa. Só o SHA-256 da chave é guardado.';
