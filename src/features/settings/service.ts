import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { diffChanges, recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan } from "@/core/permissions/access";
import { COMPANY_PROFILE_SETTING_KEY, readCompanyProfile } from "./company-profile";
import { catalogItemSchema, companyProfileSchema, stageSchema, type CatalogKind } from "./schemas";

/**
 * Configurações administrativas.
 * - Perfil da empresa: `settings:manage`.
 * - Catálogos e etapas do pipeline do CRM: `crm_settings:manage`.
 * Registros em uso nunca são excluídos: são desativados, preservando o histórico.
 */

// -----------------------------------------------------------------------------
// Perfil da empresa
// -----------------------------------------------------------------------------

export async function updateCompanyProfile(actor: Actor, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "settings:manage");
  const data = companyProfileSchema.parse(input);
  await db.$transaction(async (tx) => {
    const before = await readCompanyProfile(tx);
    await tx.systemSetting.upsert({
      where: { key: COMPANY_PROFILE_SETTING_KEY },
      create: { key: COMPANY_PROFILE_SETTING_KEY, value: data, updatedById: actor.id },
      update: { value: data, updatedById: actor.id },
    });
    const changes = diffChanges(before, data);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "settings.company_profile_updated",
        entityType: "setting",
        entityId: COMPANY_PROFILE_SETTING_KEY,
        summary: "Perfil da empresa atualizado",
        changes,
      });
    }
  });
}

// -----------------------------------------------------------------------------
// Catálogos do CRM (origens de lead e segmentos)
// -----------------------------------------------------------------------------

const CATALOG_LABEL: Record<CatalogKind, { entity: string; article: string }> = {
  leadSource: { entity: "lead_source", article: "Origem" },
  segment: { entity: "segment", article: "Segmento" },
};

type CatalogRow = { id: string; name: string; description: string | null; active: boolean; position: number };

/** Acesso tipado às duas tabelas de catálogo, que têm a mesma forma. */
function catalogRepo(client: DbClient, kind: CatalogKind, organizationId: string) {
  if (kind === "leadSource") {
    return {
      findById: (id: string) => client.leadSource.findUnique({ where: { id } }) as Promise<CatalogRow | null>,
      findByName: (name: string) =>
        client.leadSource.findFirst({ where: { name: { equals: name, mode: "insensitive" } }, select: { id: true } }),
      maxPosition: async () => (await client.leadSource.aggregate({ _max: { position: true } }))._max.position ?? -1,
      create: (data: Omit<Prisma.LeadSourceUncheckedCreateInput, "organizationId">) =>
        client.leadSource.create({ data: { ...data, organizationId }, select: { id: true } }),
      update: (id: string, data: Prisma.LeadSourceUpdateInput) => client.leadSource.update({ where: { id }, data }),
      remove: (id: string) => client.leadSource.delete({ where: { id } }),
      usage: async (id: string) =>
        (await client.lead.count({ where: { sourceId: id } })) + (await client.client.count({ where: { sourceId: id } })),
    };
  }
  return {
    findById: (id: string) => client.segment.findUnique({ where: { id } }) as Promise<CatalogRow | null>,
    findByName: (name: string) =>
      client.segment.findFirst({ where: { name: { equals: name, mode: "insensitive" } }, select: { id: true } }),
    maxPosition: async () => (await client.segment.aggregate({ _max: { position: true } }))._max.position ?? -1,
    create: (data: Omit<Prisma.SegmentUncheckedCreateInput, "organizationId">) =>
      client.segment.create({ data: { ...data, organizationId }, select: { id: true } }),
    update: (id: string, data: Prisma.SegmentUpdateInput) => client.segment.update({ where: { id }, data }),
    remove: (id: string) => client.segment.delete({ where: { id } }),
    usage: async (id: string) =>
      (await client.lead.count({ where: { segmentId: id } })) + (await client.client.count({ where: { segmentId: id } })),
  };
}

export async function createCatalogItem(actor: Actor, kind: CatalogKind, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  const data = catalogItemSchema.parse(input);
  const label = CATALOG_LABEL[kind];
  return db.$transaction(async (tx) => {
    const repo = catalogRepo(tx, kind, actor.organizationId);
    if (await repo.findByName(data.name)) throw errors.conflict("Já existe um item com este nome.", { name: ["Nome já utilizado."] });
    const created = await repo.create({ ...data, position: (await repo.maxPosition()) + 1 });
    await recordAudit(tx, actor, {
      action: `${label.entity}.created`,
      entityType: label.entity,
      entityId: created.id,
      summary: `${label.article} "${data.name}" criada`,
    });
    return created;
  });
}

export async function updateCatalogItem(actor: Actor, kind: CatalogKind, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  const data = catalogItemSchema.parse(input);
  const label = CATALOG_LABEL[kind];
  await db.$transaction(async (tx) => {
    const repo = catalogRepo(tx, kind, actor.organizationId);
    const current = await repo.findById(id);
    if (!current) throw errors.notFound(label.article);
    const sameName = await repo.findByName(data.name);
    if (sameName && sameName.id !== id) throw errors.conflict("Já existe um item com este nome.", { name: ["Nome já utilizado."] });
    await repo.update(id, data);
    const changes = diffChanges(current, data, ["name", "description", "active"]);
    if (changes) {
      await recordAudit(tx, actor, {
        action: `${label.entity}.updated`,
        entityType: label.entity,
        entityId: id,
        summary: `${label.article} "${data.name}" atualizada`,
        changes,
      });
    }
  });
}

export async function deleteCatalogItem(actor: Actor, kind: CatalogKind, id: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  const label = CATALOG_LABEL[kind];
  await db.$transaction(async (tx) => {
    const repo = catalogRepo(tx, kind, actor.organizationId);
    const current = await repo.findById(id);
    if (!current) throw errors.notFound(label.article);
    const usage = await repo.usage(id);
    if (usage > 0) {
      throw errors.businessRule(`Este item está vinculado a ${usage} registro(s). Desative-o em vez de excluir.`);
    }
    await repo.remove(id);
    await recordAudit(tx, actor, {
      action: `${label.entity}.deleted`,
      entityType: label.entity,
      entityId: id,
      summary: `${label.article} "${current.name}" excluída`,
    });
  });
}

// -----------------------------------------------------------------------------
// Etapas do pipeline
// -----------------------------------------------------------------------------

/**
 * Um pipeline precisa manter, entre as etapas ativas, ao menos uma em andamento,
 * uma de ganho e uma de perda — sem elas o Kanban não consegue concluir oportunidades.
 */
async function assertPipelineIntegrity(client: DbClient, pipelineId: string): Promise<void> {
  const stages = await client.pipelineStage.findMany({ where: { pipelineId, active: true }, select: { kind: true } });
  const kinds = new Set(stages.map((stage) => stage.kind));
  const missing = [
    !kinds.has("OPEN") ? "em andamento" : null,
    !kinds.has("WON") ? "de ganho" : null,
    !kinds.has("LOST") ? "de perda" : null,
  ].filter(Boolean);
  if (missing.length > 0) {
    throw errors.businessRule(`O pipeline precisa de ao menos uma etapa ativa ${missing.join(", ")}.`);
  }
}

async function findStage(client: DbClient, stageId: string) {
  const stage = await client.pipelineStage.findUnique({ where: { id: stageId } });
  if (!stage) throw errors.notFound("Etapa", true);
  return stage;
}

export async function createStage(actor: Actor, pipelineId: string, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  const data = stageSchema.parse(input);
  return db.$transaction(async (tx) => {
    const pipeline = await tx.pipeline.findUnique({ where: { id: pipelineId }, select: { id: true } });
    if (!pipeline) throw errors.notFound("Pipeline");
    const duplicate = await tx.pipelineStage.findFirst({
      where: { pipelineId, name: { equals: data.name, mode: "insensitive" } },
      select: { id: true },
    });
    if (duplicate) throw errors.conflict("Já existe uma etapa com este nome.", { name: ["Nome já utilizado."] });
    const last = await tx.pipelineStage.aggregate({ where: { pipelineId }, _max: { position: true } });
    const stage = await tx.pipelineStage.create({
      data: { ...data, pipelineId, position: (last._max.position ?? -1) + 1, organizationId: actor.organizationId },
      select: { id: true },
    });
    await recordAudit(tx, actor, {
      action: "pipeline_stage.created",
      entityType: "pipeline_stage",
      entityId: stage.id,
      summary: `Etapa "${data.name}" criada`,
      metadata: { pipelineId },
    });
    return stage;
  });
}

export async function updateStage(actor: Actor, stageId: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  const data = stageSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await findStage(tx, stageId);
    const duplicate = await tx.pipelineStage.findFirst({
      where: { pipelineId: current.pipelineId, id: { not: stageId }, name: { equals: data.name, mode: "insensitive" } },
      select: { id: true },
    });
    if (duplicate) throw errors.conflict("Já existe uma etapa com este nome.", { name: ["Nome já utilizado."] });

    const dealCount = await tx.deal.count({ where: { stageId, deletedAt: null } });
    if (data.kind !== current.kind && dealCount > 0) {
      throw errors.businessRule(
        `O tipo da etapa não pode mudar enquanto houver ${dealCount} oportunidade(s) nela. Mova-as para outra etapa antes.`,
      );
    }
    if (!data.active && current.active && dealCount > 0) {
      throw errors.businessRule(`Há ${dealCount} oportunidade(s) nesta etapa. Mova-as antes de desativá-la.`);
    }

    await tx.pipelineStage.update({ where: { id: stageId }, data });
    await assertPipelineIntegrity(tx, current.pipelineId);
    const changes = diffChanges(current, data, ["name", "kind", "probability", "color", "active"]);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "pipeline_stage.updated",
        entityType: "pipeline_stage",
        entityId: stageId,
        summary: `Etapa "${data.name}" atualizada`,
        changes,
      });
    }
  });
}

/** Troca a etapa de posição com a vizinha (acima ou abaixo). */
export async function moveStage(actor: Actor, stageId: string, direction: "up" | "down"): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  await db.$transaction(async (tx) => {
    const current = await findStage(tx, stageId);
    const stages = await tx.pipelineStage.findMany({
      where: { pipelineId: current.pipelineId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    const index = stages.findIndex((stage) => stage.id === stageId);
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= stages.length) return;
    const ids = stages.map((stage) => stage.id);
    ids.splice(index, 1);
    ids.splice(target, 0, stageId);
    // Renumera todas as posições para eliminar empates herdados.
    for (const [position, id] of ids.entries()) {
      await tx.pipelineStage.update({ where: { id }, data: { position } });
    }
    await recordAudit(tx, actor, {
      action: "pipeline_stage.reordered",
      entityType: "pipeline_stage",
      entityId: stageId,
      summary: `Etapa "${current.name}" movida para ${direction === "up" ? "cima" : "baixo"}`,
    });
  });
}

export async function deleteStage(actor: Actor, stageId: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "crm_settings:manage");
  await db.$transaction(async (tx) => {
    const current = await findStage(tx, stageId);
    const [deals, history] = await Promise.all([
      tx.deal.count({ where: { stageId } }),
      tx.dealStageChange.count({ where: { OR: [{ fromStageId: stageId }, { toStageId: stageId }] } }),
    ]);
    if (deals > 0 || history > 0) {
      throw errors.businessRule("Esta etapa já foi usada por oportunidades. Desative-a para preservar o histórico.");
    }
    await tx.pipelineStage.delete({ where: { id: stageId } });
    await assertPipelineIntegrity(tx, current.pipelineId);
    await recordAudit(tx, actor, {
      action: "pipeline_stage.deleted",
      entityType: "pipeline_stage",
      entityId: stageId,
      summary: `Etapa "${current.name}" excluída`,
    });
  });
}
