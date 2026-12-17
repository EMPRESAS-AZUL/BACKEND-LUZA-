import "server-only";
import { diffChanges, recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan, can, ownershipScope } from "@/core/permissions/access";
import { notify } from "@/features/notifications/service";
import { formatCode } from "@/lib/format";
import { createClientRecord } from "../clients/service";
import { createDealRecord } from "../deals/service";
import { assertActiveUser, assertCatalogItems, assertScoped } from "../shared/lookups";
import { assignLeadSchema, convertLeadSchema, discardLeadSchema, leadSchema } from "./schemas";

/**
 * Leads: entrada do funil comercial.
 * - Sem `leads:view_all`, o usuário só acessa leads sob sua responsabilidade ou criados por ele.
 * - Atribuir a outro responsável exige `leads:assign` e gera notificação.
 * - Leads convertidos ficam somente leitura (o histórico segue no cliente).
 */

const LEAD_FIELDS = [
  "name",
  "companyName",
  "document",
  "email",
  "phone",
  "whatsapp",
  "sourceId",
  "segmentId",
  "interest",
  "ownerId",
  "status",
  "notes",
] as const;

export const leadLink = (id: string) => `/crm/leads/${id}`;

async function loadLead(tx: DbClient, actor: Actor, id: string) {
  const lead = await tx.lead.findFirst({ where: { id, deletedAt: null } });
  return assertScoped(ownershipScope(actor, "leads"), lead, "Lead");
}

function assertEditable(lead: { status: string }) {
  if (lead.status === "CONVERTED") throw errors.businessRule("Lead convertido não pode ser alterado. Edite o cliente vinculado.");
}

async function notifyAssignment(tx: DbClient, actor: Actor, ownerId: string, lead: { id: string; name: string }) {
  if (ownerId === actor.id) return;
  await notify(tx, {
    userId: ownerId,
    type: "lead.assigned",
    title: `Lead atribuído a você: ${lead.name}`,
    body: "Você foi definido como responsável por este lead.",
    link: leadLink(lead.id),
  });
}

export async function createLead(actor: Actor, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:create");
  const data = leadSchema.parse(input);
  const ownerId = data.ownerId ?? actor.id;
  if (ownerId !== actor.id && !can(actor, "leads:assign")) {
    throw errors.forbidden("Você não tem permissão para atribuir leads a outros responsáveis.");
  }
  return db.$transaction(async (tx) => {
    await assertCatalogItems(tx, data);
    if (ownerId !== actor.id) await assertActiveUser(tx, actor, ownerId);
    const lead = await tx.lead.create({
      data: { ...data, ownerId, createdById: actor.id, organizationId: actor.organizationId },
      select: { id: true, number: true, name: true },
    });
    await recordAudit(tx, actor, {
      action: "lead.created",
      entityType: "lead",
      entityId: lead.id,
      summary: `Lead ${formatCode("LD", lead.number)} "${lead.name}" cadastrado`,
    });
    await notifyAssignment(tx, actor, ownerId, lead);
    return { id: lead.id };
  });
}

export async function updateLead(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:update");
  const data = leadSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await loadLead(tx, actor, id);
    assertEditable(current);
    const ownerId = data.ownerId ?? current.ownerId ?? actor.id;
    if (ownerId !== current.ownerId) {
      if (!can(actor, "leads:assign")) throw errors.forbidden("Você não tem permissão para trocar o responsável do lead.");
      await assertActiveUser(tx, actor, ownerId);
    }
    await assertCatalogItems(tx, data);
    const next = {
      ...data,
      ownerId,
      // Mudar o status manualmente para fora de "descartado" limpa o motivo do descarte.
      discardReason: data.status === "DISCARDED" ? current.discardReason : null,
    };
    if (data.status === "DISCARDED" && current.status !== "DISCARDED") {
      throw errors.validation({ status: ["Use a ação “Descartar” para informar o motivo."] });
    }
    await tx.lead.update({ where: { id }, data: next });
    const changes = diffChanges(current, next, LEAD_FIELDS);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "lead.updated",
        entityType: "lead",
        entityId: id,
        summary: `Lead "${data.name}" atualizado`,
        changes,
      });
    }
    if (ownerId !== current.ownerId) await notifyAssignment(tx, actor, ownerId, { id, name: data.name });
  });
}

export async function assignLead(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:assign");
  const { ownerId } = assignLeadSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await loadLead(tx, actor, id);
    assertEditable(current);
    if (current.ownerId === ownerId) return;
    await assertActiveUser(tx, actor, ownerId);
    await tx.lead.update({ where: { id }, data: { ownerId } });
    await recordAudit(tx, actor, {
      action: "lead.assigned",
      entityType: "lead",
      entityId: id,
      summary: `Lead "${current.name}" atribuído a outro responsável`,
      changes: { ownerId: { from: current.ownerId, to: ownerId } },
    });
    await notifyAssignment(tx, actor, ownerId, current);
  });
}

export async function discardLead(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:update");
  const { reason } = discardLeadSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await loadLead(tx, actor, id);
    assertEditable(current);
    await tx.lead.update({ where: { id }, data: { status: "DISCARDED", discardReason: reason } });
    await recordAudit(tx, actor, {
      action: "lead.discarded",
      entityType: "lead",
      entityId: id,
      summary: `Lead "${current.name}" descartado`,
      changes: { status: { from: current.status, to: "DISCARDED" }, discardReason: { from: current.discardReason, to: reason } },
    });
  });
}

/** Exclusão lógica. Bloqueada para leads convertidos ou com oportunidades em andamento. */
export async function deleteLead(actor: Actor, id: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:delete");
  await db.$transaction(async (tx) => {
    const current = await loadLead(tx, actor, id);
    if (current.status === "CONVERTED") throw errors.businessRule("Leads convertidos não podem ser excluídos.");
    const openDeals = await tx.deal.count({ where: { leadId: id, status: "OPEN", deletedAt: null } });
    if (openDeals > 0) throw errors.businessRule(`O lead tem ${openDeals} oportunidade(s) em andamento.`);
    await tx.lead.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAudit(tx, actor, {
      action: "lead.deleted",
      entityType: "lead",
      entityId: id,
      summary: `Lead "${current.name}" excluído`,
    });
  });
}

/**
 * Converte o lead em cliente (novo ou existente). As oportunidades já abertas para o lead
 * passam a apontar para o cliente; opcionalmente, uma nova oportunidade é criada.
 */
export async function convertLead(actor: Actor, id: string, input: unknown): Promise<{ clientId: string; dealId: string | null }> {
  const db = scopedDb(actor);
  assertCan(actor, "leads:convert");
  const data = convertLeadSchema.parse(input);
  if (data.mode === "new") assertCan(actor, "clients:create");
  if (data.createDeal) assertCan(actor, "deals:create");

  return db.$transaction(async (tx) => {
    const lead = await loadLead(tx, actor, id);
    if (lead.status === "CONVERTED") throw errors.businessRule("Este lead já foi convertido.");
    if (lead.status === "DISCARDED") throw errors.businessRule("Reabra o lead (altere o status) antes de convertê-lo.");

    let clientId: string;
    if (data.mode === "existing") {
      const existing = await tx.client.findFirst({ where: { id: data.clientId ?? "", deletedAt: null }, select: { id: true } });
      if (!existing) throw errors.validation({ clientId: ["Cliente inválido."] });
      clientId = existing.id;
    } else {
      const created = await createClientRecord(tx, actor, {
        type: data.type,
        name: data.clientName,
        tradeName: data.tradeName,
        document: data.document,
        email: lead.email,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        website: null,
        segmentId: lead.segmentId,
        sourceId: lead.sourceId,
        ownerId: lead.ownerId,
        status: "ACTIVE",
        notes: lead.interest,
      });
      clientId = created.id;
      // Em clientes PJ, a pessoa do lead vira o contato principal.
      if (data.type === "COMPANY") {
        await tx.clientContact.create({
          data: {
            organizationId: actor.organizationId,
            clientId,
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            whatsapp: lead.whatsapp,
            isPrimary: true,
          },
        });
      }
    }

    await tx.deal.updateMany({ where: { leadId: id, deletedAt: null, clientId: null }, data: { clientId } });
    await tx.lead.update({
      where: { id },
      data: { status: "CONVERTED", convertedAt: new Date(), convertedById: actor.id, clientId },
    });

    let dealId: string | null = null;
    if (data.createDeal) {
      const deal = await createDealRecord(tx, actor, {
        title: data.dealTitle,
        clientId,
        leadId: id,
        stageId: data.dealStageId,
        ownerId: lead.ownerId ?? actor.id,
        productInterest: null,
        value: data.dealValue,
        probability: null,
        expectedCloseDate: null,
        description: lead.interest,
      });
      dealId = deal.id;
    }

    await recordAudit(tx, actor, {
      action: "lead.converted",
      entityType: "lead",
      entityId: id,
      summary: `Lead "${lead.name}" convertido em cliente${data.mode === "existing" ? " existente" : ""}`,
      changes: { status: { from: lead.status, to: "CONVERTED" } },
      metadata: { clientId, dealId },
    });
    if (lead.ownerId && lead.ownerId !== actor.id) {
      await notify(tx, {
        userId: lead.ownerId,
        type: "lead.converted",
        title: `Lead convertido: ${lead.name}`,
        link: `/crm/clientes/${clientId}`,
      });
    }
    return { clientId, dealId };
  });
}
