import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/core/database/client";
import { AppError } from "@/core/errors/app-error";
import { getAgentCenterOverview, getAgentConversation, listAgentConversations } from "@/features/agent-center/queries";
import { ingestRuntimeMessage, listRuntimeOutbox, recordRuntimeEvent, updateRuntimeOutboxStatus } from "@/features/agent-center/runtime";
import { generateRuntimeKey, requireRuntimeKey, revokeRuntimeKey } from "@/features/agent-center/runtime-keys";
import { applyConversationAction, sendHumanMessage } from "@/features/agent-center/service";
import { contractAgent, setOrganizationAgentStatus, setOrganizationAgentWhatsapp } from "@/features/org-agents/service";
import { createTestOrganization, createTestUser, unique, type TestUser } from "./helpers";

// O runtime se autentica pelo cabeçalho Authorization; aqui o cabeçalho vem desta variável.
let authorization: string | null = null;
vi.mock("next/headers", () => ({
  headers: async () => new Headers(authorization ? { authorization } : {}),
}));

async function errorCode(promise: Promise<unknown>): Promise<string | null> {
  return promise.then(
    () => null,
    (error: unknown) => (error instanceof AppError ? error.code : `unexpected: ${String(error)}`),
  );
}

let admin: TestUser;
let ownerA: TestUser;
let memberA: TestUser;
let ownerB: TestUser;
let orgA: string;
let orgB: string;
let baseAgentId: string;
let agentId: string;

beforeAll(async () => {
  admin = await createTestUser("admin");
  orgA = await createTestOrganization(unique("Empresa A"));
  orgB = await createTestOrganization(unique("Empresa B"));
  ownerA = await createTestUser("customer_owner", { organizationId: orgA });
  memberA = await createTestUser("customer_member", { organizationId: orgA });
  ownerB = await createTestUser("customer_owner", { organizationId: orgB });
  const base = await db.agent.create({
    data: { slug: `teste-${crypto.randomUUID().slice(0, 8)}`, name: unique("Agente"), area: "Atendimento", contentHash: "0".repeat(64) },
  });
  baseAgentId = base.id;
  agentId = (await contractAgent(admin, orgA, { baseAgentId, displayName: "Bia" })).id;
  await setOrganizationAgentStatus(ownerA, agentId, "ACTIVE");
  await setOrganizationAgentWhatsapp(ownerA, agentId, true);
});

// Não deixa a agente de teste parecer uma ficha do cofre para os testes de sincronização.
afterAll(async () => {
  await db.agent.update({ where: { id: baseAgentId }, data: { removedFromSourceAt: new Date() } });
});

const scopeA = () => ({ organizationId: orgA });

function contactMessage(conversationId: string, body: string, externalId?: string) {
  return {
    conversationId,
    agentId,
    contact: { phone: "+55 (11) 98888-0001", name: "Maria" },
    message: { author: "CONTACT", body, externalId },
  };
}

describe("central de agentes: ingestão do runtime", () => {
  it("cria a conversa, conta não lidas, é idempotente e manda a agente responder", async () => {
    const first = await ingestRuntimeMessage(scopeA(), contactMessage("wa-1", "Oi, vocês abrem sábado?", "m1"));
    expect(first).toMatchObject({ duplicate: false, status: "OPEN", handler: "AGENT", agentShouldReply: true });

    const again = await ingestRuntimeMessage(scopeA(), contactMessage("wa-1", "Oi, vocês abrem sábado?", "m1"));
    expect(again).toMatchObject({ duplicate: true, messageId: first.messageId, agentShouldReply: false });

    await ingestRuntimeMessage(scopeA(), {
      conversationId: "wa-1",
      contact: { phone: "5511988880001" },
      message: { author: "AGENT", body: "Abrimos sim, das 7h às 13h!", externalId: "m2" },
      summary: "Cliente perguntou o horário de sábado.",
    });

    const conversation = await db.agentConversation.findFirstOrThrow({ where: { id: first.conversationId } });
    expect(conversation).toMatchObject({
      contactPhone: "5511988880001",
      unreadCount: 1,
      agentId,
      summary: "Cliente perguntou o horário de sábado.",
    });
    expect(await db.agentConversationMessage.count({ where: { conversationId: conversation.id } })).toBe(2);
    expect(await db.agentEvent.count({ where: { conversationId: conversation.id, type: "CONVERSATION_STARTED" } })).toBe(1);
  });

  it("outra empresa não enxerga a conversa nem usa a agente", async () => {
    const list = await listAgentConversations(ownerA, { filter: "abertas", page: 1 });
    const id = list.items[0]!.id;
    expect(list.counts.abertas).toBe(1);
    expect((await listAgentConversations(ownerB, { filter: "todas", page: 1 })).total).toBe(0);
    expect(await getAgentConversation(ownerB, id)).toBeNull();
    expect(await errorCode(applyConversationAction(ownerB, id, "take_over"))).toBe("NOT_FOUND");
    expect(await errorCode(sendHumanMessage(ownerB, id, { body: "invadido" }))).toBe("NOT_FOUND");
    // O runtime da empresa B não pode usar a agente da empresa A.
    expect(await errorCode(ingestRuntimeMessage({ organizationId: orgB }, contactMessage("wa-1", "oi")))).toBe("VALIDATION");
  });

  it("abrir a conversa zera as não lidas", async () => {
    const conversation = await db.agentConversation.findFirstOrThrow({ where: { organizationId: orgA, externalId: "wa-1" } });
    const detail = await getAgentConversation(memberA, conversation.id);
    expect(detail?.messages.map((message) => message.author)).toEqual(["CONTACT", "AGENT"]);
    expect((await db.agentConversation.findUniqueOrThrow({ where: { id: conversation.id } })).unreadCount).toBe(0);
  });
});

describe("central de agentes: controle humano", () => {
  it("humano assume: a agente para, a mensagem humana vai para a outbox e a conversa volta para a agente", async () => {
    const conversation = await db.agentConversation.findFirstOrThrow({ where: { organizationId: orgA, externalId: "wa-1" } });

    expect(await errorCode(sendHumanMessage(memberA, conversation.id, { body: "Olá!" }))).toBe("BUSINESS_RULE");
    await applyConversationAction(memberA, conversation.id, "take_over");

    const reply = await ingestRuntimeMessage(scopeA(), contactMessage("wa-1", "Posso encomendar bolo?", "m3"));
    expect(reply).toMatchObject({ handler: "HUMAN", agentShouldReply: false });
    const agentWhileHuman = ingestRuntimeMessage(scopeA(), {
      conversationId: "wa-1",
      contact: { phone: "5511988880001" },
      message: { author: "AGENT", body: "Resposta indevida" },
    });
    expect(await errorCode(agentWhileHuman)).toBe("BUSINESS_RULE");

    const sent = await sendHumanMessage(memberA, conversation.id, { body: "Pode sim! Qual sabor?" });
    expect(await listRuntimeOutbox(scopeA())).toEqual([
      expect.objectContaining({ id: sent.id, conversationId: "wa-1", to: "5511988880001", body: "Pode sim! Qual sabor?" }),
    ]);
    expect(await listRuntimeOutbox({ organizationId: orgB })).toHaveLength(0);
    expect(await errorCode(updateRuntimeOutboxStatus({ organizationId: orgB }, sent.id, { status: "SENT" }))).toBe("NOT_FOUND");
    await updateRuntimeOutboxStatus(scopeA(), sent.id, { status: "SENT", externalId: "wamid-1" });
    expect(await listRuntimeOutbox(scopeA())).toHaveLength(0);

    await applyConversationAction(memberA, conversation.id, "return_to_agent");
    const back = await ingestRuntimeMessage(scopeA(), contactMessage("wa-1", "Chocolate", "m4"));
    expect(back).toMatchObject({ handler: "AGENT", agentShouldReply: true });

    const events = await db.agentEvent.findMany({ where: { conversationId: conversation.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((event) => event.type)).toEqual(["CONVERSATION_STARTED", "HUMAN_TOOK_OVER", "RETURNED_TO_AGENT"]);
  });

  it("pedido de humano e agente pausada fazem a agente parar; contato reabre conversa encerrada", async () => {
    await ingestRuntimeMessage(scopeA(), contactMessage("wa-2", "Quero falar com uma pessoa"));
    await recordRuntimeEvent(scopeA(), { type: "HANDOFF_REQUESTED", conversationId: "wa-2", summary: "Cliente pediu atendimento humano" });
    const waiting = await ingestRuntimeMessage(scopeA(), contactMessage("wa-2", "Alô?"));
    expect(waiting).toMatchObject({ status: "WAITING_HUMAN", agentShouldReply: false });
    expect((await listAgentConversations(ownerA, { filter: "aguardando", page: 1 })).total).toBe(1);

    const conversation = await db.agentConversation.findFirstOrThrow({ where: { organizationId: orgA, externalId: "wa-2" } });
    await applyConversationAction(ownerA, conversation.id, "close");
    expect(await errorCode(sendHumanMessage(ownerA, conversation.id, { body: "oi" }))).toBe("BUSINESS_RULE");
    const reopened = await ingestRuntimeMessage(scopeA(), contactMessage("wa-2", "Voltei"));
    expect(reopened).toMatchObject({ status: "OPEN", handler: "AGENT", agentShouldReply: true });

    await setOrganizationAgentStatus(ownerA, agentId, "PAUSED");
    expect((await ingestRuntimeMessage(scopeA(), contactMessage("wa-2", "E aí?"))).agentShouldReply).toBe(false);
    await setOrganizationAgentStatus(ownerA, agentId, "ACTIVE");
  });

  it("lead criado pela agente fica ligado à conversa; lead de outra empresa é recusado", async () => {
    const leadA = await db.lead.create({ data: { organizationId: orgA, name: "Maria", createdById: ownerA.id } });
    const leadB = await db.lead.create({ data: { organizationId: orgB, name: "Outro", createdById: ownerB.id } });
    const foreign = recordRuntimeEvent(scopeA(), { type: "LEAD_CREATED", conversationId: "wa-1", leadId: leadB.id, summary: "x" });
    expect(await errorCode(foreign)).toBe("VALIDATION");
    await recordRuntimeEvent(scopeA(), { type: "LEAD_CREATED", conversationId: "wa-1", leadId: leadA.id, summary: "Lead Maria criado" });
    const conversation = await db.agentConversation.findFirstOrThrow({ where: { organizationId: orgA, externalId: "wa-1" } });
    expect(conversation.leadId).toBe(leadA.id);

    const overview = await getAgentCenterOverview(ownerA);
    expect(overview.stats).toMatchObject({ open: 2, leads30d: 1, pendingOutbox: 0 });
    expect(overview.agents).toEqual([expect.objectContaining({ id: agentId, openConversations: 2 })]);
    expect(overview.events[0]).toMatchObject({ type: "LEAD_CREATED" });
    expect((await getAgentCenterOverview(ownerB)).events).toHaveLength(0);
  });

  it("permissões: sem agent_center:reply não age; sem agent_center:read não lê", async () => {
    const conversation = await db.agentConversation.findFirstOrThrow({ where: { organizationId: orgA, externalId: "wa-1" } });
    const viewer = { ...memberA, permissions: memberA.permissions.filter((key) => key !== "agent_center:reply") };
    expect(await errorCode(applyConversationAction(viewer, conversation.id, "take_over"))).toBe("FORBIDDEN");
    // Ação desconhecida: erro de validação (a API responde VALIDATION).
    await expect(applyConversationAction(memberA, conversation.id, "invalida")).rejects.toThrow(/take_over/);
    expect(await errorCode(getAgentCenterOverview({ ...memberA, permissions: [] }))).toBe("FORBIDDEN");
  });
});

describe("central de agentes: chave do runtime", () => {
  it("chave identifica a empresa, gerar outra revoga a anterior e revogada não entra", async () => {
    expect(await errorCode(generateRuntimeKey(ownerA, orgA))).toBe("FORBIDDEN");
    const { key, prefix } = await generateRuntimeKey(admin, orgA);
    expect(key).toMatch(/^lzrt_[A-Za-z0-9_-]{43}$/);
    expect(key.startsWith(prefix)).toBe(true);
    const stored = await db.agentRuntimeKey.findFirstOrThrow({ where: { organizationId: orgA, revokedAt: null } });
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    authorization = `Bearer ${key}`;
    expect(await requireRuntimeKey()).toMatchObject({ organizationId: orgA });

    const second = await generateRuntimeKey(admin, orgA);
    expect(await errorCode(requireRuntimeKey())).toBe("UNAUTHENTICATED");
    authorization = `Bearer ${second.key}`;
    expect(await requireRuntimeKey()).toMatchObject({ organizationId: orgA });

    await revokeRuntimeKey(admin, orgA);
    expect(await errorCode(requireRuntimeKey())).toBe("UNAUTHENTICATED");
    authorization = "Bearer qualquer-coisa";
    expect(await errorCode(requireRuntimeKey())).toBe("UNAUTHENTICATED");
    authorization = null;
    expect(await errorCode(requireRuntimeKey())).toBe("UNAUTHENTICATED");
  });
});
