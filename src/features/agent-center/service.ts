import "server-only";
import { z } from "zod";
import { recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import type { Prisma } from "@/generated/prisma/client";
import type { AgentEventType } from "@/generated/prisma/enums";

/**
 * Ações do cliente na central de agentes: assumir a conversa, responder como humano,
 * devolver à agente, encerrar e reabrir. Cada ação vira um evento na linha do tempo
 * da conversa e uma entrada de auditoria.
 */

export const CONVERSATION_ACTIONS = ["take_over", "return_to_agent", "close", "reopen"] as const;
export type ConversationAction = (typeof CONVERSATION_ACTIONS)[number];

const actionSchema = z.enum(CONVERSATION_ACTIONS);

export const humanMessageSchema = z.object({
  body: z.string().trim().min(1, "Escreva a mensagem.").max(4000, "Mensagem muito longa (até 4.000 caracteres)."),
});

const PREVIEW_LENGTH = 200;

type ConversationRow = { id: string; agentId: string | null; status: string; handler: string; contactName: string | null; contactPhone: string };

const ACTION_EVENT: Record<ConversationAction, { type: AgentEventType; label: string }> = {
  take_over: { type: "HUMAN_TOOK_OVER", label: "assumiu a conversa" },
  return_to_agent: { type: "RETURNED_TO_AGENT", label: "devolveu a conversa à agente" },
  close: { type: "CONVERSATION_CLOSED", label: "encerrou a conversa" },
  reopen: { type: "NOTE", label: "reabriu a conversa" },
};

function transition(actor: Actor, action: ConversationAction, conversation: ConversationRow): Prisma.AgentConversationUpdateInput {
  switch (action) {
    case "take_over":
      if (conversation.status === "CLOSED") throw errors.businessRule("Reabra a conversa antes de assumi-la.");
      return { handler: "HUMAN", status: "OPEN", assignedUser: { connect: { id: actor.id } } };
    case "return_to_agent":
      if (conversation.status === "CLOSED") throw errors.businessRule("Reabra a conversa antes de devolvê-la.");
      if (conversation.handler !== "HUMAN" && conversation.status !== "WAITING_HUMAN") {
        throw errors.businessRule("A conversa já está com a agente.");
      }
      return { handler: "AGENT", status: "OPEN", assignedUser: { disconnect: true } };
    case "close":
      if (conversation.status === "CLOSED") throw errors.businessRule("A conversa já está encerrada.");
      return { status: "CLOSED", closedAt: new Date() };
    case "reopen":
      if (conversation.status !== "CLOSED") throw errors.businessRule("A conversa não está encerrada.");
      return { status: "OPEN", handler: "AGENT", closedAt: null, assignedUser: { disconnect: true } };
  }
}

export async function applyConversationAction(actor: Actor, conversationId: string, input: unknown): Promise<void> {
  assertCan(actor, "agent_center:reply");
  const action = actionSchema.parse(input);
  await scopedDb(actor).$transaction(async (tx) => {
    const conversation = await tx.agentConversation.findFirst({
      where: { id: conversationId },
      select: { id: true, agentId: true, status: true, handler: true, contactName: true, contactPhone: true },
    });
    if (!conversation) throw errors.notFound("Conversa", true);
    await tx.agentConversation.update({ where: { id: conversation.id }, data: transition(actor, action, conversation) });
    const { type, label } = ACTION_EVENT[action];
    const contact = conversation.contactName || `+${conversation.contactPhone}`;
    await tx.agentEvent.create({
      data: {
        organizationId: actor.organizationId,
        agentId: conversation.agentId,
        conversationId: conversation.id,
        type,
        summary: `${actor.name ?? "Um usuário"} ${label} com ${contact}`,
        actorUserId: actor.id,
      },
    });
    await recordAudit(tx, actor, {
      action: `agent_conversation.${action}`,
      entityType: "agent_conversation",
      entityId: conversation.id,
      summary: `Central de agentes: ${label} (${contact})`,
      metadata: { organizationId: actor.organizationId },
    });
  });
}

/**
 * Mensagem escrita por um humano. Exige que a conversa esteja assumida: assim a agente
 * nunca responde ao mesmo tempo que a pessoa. Fica PENDING até o runtime enviá-la.
 */
export async function sendHumanMessage(actor: Actor, conversationId: string, input: unknown): Promise<{ id: string }> {
  assertCan(actor, "agent_center:reply");
  const data = humanMessageSchema.parse(input);
  return scopedDb(actor).$transaction(async (tx) => {
    const conversation = await tx.agentConversation.findFirst({
      where: { id: conversationId },
      select: { id: true, status: true, handler: true },
    });
    if (!conversation) throw errors.notFound("Conversa", true);
    if (conversation.status === "CLOSED") throw errors.businessRule("A conversa está encerrada. Reabra para responder.");
    if (conversation.handler !== "HUMAN") throw errors.businessRule("Assuma a conversa antes de responder.");
    const now = new Date();
    const message = await tx.agentConversationMessage.create({
      data: {
        organizationId: actor.organizationId,
        conversationId: conversation.id,
        author: "HUMAN",
        authorUserId: actor.id,
        body: data.body,
        deliveryStatus: "PENDING",
        createdAt: now,
      },
      select: { id: true },
    });
    await tx.agentConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: now,
        lastMessagePreview: data.body.length > PREVIEW_LENGTH ? `${data.body.slice(0, PREVIEW_LENGTH - 1)}…` : data.body,
      },
    });
    return message;
  });
}
