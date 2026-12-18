import "server-only";
import { z } from "zod";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import type { Prisma } from "@/generated/prisma/client";
import type { ConversationHandler, ConversationStatus } from "@/generated/prisma/enums";
import { formatPhone, onlyDigits } from "@/lib/br-documents";

/**
 * Ingestão do runtime das agentes (o serviço que conversa no WhatsApp).
 *
 * Regras de controle que a central impõe ao runtime:
 * - conversa assumida por humano (handler HUMAN) ou aguardando humano: a agente não responde;
 * - agente pausada ou sem WhatsApp habilitado: a agente não responde;
 * - mensagens escritas por humanos na LuzIA ficam PENDING até o runtime enviá-las (outbox).
 * A resposta de cada mensagem recebida diz ao runtime se a agente deve responder.
 */

const PREVIEW_LENGTH = 200;

const phoneSchema = z
  .string()
  .transform((value) => onlyDigits(value))
  .pipe(z.string().regex(/^\d{10,15}$/, "Telefone do contato inválido."));

export const runtimeMessageSchema = z.object({
  conversationId: z.string().trim().min(1).max(120),
  agentId: z.uuid().optional(),
  contact: z.object({ phone: phoneSchema, name: z.string().trim().max(160).optional() }),
  message: z.object({
    author: z.enum(["CONTACT", "AGENT", "SYSTEM"]),
    body: z.string().trim().min(1, "Mensagem vazia.").max(4000),
    externalId: z.string().trim().min(1).max(120).optional(),
    sentAt: z.coerce.date().optional(),
  }),
  /** Resumo atualizado da conversa, escrito pela agente. */
  summary: z.string().trim().max(1000).optional(),
});

export const runtimeEventSchema = z.object({
  type: z.enum(["HANDOFF_REQUESTED", "CONVERSATION_CLOSED", "LEAD_CREATED", "ACTIVITY_SCHEDULED", "ERROR", "NOTE"]),
  summary: z.string().trim().min(1).max(300),
  agentId: z.uuid().optional(),
  conversationId: z.string().trim().min(1).max(120).optional(),
  /** Lead do CRM criado pela agente (LEAD_CREATED): fica ligado à conversa. */
  leadId: z.uuid().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  /** Quando aconteceu (padrão: agora). */
  occurredAt: z.coerce.date().optional(),
});

export const outboxStatusSchema = z.object({
  status: z.enum(["SENT", "DELIVERED", "READ", "FAILED"]),
  externalId: z.string().trim().min(1).max(120).optional(),
});

export type RuntimeMessageResult = {
  conversationId: string;
  messageId: string;
  duplicate: boolean;
  status: ConversationStatus;
  handler: ConversationHandler;
  agentShouldReply: boolean;
};

const preview = (body: string) => (body.length > PREVIEW_LENGTH ? `${body.slice(0, PREVIEW_LENGTH - 1)}…` : body);

async function findAgent(client: Prisma.TransactionClient, agentId: string | null | undefined) {
  if (!agentId) return null;
  const agent = await client.organizationAgent.findFirst({
    where: { id: agentId },
    select: { id: true, status: true, whatsappEnabled: true, displayName: true },
  });
  if (!agent) throw errors.validation({ agentId: ["Agente não encontrada nesta empresa."] });
  return agent;
}

export async function ingestRuntimeMessage(scope: TenantScope, input: unknown): Promise<RuntimeMessageResult> {
  const data = runtimeMessageSchema.parse(input);
  return scopedDb(scope).$transaction(async (tx) => {
    let conversation = await tx.agentConversation.findFirst({
      where: { externalId: data.conversationId },
      select: { id: true, agentId: true, status: true, handler: true },
    });
    const agent = await findAgent(tx, data.agentId ?? conversation?.agentId);
    const at = data.message.sentAt ?? new Date();

    if (!conversation) {
      conversation = await tx.agentConversation.create({
        data: {
          organizationId: scope.organizationId,
          externalId: data.conversationId,
          agentId: agent?.id ?? null,
          contactPhone: data.contact.phone,
          contactName: data.contact.name || null,
          createdAt: at,
        },
        select: { id: true, agentId: true, status: true, handler: true },
      });
      await tx.agentEvent.create({
        data: {
          organizationId: scope.organizationId,
          agentId: agent?.id ?? null,
          conversationId: conversation.id,
          type: "CONVERSATION_STARTED",
          summary: `Nova conversa com ${data.contact.name || formatPhone(data.contact.phone)}`,
          createdAt: at,
        },
      });
    }

    if (data.message.externalId) {
      const existing = await tx.agentConversationMessage.findFirst({
        where: { conversationId: conversation.id, externalId: data.message.externalId },
        select: { id: true },
      });
      if (existing) return result(conversation, existing.id, true, agent, data.message.author);
    }

    if (data.message.author === "AGENT") {
      if (conversation.handler === "HUMAN") throw errors.businessRule("Conversa assumida por um humano: a agente não deve responder.");
      if (agent && agent.status !== "ACTIVE") throw errors.businessRule("Agente pausada: a agente não deve responder.");
    }

    // Mensagem do contato numa conversa encerrada reabre a conversa com a agente.
    const reopen = data.message.author === "CONTACT" && conversation.status === "CLOSED";
    const message = await tx.agentConversationMessage.create({
      data: {
        organizationId: scope.organizationId,
        conversationId: conversation.id,
        author: data.message.author,
        body: data.message.body,
        externalId: data.message.externalId ?? null,
        deliveryStatus: data.message.author === "CONTACT" ? "RECEIVED" : "SENT",
        sentAt: at,
        createdAt: at,
      },
      select: { id: true },
    });
    const updated = await tx.agentConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: at,
        lastMessagePreview: preview(data.message.body),
        ...(data.contact.name ? { contactName: data.contact.name } : {}),
        ...(agent && !conversation.agentId ? { agentId: agent.id } : {}),
        ...(data.summary ? { summary: data.summary } : {}),
        ...(data.message.author === "CONTACT" ? { unreadCount: { increment: 1 } } : {}),
        ...(reopen ? { status: "OPEN", handler: "AGENT", assignedUserId: null, closedAt: null } : {}),
      },
      select: { id: true, agentId: true, status: true, handler: true },
    });
    return result(updated, message.id, false, agent, data.message.author);
  });
}

function result(
  conversation: { id: string; status: ConversationStatus; handler: ConversationHandler },
  messageId: string,
  duplicate: boolean,
  agent: { status: string; whatsappEnabled: boolean } | null,
  author: "CONTACT" | "AGENT" | "SYSTEM",
): RuntimeMessageResult {
  return {
    conversationId: conversation.id,
    messageId,
    duplicate,
    status: conversation.status,
    handler: conversation.handler,
    // Só mensagens do contato pedem resposta da agente.
    agentShouldReply:
      author === "CONTACT" &&
      !duplicate &&
      conversation.status === "OPEN" &&
      conversation.handler === "AGENT" &&
      !!agent &&
      agent.status === "ACTIVE" &&
      agent.whatsappEnabled,
  };
}

export async function recordRuntimeEvent(scope: TenantScope, input: unknown): Promise<{ id: string }> {
  const data = runtimeEventSchema.parse(input);
  return scopedDb(scope).$transaction(async (tx) => {
    const conversation = data.conversationId
      ? await tx.agentConversation.findFirst({ where: { externalId: data.conversationId }, select: { id: true, agentId: true } })
      : null;
    if (data.conversationId && !conversation) throw errors.validation({ conversationId: ["Conversa não encontrada."] });
    const agent = await findAgent(tx, data.agentId ?? conversation?.agentId);
    if (data.leadId && !(await tx.lead.count({ where: { id: data.leadId } }))) {
      throw errors.validation({ leadId: ["Lead não encontrado nesta empresa."] });
    }

    if (conversation) {
      if (data.type === "HANDOFF_REQUESTED") {
        await tx.agentConversation.update({ where: { id: conversation.id }, data: { status: "WAITING_HUMAN" } });
      } else if (data.type === "CONVERSATION_CLOSED") {
        await tx.agentConversation.update({ where: { id: conversation.id }, data: { status: "CLOSED", closedAt: new Date() } });
      } else if (data.type === "LEAD_CREATED" && data.leadId) {
        await tx.agentConversation.update({ where: { id: conversation.id }, data: { leadId: data.leadId } });
      }
    }

    return tx.agentEvent.create({
      data: {
        organizationId: scope.organizationId,
        agentId: agent?.id ?? null,
        conversationId: conversation?.id ?? null,
        type: data.type,
        summary: data.summary,
        createdAt: data.occurredAt ?? new Date(),
        metadata: (data.leadId ? { ...data.metadata, leadId: data.leadId } : data.metadata) as Prisma.InputJsonValue | undefined,
      },
      select: { id: true },
    });
  });
}

/** Mensagens escritas por humanos na LuzIA que o runtime ainda precisa enviar. */
export async function listRuntimeOutbox(scope: TenantScope) {
  const items = await scopedDb(scope).agentConversationMessage.findMany({
    where: { deliveryStatus: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      id: true,
      body: true,
      createdAt: true,
      conversation: { select: { externalId: true, contactPhone: true } },
      authorUser: { select: { name: true } },
    },
  });
  return items.map((item) => ({
    id: item.id,
    conversationId: item.conversation.externalId,
    to: item.conversation.contactPhone,
    body: item.body,
    authorName: item.authorUser?.name ?? null,
    createdAt: item.createdAt,
  }));
}

export async function updateRuntimeOutboxStatus(scope: TenantScope, messageId: string, input: unknown): Promise<void> {
  const data = outboxStatusSchema.parse(input);
  const client = scopedDb(scope);
  const message = await client.agentConversationMessage.findFirst({
    where: { id: messageId, author: "HUMAN" },
    select: { id: true },
  });
  if (!message) throw errors.notFound("Mensagem", true);
  await client.agentConversationMessage.update({
    where: { id: message.id },
    data: {
      deliveryStatus: data.status,
      ...(data.externalId ? { externalId: data.externalId } : {}),
      ...(data.status === "SENT" ? { sentAt: new Date() } : {}),
    },
  });
}
