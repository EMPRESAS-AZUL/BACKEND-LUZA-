import "server-only";
import type { Actor } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { assertCan } from "@/core/permissions/access";
import type { Prisma } from "@/generated/prisma/client";
import { onlyDigits } from "@/lib/br-documents";
import { PAGE_SIZE } from "@/lib/search-params";

/** Filtros da caixa de conversas (valores da URL, em português). */
export const CONVERSATION_FILTERS = ["abertas", "aguardando", "humano", "encerradas", "todas"] as const;
export type ConversationFilter = (typeof CONVERSATION_FILTERS)[number];

export type ConversationListFilters = { filter: ConversationFilter; agentId?: string; q?: string; page: number };

const FILTER_WHERE: Record<ConversationFilter, Prisma.AgentConversationWhereInput> = {
  abertas: { status: { in: ["OPEN", "WAITING_HUMAN"] } },
  aguardando: { status: "WAITING_HUMAN" },
  humano: { handler: "HUMAN", status: { not: "CLOSED" } },
  encerradas: { status: "CLOSED" },
  todas: {},
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Painel da central: indicadores, agentes e linha do tempo recente. */
export async function getAgentCenterOverview(actor: Actor) {
  assertCan(actor, "agent_center:read");
  const client = scopedDb(actor);
  const now = Date.now();
  const since24h = new Date(now - DAY_MS);
  const since30d = new Date(now - 30 * DAY_MS);

  const [open, waitingHuman, withHuman, started24h, agentMessages24h, leads30d, agents, openByAgent, lastByAgent, events, channel, pendingOutbox] =
    await Promise.all([
      client.agentConversation.count({ where: { status: { in: ["OPEN", "WAITING_HUMAN"] } } }),
      client.agentConversation.count({ where: { status: "WAITING_HUMAN" } }),
      client.agentConversation.count({ where: { handler: "HUMAN", status: { not: "CLOSED" } } }),
      client.agentConversation.count({ where: { createdAt: { gte: since24h } } }),
      client.agentConversationMessage.count({ where: { author: "AGENT", createdAt: { gte: since24h } } }),
      client.agentEvent.count({ where: { type: "LEAD_CREATED", createdAt: { gte: since30d } } }),
      client.organizationAgent.findMany({
        orderBy: { displayName: "asc" },
        select: { id: true, displayName: true, purpose: true, status: true, whatsappEnabled: true },
      }),
      client.agentConversation.groupBy({
        by: ["agentId"],
        where: { status: { in: ["OPEN", "WAITING_HUMAN"] } },
        _count: { _all: true },
      }),
      client.agentEvent.groupBy({ by: ["agentId"], _max: { createdAt: true } }),
      client.agentEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          type: true,
          summary: true,
          createdAt: true,
          agent: { select: { id: true, displayName: true } },
          conversation: { select: { id: true, contactName: true, contactPhone: true } },
          actorUser: { select: { name: true } },
        },
      }),
      client.whatsAppChannel.findFirst({ select: { status: true, phoneNumber: true, displayName: true } }),
      client.agentConversationMessage.count({ where: { deliveryStatus: "PENDING" } }),
    ]);

  const openCount = new Map(openByAgent.map((row) => [row.agentId, row._count._all]));
  const lastActivity = new Map(lastByAgent.map((row) => [row.agentId, row._max.createdAt]));

  return {
    stats: { open, waitingHuman, withHuman, started24h, agentMessages24h, leads30d, pendingOutbox },
    agents: agents.map((agent) => ({
      ...agent,
      openConversations: openCount.get(agent.id) ?? 0,
      lastActivityAt: lastActivity.get(agent.id) ?? null,
    })),
    events,
    whatsapp: channel ?? { status: "NOT_CONNECTED" as const, phoneNumber: null, displayName: null },
  };
}

export async function listAgentConversations(actor: Actor, filters: ConversationListFilters) {
  assertCan(actor, "agent_center:read");
  const client = scopedDb(actor);
  const digits = filters.q ? onlyDigits(filters.q) : "";
  const where: Prisma.AgentConversationWhereInput = {
    AND: [
      FILTER_WHERE[filters.filter],
      filters.agentId ? { agentId: filters.agentId } : {},
      filters.q
        ? {
            OR: [
              { contactName: { contains: filters.q, mode: "insensitive" } },
              ...(digits.length >= 3 ? [{ contactPhone: { contains: digits } }] : []),
            ],
          }
        : {},
    ],
  };
  const [items, total, counts, agents] = await Promise.all([
    client.agentConversation.findMany({
      where,
      orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        contactName: true,
        contactPhone: true,
        status: true,
        handler: true,
        unreadCount: true,
        lastMessageAt: true,
        lastMessagePreview: true,
        agent: { select: { id: true, displayName: true } },
        assignedUser: { select: { name: true } },
      },
    }),
    client.agentConversation.count({ where }),
    Promise.all(
      CONVERSATION_FILTERS.map(async (key) => [key, await client.agentConversation.count({ where: FILTER_WHERE[key] })] as const),
    ),
    client.organizationAgent.findMany({ orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  return { items, total, counts: Object.fromEntries(counts) as Record<ConversationFilter, number>, agents };
}

/**
 * Conversa com mensagens e eventos. Abrir a conversa zera as não lidas
 * (como numa caixa de entrada).
 */
export async function getAgentConversation(actor: Actor, id: string) {
  assertCan(actor, "agent_center:read");
  const client = scopedDb(actor);
  const conversation = await client.agentConversation.findFirst({
    where: { id },
    select: {
      id: true,
      channel: true,
      contactName: true,
      contactPhone: true,
      status: true,
      handler: true,
      summary: true,
      unreadCount: true,
      lastMessageAt: true,
      closedAt: true,
      createdAt: true,
      agent: { select: { id: true, displayName: true, status: true, whatsappEnabled: true } },
      assignedUser: { select: { id: true, name: true } },
      lead: { select: { id: true, number: true, name: true, status: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        take: 500,
        select: {
          id: true,
          author: true,
          body: true,
          deliveryStatus: true,
          createdAt: true,
          authorUser: { select: { name: true } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, type: true, summary: true, createdAt: true, actorUser: { select: { name: true } } },
      },
    },
  });
  if (conversation && conversation.unreadCount > 0) {
    await client.agentConversation.update({ where: { id }, data: { unreadCount: 0 } });
  }
  return conversation;
}
