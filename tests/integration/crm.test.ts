import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/core/database/client";
import { AppError } from "@/core/errors/app-error";
import { createActivity, setActivityStatus } from "@/features/crm/activities/service";
import { listActivitiesFor } from "@/features/crm/activities/queries";
import { getClientDetail } from "@/features/crm/clients/queries";
import { getKanban } from "@/features/crm/deals/queries";
import { createDeal, moveDeal } from "@/features/crm/deals/service";
import { getLeadDetail, listLeads } from "@/features/crm/leads/queries";
import { convertLead, createLead, updateLead } from "@/features/crm/leads/service";
import { listEntityTimeline } from "@/features/crm/shared/timeline";
import { PLATFORM_ORGANIZATION_ID } from "@/features/organizations/constants";
import { createTestUser, unique, type TestUser } from "./helpers";

async function errorCode(promise: Promise<unknown>): Promise<string | null> {
  return promise.then(
    () => null,
    (error: unknown) => (error instanceof AppError ? error.code : `unexpected: ${String(error)}`),
  );
}

async function stagesByName() {
  const pipeline = await db.pipeline.findFirstOrThrow({ where: { isDefault: true, organizationId: PLATFORM_ORGANIZATION_ID }, include: { stages: true } });
  return Object.fromEntries(pipeline.stages.map((stage) => [stage.name, stage]));
}

let manager: TestUser;
let seller: TestUser;
let otherSeller: TestUser;

beforeAll(async () => {
  manager = await createTestUser("sales_manager");
  seller = await createTestUser("sales");
  otherSeller = await createTestUser("sales");
});

describe("leads", () => {
  it("cria lead sob responsabilidade de quem cadastrou e registra auditoria", async () => {
    const name = unique("Lead");
    const { id } = await createLead(seller, { name, email: "lead@exemplo.com", document: "11.222.333/0001-81" });
    const lead = await db.lead.findUniqueOrThrow({ where: { id } });
    expect(lead).toMatchObject({ name, ownerId: seller.id, createdById: seller.id, status: "NEW", document: "11222333000181" });
    expect(await db.auditLog.count({ where: { action: "lead.created", entityId: id } })).toBe(1);
  });

  it("valida os dados no servidor", async () => {
    await expect(createLead(seller, { name: "", document: "123" })).rejects.toThrow();
    await expect(createLead(seller, { name: "Válido", email: "invalido" })).rejects.toThrow();
  });

  it("Comercial não atribui leads a outra pessoa; Gestor comercial pode", async () => {
    expect(await errorCode(createLead(seller, { name: unique("Lead"), ownerId: otherSeller.id }))).toBe("FORBIDDEN");
    const { id } = await createLead(manager, { name: unique("Lead"), ownerId: otherSeller.id });
    expect((await db.lead.findUniqueOrThrow({ where: { id } })).ownerId).toBe(otherSeller.id);
    expect(await db.notification.count({ where: { userId: otherSeller.id, type: "lead.assigned" } })).toBeGreaterThan(0);
  });

  it("isola leads por responsável: outro vendedor não lê, não altera e não converte", async () => {
    const name = unique("Lead privado");
    const { id } = await createLead(seller, { name });

    expect(await getLeadDetail(otherSeller, id)).toBeNull();
    const list = await listLeads(otherSeller, { page: 1, q: name });
    expect(list.items).toHaveLength(0);
    expect(await errorCode(updateLead(otherSeller, id, { name: "Invasão" }))).toBe("NOT_FOUND");
    expect(await errorCode(convertLead(otherSeller, id, { mode: "new", clientName: "X" }))).toBe("NOT_FOUND");

    // Gestor comercial (view_all) enxerga o lead.
    expect(await getLeadDetail(manager, id)).not.toBeNull();
  });
});

describe("conversão de lead", () => {
  it("cria cliente PJ, contato principal e oportunidade na primeira etapa", async () => {
    const name = unique("Contato");
    const { id: leadId } = await createLead(seller, { name, email: "contato@empresa.com", phone: "(11) 98765-4321" });
    const result = await convertLead(seller, leadId, {
      mode: "new",
      type: "COMPANY",
      clientName: unique("Empresa"),
      document: "11.222.333/0001-81",
      createDeal: true,
      dealTitle: "Implantação de agente",
      dealValue: "15.000,00",
    });

    const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId } });
    expect(lead).toMatchObject({ status: "CONVERTED", clientId: result.clientId, convertedById: seller.id });

    const client = await db.client.findUniqueOrThrow({ where: { id: result.clientId }, include: { contacts: true } });
    expect(client.type).toBe("COMPANY");
    expect(client.contacts).toEqual([expect.objectContaining({ name, isPrimary: true, email: "contato@empresa.com" })]);

    const stages = await stagesByName();
    const deal = await db.deal.findUniqueOrThrow({ where: { id: result.dealId ?? "" } });
    expect(deal).toMatchObject({ clientId: client.id, leadId, stageId: stages["Novo lead"]?.id, status: "OPEN", ownerId: seller.id });
    expect(Number(deal.value)).toBe(15000);
    expect(deal.probability).toBe(stages["Novo lead"]?.probability);
    expect(await db.dealStageChange.count({ where: { dealId: deal.id } })).toBe(1);
  });

  it("não converte duas vezes nem aceita documento incompatível com o tipo", async () => {
    const { id } = await createLead(seller, { name: unique("Lead") });
    await expect(
      convertLead(seller, id, { mode: "new", type: "INDIVIDUAL", clientName: "Pessoa", document: "11.222.333/0001-81" }),
    ).rejects.toThrow("Para pessoa física, informe um CPF.");
    await convertLead(seller, id, { mode: "new", type: "INDIVIDUAL", clientName: "Pessoa", document: "529.982.247-25" });
    expect(await errorCode(convertLead(seller, id, { mode: "new", clientName: "De novo" }))).toBe("BUSINESS_RULE");
  });
});

describe("pipeline", () => {
  async function newDeal(owner: TestUser, title = unique("Oportunidade")) {
    const { id: leadId } = await createLead(owner, { name: unique("Lead") });
    const { id } = await createDeal(owner, { title, leadId, value: "1.000,00" });
    return { id, title };
  }

  it("move entre etapas, atualiza probabilidade e registra histórico", async () => {
    const stages = await stagesByName();
    const { id } = await newDeal(seller);
    const target = stages["Proposta enviada"]!;

    const result = await moveDeal(seller, id, { stageId: target.id });
    expect(result.stageChanged).toBe(true);
    const deal = await db.deal.findUniqueOrThrow({ where: { id } });
    expect(deal).toMatchObject({ stageId: target.id, probability: target.probability, status: "OPEN", closedAt: null });
    expect(await db.dealStageChange.count({ where: { dealId: id } })).toBe(2);
    expect(await db.auditLog.count({ where: { action: "deal.stage_changed", entityId: id } })).toBe(1);
  });

  it("ganho fecha a oportunidade; perda exige motivo; reabrir limpa o fechamento", async () => {
    const stages = await stagesByName();
    const { id } = await newDeal(seller);

    expect(await errorCode(moveDeal(seller, id, { stageId: stages["Perdido"]!.id }))).toBe("VALIDATION");
    await moveDeal(seller, id, { stageId: stages["Perdido"]!.id, lostReason: "Sem orçamento" });
    expect(await db.deal.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "LOST", lostReason: "Sem orçamento", probability: 0 });

    await moveDeal(seller, id, { stageId: stages["Negociação"]!.id });
    expect(await db.deal.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "OPEN", closedAt: null, lostReason: null });

    await moveDeal(seller, id, { stageId: stages["Fechado / ganho"]!.id });
    const won = await db.deal.findUniqueOrThrow({ where: { id } });
    expect(won.status).toBe("WON");
    expect(won.probability).toBe(100);
    expect(won.closedAt).not.toBeNull();
  });

  it("reordena cartões dentro da coluna a partir dos vizinhos", async () => {
    const stages = await stagesByName();
    const column = stages["Qualificação"]!;
    const tag = unique("Ordem");
    const a = await newDeal(seller, `${tag} A`);
    const b = await newDeal(seller, `${tag} B`);
    const c = await newDeal(seller, `${tag} C`);
    await moveDeal(seller, a.id, { stageId: column.id });
    await moveDeal(seller, b.id, { stageId: column.id, afterId: a.id });
    await moveDeal(seller, c.id, { stageId: column.id, afterId: a.id, beforeId: b.id });

    const board = await getKanban(seller, { q: tag });
    const titles = board?.columns.find((col) => col.id === column.id)?.deals.map((deal) => deal.title);
    expect(titles).toEqual([`${tag} A`, `${tag} C`, `${tag} B`]);
  });

  it("vendedor não move nem vê oportunidades de outro vendedor", async () => {
    const stages = await stagesByName();
    const { id, title } = await newDeal(seller);
    expect(await errorCode(moveDeal(otherSeller, id, { stageId: stages["Negociação"]!.id }))).toBe("NOT_FOUND");
    const board = await getKanban(otherSeller, { q: title });
    expect(board?.columns.flatMap((col) => col.deals)).toHaveLength(0);
  });

  it("exige vínculo com cliente ou lead", async () => {
    await expect(createDeal(seller, { title: "Sem vínculo", value: "10" })).rejects.toThrow();
  });
});

describe("cliente compartilhado e histórico", () => {
  it("cliente é visível a todos, mas oportunidades e eventos de outros vendedores não", async () => {
    const { id: leadId } = await createLead(seller, { name: unique("Lead") });
    const { clientId, dealId } = await convertLead(seller, leadId, {
      mode: "new",
      clientName: unique("Cliente compartilhado"),
      createDeal: true,
      dealTitle: "Oportunidade do vendedor",
    });
    const stages = await stagesByName();
    await moveDeal(seller, dealId ?? "", { stageId: stages["Primeiro contato"]!.id });

    const asOther = await getClientDetail(otherSeller, clientId);
    expect(asOther).not.toBeNull();
    expect(asOther?.deals).toHaveLength(0);

    const timelineOther = await listEntityTimeline(otherSeller, { entityType: "client", entityId: clientId });
    expect(timelineOther.some((event) => event.action.startsWith("deal."))).toBe(false);

    const timelineOwner = await listEntityTimeline(seller, { entityType: "client", entityId: clientId });
    expect(timelineOwner.some((event) => event.action === "deal.stage_changed")).toBe(true);

    const timelineManager = await listEntityTimeline(manager, { entityType: "client", entityId: clientId });
    expect(timelineManager.some((event) => event.action === "deal.created")).toBe(true);
  });
});

describe("atividades", () => {
  it("cria, conclui e calcula atraso; respeita o escopo", async () => {
    const { id: leadId } = await createLead(seller, { name: unique("Lead") });
    const { id } = await createActivity(seller, { type: "CALL", subject: "Ligar", dueAt: "2020-01-01T09:00", leadId });

    const [pending] = await listActivitiesFor(seller, { leadId });
    expect(pending).toMatchObject({ id, status: "PENDING", overdue: true });

    await setActivityStatus(seller, id, "DONE");
    const [done] = await listActivitiesFor(seller, { leadId });
    expect(done).toMatchObject({ status: "DONE", overdue: false });

    expect(await listActivitiesFor(otherSeller, { leadId })).toHaveLength(0);
    expect(await errorCode(setActivityStatus(otherSeller, id, "PENDING"))).toBe("NOT_FOUND");
  });

  it("não vincula atividade a registro fora do escopo", async () => {
    const { id: leadId } = await createLead(seller, { name: unique("Lead") });
    expect(await errorCode(createActivity(otherSeller, { type: "TASK", subject: "Tarefa", leadId }))).not.toBeNull();
  });
});
