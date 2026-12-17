import "server-only";
import { diffChanges, recordAudit } from "@/core/audit/audit.service";
import type { Actor } from "@/core/auth/types";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan, can, isWithinScope, ownershipScope } from "@/core/permissions/access";
import { notify } from "@/features/notifications/service";
import { assertActiveUser } from "../shared/lookups";
import { activityCreateSchema, activityStatusSchema, activityUpdateSchema, noteSchema } from "./schemas";

/**
 * Atividades (ligações, reuniões, tarefas…) e anotações.
 * Sem `activities:view_all`, o usuário só acessa atividades sob sua responsabilidade ou criadas por ele.
 * Vínculos com lead/oportunidade respeitam o escopo de propriedade desses registros.
 */

const ACTIVITY_FIELDS = ["type", "subject", "description", "dueAt", "ownerId"] as const;

type Links = { leadId?: string | null; clientId?: string | null; dealId?: string | null };

/** Verifica se os registros vinculados existem e estão visíveis para o ator. */
async function assertLinks(tx: DbClient, actor: Actor, links: Links): Promise<void> {
  if (links.leadId) {
    const lead = await tx.lead.findFirst({ where: { id: links.leadId, deletedAt: null }, select: { ownerId: true, createdById: true } });
    if (!lead || !isWithinScope(ownershipScope(actor, "leads"), lead)) throw errors.validation({ leadId: ["Lead inválido."] });
  }
  if (links.dealId) {
    const deal = await tx.deal.findFirst({ where: { id: links.dealId, deletedAt: null }, select: { ownerId: true, createdById: true } });
    if (!deal || !isWithinScope(ownershipScope(actor, "deals"), deal)) throw errors.validation({ dealId: ["Oportunidade inválida."] });
  }
  if (links.clientId) {
    const exists = await tx.client.count({ where: { id: links.clientId, deletedAt: null } });
    if (!exists) throw errors.validation({ clientId: ["Cliente inválido."] });
  }
}

/** Vínculos da atividade gravados na auditoria, para compor o histórico de cada registro. */
const linkMetadata = (activity: { leadId: string | null; clientId: string | null; dealId: string | null }) => ({
  leadId: activity.leadId,
  clientId: activity.clientId,
  dealId: activity.dealId,
});

async function loadActivity(tx: DbClient, actor: Actor, id: string) {
  const activity = await tx.activity.findUnique({ where: { id } });
  if (!activity || !isWithinScope(ownershipScope(actor, "activities"), activity)) throw errors.notFound("Atividade", true);
  return activity;
}

function resolveOwner(actor: Actor, requested: string | null, current: string | null = null): string {
  const owner = requested ?? current ?? actor.id;
  if (owner !== actor.id && owner !== current && !can(actor, "activities:view_all")) {
    throw errors.forbidden("Somente gestores podem atribuir atividades a outros usuários.");
  }
  return owner;
}

async function notifyOwner(tx: DbClient, actor: Actor, ownerId: string, activity: { id: string; subject: string }) {
  if (ownerId === actor.id) return;
  await notify(tx, {
    userId: ownerId,
    type: "activity.assigned",
    title: `Nova atividade para você: ${activity.subject}`,
    link: `/crm/atividades?atividade=${activity.id}`,
  });
}

export async function createActivity(actor: Actor, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "activities:create");
  const data = activityCreateSchema.parse(input);
  const ownerId = resolveOwner(actor, data.ownerId);
  return db.$transaction(async (tx) => {
    if (ownerId !== actor.id) await assertActiveUser(tx, actor, ownerId);
    await assertLinks(tx, actor, data);
    const activity = await tx.activity.create({
      data: { ...data, ownerId, createdById: actor.id, organizationId: actor.organizationId },
      select: { id: true, subject: true },
    });
    await recordAudit(tx, actor, {
      action: "activity.created",
      entityType: "activity",
      entityId: activity.id,
      summary: `Atividade "${data.subject}" registrada`,
      metadata: linkMetadata(data),
    });
    await notifyOwner(tx, actor, ownerId, activity);
    return { id: activity.id };
  });
}

export async function updateActivity(actor: Actor, id: string, input: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "activities:update");
  const data = activityUpdateSchema.parse(input);
  await db.$transaction(async (tx) => {
    const current = await loadActivity(tx, actor, id);
    const ownerId = resolveOwner(actor, data.ownerId, current.ownerId);
    if (ownerId !== current.ownerId) await assertActiveUser(tx, actor, ownerId);
    const next = { ...data, ownerId };
    await tx.activity.update({ where: { id }, data: next });
    const changes = diffChanges(current, next, ACTIVITY_FIELDS);
    if (changes) {
      await recordAudit(tx, actor, {
        action: "activity.updated",
        entityType: "activity",
        entityId: id,
        summary: `Atividade "${data.subject}" atualizada`,
        changes,
        metadata: linkMetadata(current),
      });
    }
    if (ownerId !== current.ownerId) await notifyOwner(tx, actor, ownerId, { id, subject: data.subject });
  });
}

export async function setActivityStatus(actor: Actor, id: string, status: unknown): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "activities:update");
  const next = activityStatusSchema.parse(status);
  await db.$transaction(async (tx) => {
    const current = await loadActivity(tx, actor, id);
    if (current.status === next) return;
    await tx.activity.update({
      where: { id },
      data: { status: next, completedAt: next === "DONE" ? new Date() : null },
    });
    await recordAudit(tx, actor, {
      action: next === "DONE" ? "activity.completed" : next === "CANCELED" ? "activity.canceled" : "activity.reopened",
      entityType: "activity",
      entityId: id,
      summary: `Atividade "${current.subject}" ${next === "DONE" ? "concluída" : next === "CANCELED" ? "cancelada" : "reaberta"}`,
      changes: { status: { from: current.status, to: next } },
      metadata: linkMetadata(current),
    });
  });
}

export async function deleteActivity(actor: Actor, id: string): Promise<void> {
  const db = scopedDb(actor);
  assertCan(actor, "activities:delete");
  await db.$transaction(async (tx) => {
    const current = await loadActivity(tx, actor, id);
    await tx.activity.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: "activity.deleted",
      entityType: "activity",
      entityId: id,
      summary: `Atividade "${current.subject}" excluída`,
      metadata: linkMetadata(current),
    });
  });
}

// -----------------------------------------------------------------------------
// Anotações
// -----------------------------------------------------------------------------

export async function createNote(actor: Actor, input: unknown): Promise<{ id: string }> {
  const db = scopedDb(actor);
  assertCan(actor, "activities:create");
  const data = noteSchema.parse(input);
  return db.$transaction(async (tx) => {
    await assertLinks(tx, actor, data);
    const note = await tx.note.create({ data: { ...data, authorId: actor.id, organizationId: actor.organizationId }, select: { id: true } });
    await recordAudit(tx, actor, {
      action: "note.created",
      entityType: "note",
      entityId: note.id,
      summary: "Anotação registrada",
      metadata: { leadId: data.leadId, clientId: data.clientId, dealId: data.dealId },
    });
    return note;
  });
}

/** O autor pode remover a própria anotação; demais usuários precisam de `activities:delete`. */
export async function deleteNote(actor: Actor, id: string): Promise<void> {
  const db = scopedDb(actor);
  await db.$transaction(async (tx) => {
    const note = await tx.note.findUnique({ where: { id } });
    if (!note) throw errors.notFound("Anotação", true);
    if (note.authorId !== actor.id) assertCan(actor, "activities:delete");
    await assertLinks(tx, actor, note);
    await tx.note.delete({ where: { id } });
    await recordAudit(tx, actor, {
      action: "note.deleted",
      entityType: "note",
      entityId: id,
      summary: "Anotação excluída",
      metadata: { leadId: note.leadId, clientId: note.clientId, dealId: note.dealId },
    });
  });
}
