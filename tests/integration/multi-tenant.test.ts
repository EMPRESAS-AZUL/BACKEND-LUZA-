import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authenticate } from "@/core/auth/login";
import { db } from "@/core/database/client";
import { AppError } from "@/core/errors/app-error";
import { getChat, sendChatMessage, applyChatEdit } from "@/features/ai/service";
import { getCreditOverview } from "@/features/credits/queries";
import { confirmCreditOrder, grantCredits, requestCreditPurchase, saveCreditPackage, updateAiEditPolicy } from "@/features/credits/service";
import { getClientDetail, listClients } from "@/features/crm/clients/queries";
import { createClient } from "@/features/crm/clients/service";
import { getLeadDetail, listLeads } from "@/features/crm/leads/queries";
import { createLead, updateLead } from "@/features/crm/leads/service";
import { listKnowledge, saveKnowledgeEntry } from "@/features/knowledge/service";
import { completeOnboarding, saveOnboardingStep } from "@/features/onboarding/service";
import { getOrganizationAgent, listOrganizationAgents } from "@/features/org-agents/queries";
import { contractAgent, editOrganizationAgent } from "@/features/org-agents/service";
import { createCustomerOrganization, setCustomerOrganizationStatus } from "@/features/organizations/service";
import { getTicket, listTickets } from "@/features/support/queries";
import { createTicket, replyToTicket } from "@/features/support/service";
import { getWhatsAppChannel, requestWhatsAppConnection } from "@/features/whatsapp/service";
import { createTestOrganization, createTestUser, unique, type TestUser } from "./helpers";

async function errorCode(promise: Promise<unknown>): Promise<string | null> {
  return promise.then(
    () => null,
    (error: unknown) => (error instanceof AppError ? error.code : `unexpected: ${String(error)}`),
  );
}

const QUIZ: Record<string, Record<string, unknown>> = {
  empresa: {
    tradeName: "Padaria Bom Dia",
    segment: "Alimentação",
    teamSize: "2 a 5",
    location: "Campinas/SP",
    description: "Padaria de bairro com pães artesanais e encomendas de bolos.",
  },
  oferta: { offerings: "Pães, bolos sob encomenda e café da manhã.", differentials: "Fermentação natural.", audience: "Moradores do bairro." },
  atendimento: { channels: ["WhatsApp", "Loja física"], businessHours: "Seg a sáb, 6h às 20h", humanContact: "Maria, no balcão" },
  voz: { tone: "descontraido", treatment: "voce", emojis: "moderado", greeting: "Oi! Aqui é da Padaria Bom Dia 😊" },
  objetivos: { goals: ["Responder dúvidas"], faq: "Vocês entregam? Sim, no bairro." },
  limites: { restrictions: "Não prometer prazo de encomenda sem confirmar.", policies: "Pix ou cartão.", consent: true },
};

let admin: TestUser;
let support: TestUser;
let orgA: string;
let orgB: string;
let ownerA: TestUser;
let memberA: TestUser;
let ownerB: TestUser;
let baseAgentId: string;

beforeAll(async () => {
  admin = await createTestUser("admin");
  support = await createTestUser("support");
  orgA = await createTestOrganization(unique("Empresa A"));
  orgB = await createTestOrganization(unique("Empresa B"));
  ownerA = await createTestUser("customer_owner", { organizationId: orgA });
  memberA = await createTestUser("customer_member", { organizationId: orgA });
  ownerB = await createTestUser("customer_owner", { organizationId: orgB });
  // Agente do catálogo (o catálogo real vem do cofre; aqui um registro mínimo).
  const agent = await db.agent.create({
    data: { slug: `teste-${crypto.randomUUID().slice(0, 8)}`, name: unique("Agente"), area: "Atendimento", contentHash: "0".repeat(64) },
  });
  baseAgentId = agent.id;
});

// Não deixa a agente de teste parecer uma ficha do cofre para os testes de sincronização.
afterAll(async () => {
  await db.agent.update({ where: { id: baseAgentId }, data: { removedFromSourceAt: new Date() } });
});

describe("isolamento do CRM entre empresas", () => {
  it("empresa B não lista, não lê e não altera leads e clientes da empresa A", async () => {
    const name = unique("Lead da A");
    const { id } = await createLead(ownerA, { name });
    const lead = await db.lead.findUniqueOrThrow({ where: { id } });
    expect(lead.organizationId).toBe(orgA);

    expect((await listLeads(ownerA, { q: name, page: 1 })).items.map((item) => item.id)).toContain(id);
    expect((await listLeads(ownerB, { q: name, page: 1 })).items).toHaveLength(0);
    expect(await getLeadDetail(ownerB, id)).toBeNull();
    expect(await errorCode(updateLead(ownerB, id, { name: "Invadido" }))).toBe("NOT_FOUND");
    expect((await db.lead.findUniqueOrThrow({ where: { id } })).name).toBe(name);

    const client = await createClient(ownerA, { type: "COMPANY", name: unique("Cliente da A") });
    expect(await getClientDetail(ownerB, client.id)).toBeNull();
    expect((await listClients(ownerB, { page: 1 })).items.some((item) => item.id === client.id)).toBe(false);
  });

  it("a equipe Azul não vê o CRM das empresas clientes nas próprias telas", async () => {
    const name = unique("Lead sigiloso");
    const { id } = await createLead(ownerA, { name });
    expect(await getLeadDetail(admin, id)).toBeNull();
  });

  it("cliente não recebe permissões internas nem executa ações da plataforma", async () => {
    for (const key of ["users:read", "roles:manage", "settings:update", "audit:read", "platform_orgs:manage", "support:manage"]) {
      expect(ownerA.permissions).not.toContain(key);
    }
    expect(await errorCode(createCustomerOrganization(ownerA, { name: "X", ownerName: "Y", ownerEmail: "y@x.com" }))).toBe("FORBIDDEN");
    expect(await errorCode(grantCredits(ownerA, orgA, { amount: 100, description: "autoajuste" }))).toBe("FORBIDDEN");
  });
});

describe("cadastro de empresa e primeiro acesso", () => {
  it("cria empresa com CRM próprio e gestor com senha provisória; suspensão bloqueia o login", async () => {
    const email = `gestor.${crypto.randomUUID().slice(0, 8)}@cliente.test`;
    const { organizationId, credentials } = await createCustomerOrganization(admin, {
      name: unique("Microempresa"),
      ownerName: "Gestora Teste",
      ownerEmail: email,
    });
    expect(credentials.temporaryPassword.length).toBeGreaterThanOrEqual(12);
    const user = await db.user.findUniqueOrThrow({ where: { id: credentials.userId } });
    expect(user).toMatchObject({ organizationId, mustChangePassword: true });
    expect(await db.pipeline.count({ where: { organizationId, isDefault: true } })).toBe(1);
    expect(await db.leadSource.count({ where: { organizationId } })).toBeGreaterThan(0);

    const context = { ipAddress: null, userAgent: "vitest" };
    const session = await authenticate({ email, password: credentials.temporaryPassword }, context);
    expect(session.userId).toBe(user.id);

    await setCustomerOrganizationStatus(admin, organizationId, "SUSPENDED");
    expect(await db.session.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    expect(await errorCode(authenticate({ email, password: credentials.temporaryPassword }, context))).not.toBeNull();
  });

  it("quiz salva por passo, conclui uma única vez e vira base de conhecimento só da empresa", async () => {
    expect(await errorCode(saveOnboardingStep(memberA, "empresa", QUIZ.empresa))).toBe("FORBIDDEN");
    expect(await errorCode(completeOnboarding(ownerA))).toBe("VALIDATION");

    for (const [stepId, values] of Object.entries(QUIZ)) await saveOnboardingStep(ownerA, stepId, values);
    const result = await completeOnboarding(ownerA);
    expect(result.knowledgeEntries).toBeGreaterThan(3);

    const organization = await db.organization.findUniqueOrThrow({ where: { id: orgA } });
    expect(organization.onboardingCompletedAt).not.toBeNull();
    expect(organization.tradeName).toBe("Padaria Bom Dia");
    expect(await errorCode(completeOnboarding(ownerA))).toBe("BUSINESS_RULE");
    expect(await errorCode(saveOnboardingStep(ownerA, "empresa", QUIZ.empresa))).toBe("BUSINESS_RULE");

    const knowledgeA = await listKnowledge(ownerA);
    expect(knowledgeA.every((entry) => entry.source === "ONBOARDING")).toBe(true);
    expect(knowledgeA.some((entry) => entry.content.includes("fermentação") || entry.content.includes("Fermentação"))).toBe(true);
    expect(await listKnowledge(ownerB)).toHaveLength(0);

    const manual = await saveKnowledgeEntry(ownerA, null, { kind: "POLICIES", title: "Entrega", content: "Entregamos até 3 km." });
    expect(await errorCode(saveKnowledgeEntry(ownerB, manual.id, { kind: "OTHER", title: "Invadido", content: "invadido" }))).toBe("NOT_FOUND");
  });
});

describe("agentes contratadas, chat da IA e créditos", () => {
  let agentId: string;

  it("equipe contrata a agente com a configuração do quiz; outra empresa não a enxerga", async () => {
    agentId = (await contractAgent(admin, orgA, { baseAgentId, displayName: "Bia da Padaria" })).id;
    expect(await errorCode(contractAgent(admin, orgA, { baseAgentId, displayName: "Duplicada" }))).toBe("CONFLICT");
    expect(await errorCode(contractAgent(ownerA, orgA, { baseAgentId, displayName: "Eu mesmo" }))).toBe("FORBIDDEN");

    const agent = await getOrganizationAgent(ownerA, agentId);
    expect(agent?.config).toMatchObject({ tone: "descontraido", treatment: "voce", businessHours: "Seg a sáb, 6h às 20h" });
    expect(agent?.revisions).toHaveLength(1);
    expect(await getOrganizationAgent(ownerB, agentId)).toBeNull();
    expect(await listOrganizationAgents(ownerB)).toHaveLength(0);
    expect(await errorCode(editOrganizationAgent(ownerB, agentId, { type: "set_tone", value: "formal" }))).toBe("NOT_FOUND");
  });

  it("edições básicas: grátis até a cota, depois cobram; sem saldo, nada muda", async () => {
    await updateAiEditPolicy(admin, { freeBasicEditsPerMonth: 2, basicEditCost: 1, advancedEditCost: 5 });

    const first = await applyChatEdit(ownerA, agentId, { type: "set_tone", value: "formal" });
    expect(first).toMatchObject({ creditsSpent: 0, version: 2, freeRemaining: 1 });
    const second = await applyChatEdit(ownerA, agentId, { type: "add_faq", question: "Abrem domingo?", answer: "Sim, até 12h." });
    expect(second).toMatchObject({ creditsSpent: 0, version: 3, freeRemaining: 0 });

    expect(await errorCode(applyChatEdit(ownerA, agentId, { type: "set_emojis", value: "nao" }))).toBe("BUSINESS_RULE");
    const unchanged = await getOrganizationAgent(ownerA, agentId);
    expect(unchanged?.version).toBe(3);
    expect(unchanged?.config.emojis).toBe("moderado");

    await grantCredits(admin, orgA, { amount: 10, description: "Cortesia de boas-vindas" });
    const paid = await applyChatEdit(ownerA, agentId, { type: "set_emojis", value: "nao" });
    expect(paid).toMatchObject({ creditsSpent: 1, balance: 9, version: 4 });

    const chat = await getChat(ownerA, agentId);
    expect(chat?.messages.length).toBeGreaterThanOrEqual(6);
    expect((await getChat(ownerB, agentId))).toBeNull();
  });

  it("edição avançada sempre consome créditos e o extrato fecha com o saldo", async () => {
    const result = await applyChatEdit(ownerA, agentId, { type: "set_custom_instructions", value: "Sempre ofereça o pão do dia." });
    expect(result).toMatchObject({ tier: "ADVANCED", creditsSpent: 5, balance: 4 });

    const ledger = await db.creditTransaction.findMany({ where: { organizationId: orgA }, orderBy: { createdAt: "asc" } });
    expect(ledger.reduce((sum, item) => sum + item.amount, 0)).toBe(4);
    expect(ledger.at(-1)?.balanceAfter).toBe(4);
    expect((await getCreditOverview(ownerA)).balance).toBe(4);
    expect((await getCreditOverview(ownerB)).balance).toBe(0);

    expect(await errorCode(applyChatEdit(memberA, agentId, { type: "set_tone", value: "formal" }))).toBe("FORBIDDEN");
  });

  it("chat sem provedor de IA conectado responde honestamente e sugere a edição", async () => {
    const reply = await sendChatMessage(ownerA, agentId, "quero mudar a saudação");
    expect(reply.suggestion).toBe("set_greeting");
    const free = await sendChatMessage(ownerA, agentId, "me conte uma piada");
    expect(free.suggestion).toBeNull();
    expect(free.reply).toContain("provedor de IA");
  });

  it("compra de créditos só credita após confirmação da equipe, uma única vez", async () => {
    const pack = await saveCreditPackage(admin, null, { name: unique("Pacote"), credits: 50, price: "49,90", active: true });
    const order = await requestCreditPurchase(ownerA, pack.id);
    expect((await getCreditOverview(ownerA)).balance).toBe(4);
    expect(await errorCode(confirmCreditOrder(ownerA, order.id, {}))).toBe("FORBIDDEN");

    await confirmCreditOrder(admin, order.id, {});
    expect((await getCreditOverview(ownerA)).balance).toBe(54);
    expect(await errorCode(confirmCreditOrder(admin, order.id, {}))).toBe("BUSINESS_RULE");
    expect((await getCreditOverview(ownerA)).balance).toBe(54);
  });
});

describe("suporte e WhatsApp", () => {
  it("chamado é da empresa; nota interna nunca chega ao cliente", async () => {
    const ticket = await createTicket(ownerA, { subject: "Agente não responde", description: "Desde ontem a agente está pausada.", category: "AGENT" });
    await replyToTicket(support, ticket.id, { body: "Verificando.", internal: false });
    await replyToTicket(support, ticket.id, { body: "Cliente com contrato vencendo.", internal: true });
    expect(await errorCode(replyToTicket(ownerA, ticket.id, { body: "nota", internal: true }))).toBe("FORBIDDEN");

    const customerView = await getTicket(ownerA, ticket.id);
    expect(customerView?.messages.map((message) => message.body)).toEqual(["Verificando."]);
    expect(customerView?.status).toBe("IN_PROGRESS");
    const staffView = await getTicket(support, ticket.id);
    expect(staffView?.messages).toHaveLength(2);

    expect(await getTicket(ownerB, ticket.id)).toBeNull();
    expect(await errorCode(replyToTicket(ownerB, ticket.id, { body: "oi", internal: false }))).toBe("NOT_FOUND");
    expect((await listTickets(ownerB, { page: 1 })).items.some((item) => item.id === ticket.id)).toBe(false);
  });

  it("pedido de WhatsApp abre chamado e nunca marca o canal como conectado", async () => {
    const { ticketId } = await requestWhatsAppConnection(ownerA, { phoneNumber: "+55 (19) 99999-0000", displayName: "Padaria Bom Dia" });
    const state = await getWhatsAppChannel(ownerA);
    expect(state.channel).toMatchObject({ status: "SETUP_REQUESTED", phoneNumber: "5519999990000" });
    expect(state.providerConnected).toBe(false);
    expect((await getTicket(support, ticketId))?.category).toBe("WHATSAPP");
    expect(await errorCode(requestWhatsAppConnection(ownerA, { phoneNumber: "5519999990000", displayName: "De novo" }))).toBe("BUSINESS_RULE");
    expect((await getWhatsAppChannel(ownerB)).channel?.status).toBe("NOT_CONNECTED");
  });
});
