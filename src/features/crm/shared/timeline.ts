import "server-only";
import type { DbClient } from "@/core/database/client";
import { scopedDb } from "@/core/database/tenant";
import type { Actor } from "@/core/auth/types";
import { ownershipScope, type OwnedResource, type OwnershipScope } from "@/core/permissions/access";
import { ownedWhere } from "./scope";

type TimelineTarget = { entityType: "lead" | "client" | "deal"; entityId: string };

const METADATA_KEY: Record<TimelineTarget["entityType"], string> = {
  lead: "leadId",
  client: "clientId",
  deal: "dealId",
};

/** Tipos de evento cuja entidade tem escopo de propriedade (dono/criador). */
const SCOPED_ENTITY: Record<string, OwnedResource | undefined> = {
  lead: "leads",
  deal: "deals",
  activity: "activities",
};

/**
 * Ids, entre os informados, que o usuário pode ver dentro do escopo de propriedade.
 * Registros excluídos não são encontrados e, por isso, ficam ocultos para quem tem escopo restrito.
 */
async function visibleIds(db: DbClient, resource: OwnedResource, ids: string[], scope: OwnershipScope): Promise<Set<string>> {
  const where = { id: { in: ids }, ...ownedWhere(scope) };
  const select = { id: true } as const;
  const rows =
    resource === "leads"
      ? await db.lead.findMany({ where, select })
      : resource === "deals"
        ? await db.deal.findMany({ where, select })
        : await db.activity.findMany({ where, select });
  return new Set(rows.map((row) => row.id));
}

/**
 * Linha do tempo de um registro do CRM, montada a partir da trilha de auditoria:
 * eventos do próprio registro e de itens vinculados (atividades, anotações, contatos…).
 *
 * Eventos de leads, oportunidades e atividades vinculados ao registro só aparecem se o
 * usuário puder ver essas entidades — um cliente é visível para toda a empresa, mas as
 * oportunidades de outro vendedor ligadas a ele não são.
 */
export async function listEntityTimeline(actor: Actor, target: TimelineTarget, limit = 50) {
  const db = scopedDb(actor);
  const { entityType, entityId } = target;
  const rows = await db.auditLog.findMany({
    where: {
      OR: [{ entityType, entityId }, { metadata: { path: [METADATA_KEY[entityType]], equals: entityId } }],
    },
    orderBy: { createdAt: "desc" },
    // Busca uma margem extra porque parte dos eventos pode ser filtrada pelo escopo.
    take: limit * 3,
    select: {
      id: true,
      action: true,
      summary: true,
      createdAt: true,
      entityType: true,
      entityId: true,
      actor: { select: { name: true } },
    },
  });

  const candidates = new Map<OwnedResource, Set<string>>();
  for (const row of rows) {
    const resource = SCOPED_ENTITY[row.entityType];
    if (!resource || !row.entityId) continue;
    if (row.entityType === entityType && row.entityId === entityId) continue;
    if (ownershipScope(actor, resource) === null) continue;
    const set = candidates.get(resource) ?? new Set<string>();
    set.add(row.entityId);
    candidates.set(resource, set);
  }

  const allowed = new Map<OwnedResource, Set<string>>();
  await Promise.all(
    [...candidates].map(async ([resource, ids]) => {
      allowed.set(resource, await visibleIds(db, resource, [...ids], ownershipScope(actor, resource)));
    }),
  );

  return rows
    .filter((row) => {
      const resource = SCOPED_ENTITY[row.entityType];
      if (!resource || !row.entityId || !candidates.get(resource)?.has(row.entityId)) return true;
      return allowed.get(resource)?.has(row.entityId) ?? false;
    })
    .slice(0, limit)
    .map((row) => ({
      id: row.id.toString(),
      action: row.action,
      summary: row.summary,
      createdAt: row.createdAt,
      actor: row.actor,
    }));
}

export type TimelineEvent = Awaited<ReturnType<typeof listEntityTimeline>>[number];
