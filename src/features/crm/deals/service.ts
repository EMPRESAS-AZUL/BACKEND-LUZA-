import "server-only";
import { diffChanges, recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan, can, isWithinScope, ownershipScope } from "@/core/permissions/access";
import { notify } from "@/features/notifications/service";
import { formatCode } from "@/lib/format";
import { assertActiveUser, assertScoped, getDefaultPipeline } from "../shared/lookups";
import { dealCreateSchema, dealUpdateSchema, moveDealSchema, type DealCreateData } from "./schemas";

/**
 * Oportunidades e pipeline.
 * - O status acompanha o tipo da etapa: etapas "ganho"/"perdido" concluem a oportunidade.
 * - Toda mudança de etapa gera um registro em `deal_stage_changes` (histórico) e auditoria.
 * - Sem `deals:view_all`, o usuário só acessa oportunidades sob sua responsabilidade ou criadas por ele,
 *   e só pode atribuí-las a si mesmo.
 */

const DEAL_FIELDS = ["title", "ownerId", "productInterest", "value", "probability", "expectedCloseDate", "description"] as const;

/** Vínculos gravados na auditoria para que o evento apareça no histórico do cliente e do lead. */
const dealMetadata = (deal: { clientId: string | null; leadId: string | null }) => ({ clientId: deal.clientId, leadId: deal.leadId });

export const dealLink = (id: string) => `/crm/oportunidades/${id}`;

function resolveOwner(actor: Actor, requested: string | null, current: string | null = null): string {
  const owner = requested ?? current ?? actor.id;
  if (owner !== actor.id && owner !== current && !can(actor, "deals:view_all")) {
    throw errors.forbidden("Somente gestores podem atribuir oportunidades a outros responsáveis.");
  }
  return owner;
}

async function loadDeal(tx: DbClient, actor: Actor, id: string) {
  const deal = await tx.deal.findFirst({
    where: { id, deletedAt: null },
    include: { stage: { select: { id: true, name: true, kind: true, probability: true } } },
  });
  return assertScoped(ownershipScope(actor, "deals"), deal, "Oportunidade");
}

/** Garante cliente/lead válidos e visíveis; lead convertido passa a apontar para o cliente. */
async function resolveLinks(tx: DbClient, actor: Actor, data: Pick<DealCreateData, "clientId" | "leadId">) {
  let clientId = data.clientId;
  const leadId = data.leadId;
  if (clientId) {
    const exists = await tx.client.count({ where: { id: clientId, deletedAt: null } });
    if (!exists) throw errors.validation({ clientId: ["Cliente inválido."] });
  }
  if (leadId) {
    const lead = await tx.lead.findFirst({
      where: { id: leadId, deletedAt: null },
      select: { ownerId: true, createdById: true, status: true, clientId: true },
    });
    if (!lead || !isWithinScope(ownershipScope(actor, "leads"), lead)) throw errors.validation({ leadId: ["Lead inválido."] });
    if (lead.status === "DISCARDED") throw errors.validation({ leadId: ["Lead descartado não pode receber oportunidades."] });
    if (lead.status === "CONVERTED" && lead.clientId && !clientId) clientId = lead.clientId;
  }
  return { clientId, leadId };
}

async function nextPosition(tx: DbClient, stageId: string): Promise<number> {
  const last = await tx.deal.aggregate({ where: { stageId, deletedAt: null }, _max: { position: true } });
  return (last._max.position ?? -1) + 1;
}

/** Inserção dentro de uma transação existente (usada também na conversão de leads). */
export async function createDealRecord(tx: DbClient, actor: Actor, data: DealCreateData): Promise<{ id: string; number: number }> {
  const pipeline = await getDefaultPipeline(tx);
  if (!pipeline) throw errors.businessRule("Nenhum pipeline padrão ativo. Configure as etapas em Configurações › CRM.");
  const stage = data.stageId ? pipeline.stages.find((item) => item.id === data.stageId) : pipeline.stages.find((item) => item.kind === "OPEN");
  if (!stage) throw errors.validation({ stageId: ["Etapa inválida."] });
  if (stage.kind !== "OPEN") throw errors.validation({ stageId: ["A oportunidade deve começar em uma etapa em andamento."] });

  const ownerId = resolveOwner(actor, data.ownerId);
  if (ownerId !== actor.id) await assertActiveUser(tx, actor, ownerId);
  const links = await resolveLinks(tx, actor, data);

  const deal = await tx.deal.create({
    data: {
      organizationId: actor.organizationId,
      title: data.title,
      pipelineId: pipeline.id,
      stageId: stage.id,
      clientId: links.clientId,
      leadId: links.leadId,
      ownerId,
      productInterest: data.productInterest,
      value: data.value,
      probability: data.probability ?? stage.probability,
      expectedCloseDate: data.expectedCloseDate,
      description: data.description,
      position: await nextPosition(tx, stage.id),
      createdById: actor.id,
    },
    select: { id: true, number: true },
  });
  await tx.dealStageChange.create({
    data: { dealId: deal.id, fromStageId: null, toStageId: stage.id, changedById: actor.id, organizationId: actor.organizationId },
  });
  await recordAudit(tx, actor, {
    action: "deal.created",
    entityType: "deal",
    entityId: deal.id,
    summary: `Oportunidade ${formatCode("OP", deal.number)} "${data.title}" criada em ${stage.name}`,
    metadata: dealMetadata(links),
  });
  if (ownerId !== actor.id) {
    await notify(tx, {
      userId: ownerId,
      type: "deal.assigned",
      title: `Nova oportunidade sob sua responsabilidade: ${data.title}`,
      link: dealLink(deal.id),
    });
  }
  return deal;
}

export async function createDeal(actor: Actor, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "deals:create");
  const data = dealCreateSchema.parse(input);
  return db.$transaction((tx) => createDealRecord(tx, actor, data));
}

export async function updateDeal(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "deals:update");
  const data = dealUpdateSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await loadDeal(tx, actor, id);
    const ownerId = resolveOwner(actor, data.ownerId, current.ownerId);
    if (ownerId !== current.ownerId) await assertActiveUser(tx, actor, ownerId);
    const next = { ...data, ownerId, probability: data.probability ?? current.stage.probability };
    await tx.deal.update({ where: { id }, data: next });
    const changes = diffChanges({ ...current, value: Number(current.value) }, next, DEAL_FIELDS);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "deal.updated",
        entityType: "deal",
        entityId: id,
        summary: `Oportunidade "${data.title}" atualizada`,
        changes,
        metadata: dealMetadata(current),
      });
    }
    if (ownerId !== current.ownerId && ownerId !== actor.id) {
      await notify(tx, {
        userId: ownerId,
        type: "deal.assigned",
        title: `Oportunidade atribuída a você: ${data.title}`,
        link: dealLink(id),
      });
    }
  });
}

/**
 * Move a oportunidade no Kanban (troca de etapa e/ou reordenação na coluna).
 * Retorna se houve mudança de etapa.
 */
export async function moveDeal(actor: Actor, id: string, input: unknown): Promise<{ stageChanged: boolean }> {
  const db = scopedDb(actor);
  assertCan(actor, "deals:update");
  const data = moveDealSchema.parse(input);
  return db.$transaction(async (tx) => {
    const deal = await loadDeal(tx, actor, id);
    const stage = await tx.pipelineStage.findFirst({
      where: { id: data.stageId, pipelineId: deal.pipelineId, active: true },
      select: { id: true, name: true, kind: true, probability: true },
    });
    if (!stage) throw errors.validation({ stageId: ["Etapa inválida."] });

    const neighborIds = [data.afterId, data.beforeId].filter((value): value is string => Boolean(value) && value !== id);
    const neighbors = neighborIds.length
      ? await tx.deal.findMany({ where: { id: { in: neighborIds }, stageId: stage.id, deletedAt: null }, select: { id: true, position: true } })
      : [];
    const after = neighbors.find((item) => item.id === data.afterId);
    const before = neighbors.find((item) => item.id === data.beforeId);
    const position =
      after && before
        ? (after.position + before.position) / 2
        : after
          ? after.position + 1
          : before
            ? before.position - 1
            : await nextPosition(tx, stage.id);

    if (stage.id === deal.stageId) {
      await tx.deal.update({ where: { id }, data: { position } });
      return { stageChanged: false };
    }

    if (stage.kind === "LOST" && !data.lostReason) {
      throw errors.validation({ lostReason: ["Informe o motivo da perda."] }, "Informe o motivo da perda.");
    }
    const now = new Date();
    await tx.deal.update({
      where: { id },
      data: {
        stageId: stage.id,
        status: stage.kind,
        probability: stage.probability,
        stageEnteredAt: now,
        closedAt: stage.kind === "OPEN" ? null : now,
        lostReason: stage.kind === "LOST" ? data.lostReason : null,
        position,
      },
    });
    await tx.dealStageChange.create({
      data: { dealId: id, fromStageId: deal.stageId, toStageId: stage.id, changedById: actor.id, organizationId: actor.organizationId },
    });
    await recordAudit(tx, actor, {
      action: "deal.stage_changed",
      entityType: "deal",
      entityId: id,
      summary: `"${deal.title}" movida de ${deal.stage.name} para ${stage.name}`,
      metadata: dealMetadata(deal),
      changes: {
        stage: { from: deal.stage.name, to: stage.name },
        ...(deal.status !== stage.kind ? { status: { from: deal.status, to: stage.kind } } : {}),
        ...(stage.kind === "LOST" ? { lostReason: { from: deal.lostReason, to: data.lostReason } } : {}),
      },
    });
    if (deal.ownerId && deal.ownerId !== actor.id) {
      await notify(tx, {
        userId: deal.ownerId,
        type: "deal.stage_changed",
        title: `"${deal.title}" foi movida para ${stage.name}`,
        link: dealLink(id),
      });
    }
    return { stageChanged: true };
  });
}

export async function deleteDeal(actor: Actor, id: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "deals:delete");
  await db.$transaction(async (tx) => {
    const current = await loadDeal(tx, actor, id);
    await tx.deal.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAudit(tx, actor, {
      action: "deal.deleted",
      entityType: "deal",
      entityId: id,
      summary: `Oportunidade "${current.title}" excluída`,
      metadata: dealMetadata(current),
    });
  });
}
