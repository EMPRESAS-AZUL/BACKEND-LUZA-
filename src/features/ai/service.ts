import "server-only";
import { z } from "zod";
import type { Actor } from "@/core/auth/types";
import { db } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { listKnowledge } from "@/features/knowledge/service";
import { EDIT_CATALOG, agentEditSchema, readAgentConfig, suggestEditFromText } from "@/features/org-agents/config";
import { editOrganizationAgent, type AgentEditResult } from "@/features/org-agents/service";
import type { Prisma } from "@/generated/prisma/client";
import { buildAgentContext } from "./context";
import { getAiProvider } from "./provider";

const messageSchema = z.string().trim().min(1, "Escreva uma mensagem.").max(2000, "Use no máximo 2.000 caracteres.");

/** Conversa do usuário com a agente (uma por usuário e agente), criada sob demanda. */
async function ensureConversation(actor: Actor, agentId: string) {
  const client = scopedDb(actor);
  const agent = await client.organizationAgent.findFirst({ where: { id: agentId }, select: { id: true } });
  if (!agent) throw errors.notFound("Agente", true);
  return client.aiConversation.upsert({
    where: { agentId_userId: { agentId, userId: actor.id } },
    create: { organizationId: actor.organizationId, agentId, userId: actor.id },
    update: {},
    select: { id: true },
  });
}

export async function getChat(actor: Actor, agentId: string) {
  assertCan(actor, "ai_chat:use");
  const client = scopedDb(actor);
  const agent = await client.organizationAgent.findFirst({
    where: { id: agentId },
    select: {
      id: true,
      displayName: true,
      purpose: true,
      status: true,
      version: true,
      config: true,
      baseAgent: { select: { name: true, area: true } },
    },
  });
  if (!agent) return null;
  const conversation = await client.aiConversation.findFirst({ where: { agentId, userId: actor.id }, select: { id: true } });
  const messages = conversation
    ? await client.aiMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: "asc" },
        take: 200,
        select: { id: true, role: true, content: true, meta: true, createdAt: true },
      })
    : [];
  return { agent: { ...agent, config: readAgentConfig(agent.config) }, messages };
}

/** Contexto que a agente usará com o provedor de IA (prévia: base de conhecimento + configuração). */
export async function getAgentContextPreview(scope: TenantScope, agentId: string): Promise<string | null> {
  const client = scopedDb(scope);
  const agent = await client.organizationAgent.findFirst({
    where: { id: agentId },
    select: { displayName: true, purpose: true, config: true, baseAgent: { select: { name: true, area: true } } },
  });
  if (!agent) return null;
  const [organization, knowledge] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: scope.organizationId }, select: { name: true, tradeName: true } }),
    listKnowledge(scope, { activeOnly: true }),
  ]);
  return buildAgentContext({
    organizationName: organization.tradeName ?? organization.name,
    agent: { displayName: agent.displayName, purpose: agent.purpose, baseName: agent.baseAgent.name, baseArea: agent.baseAgent.area },
    config: readAgentConfig(agent.config),
    knowledge: knowledge.map((entry) => ({ title: entry.title, content: entry.content })),
  });
}

/**
 * Mensagem livre no chat. Sem provedor de IA conectado, a resposta é fixa e honesta:
 * indica a edição correspondente (por palavra-chave) ou explica o que é possível fazer.
 */
export async function sendChatMessage(actor: Actor, agentId: string, input: unknown): Promise<{ reply: string; suggestion: string | null }> {
  assertCan(actor, "ai_chat:use");
  const text = messageSchema.parse(input);
  const conversation = await ensureConversation(actor, agentId);
  // Ponto de integração: com um provedor conectado, gerar a resposta com o contexto de getAgentContextPreview.
  if (getAiProvider()) throw errors.businessRule("Integração com o provedor de IA ainda não implementada.");
  const suggestion = suggestEditFromText(text);
  const reply = suggestion
      ? `Entendi. Para isso, use a edição “${EDIT_CATALOG[suggestion].label}” logo abaixo` +
        (EDIT_CATALOG[suggestion].tier === "ADVANCED" ? " (edição avançada, consome créditos)." : ".")
      : "Ainda não tenho um provedor de IA conectado, então não consigo interpretar pedidos livres. " +
        "Escolha uma das edições abaixo — tom de voz, saudação, horário, perguntas frequentes, restrições ou instruções personalizadas.";

  const client = scopedDb(actor);
  await client.$transaction(async (tx) => {
    await tx.aiMessage.create({ data: { organizationId: actor.organizationId, conversationId: conversation.id, role: "USER", content: text } });
    await tx.aiMessage.create({
      data: {
        organizationId: actor.organizationId,
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: reply,
        meta: (suggestion ? { suggestion } : { providerConnected: false }) as Prisma.InputJsonValue,
      },
    });
    await tx.aiConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
  });
  return { reply, suggestion };
}

function describeResult(result: AgentEditResult): string {
  const cost =
    result.creditsSpent > 0
      ? `Foram usados ${result.creditsSpent} crédito${result.creditsSpent === 1 ? "" : "s"}; saldo atual: ${result.balance}.`
      : `Edição grátis. Restam ${result.freeRemaining} edição${result.freeRemaining === 1 ? "" : "ões"} básica${result.freeRemaining === 1 ? "" : "s"} grátis neste mês.`;
  return `Pronto! ${result.summary}. A agente está na versão ${result.version}. ${cost}`;
}

/** Edição estruturada pelo chat: aplica, cobra quando for o caso e registra na conversa. */
export async function applyChatEdit(actor: Actor, agentId: string, input: unknown): Promise<AgentEditResult> {
  assertCan(actor, "ai_chat:use");
  const edit = agentEditSchema.parse(input);
  const conversation = await ensureConversation(actor, agentId);
  return scopedDb(actor).$transaction(async (tx) => {
    const result = await editOrganizationAgent(actor, agentId, edit, { tx });
    await tx.aiMessage.create({
      data: {
        organizationId: actor.organizationId,
        conversationId: conversation.id,
        role: "USER",
        content: `${EDIT_CATALOG[edit.type].label}`,
        meta: { editType: edit.type } as Prisma.InputJsonValue,
      },
    });
    await tx.aiMessage.create({
      data: {
        organizationId: actor.organizationId,
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: describeResult(result),
        meta: { version: result.version, tier: result.tier, creditsSpent: result.creditsSpent } as Prisma.InputJsonValue,
      },
    });
    await tx.aiConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
    return result;
  });
}
