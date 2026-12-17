import "server-only";
import type { Actor } from "@/core/auth/types";
import { scopedDb } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { assertCan, ownershipScope } from "@/core/permissions/access";
import { ownedWhere } from "./scope";

export type RecordTarget = { leadId?: string; clientId?: string; dealId?: string };
export type EntityTarget = { entityType: "lead" | "client" | "deal"; entityId: string };

/**
 * Garante que o ator pode ver o registro do CRM (permissão de leitura + escopo de propriedade).
 * Usado pela API antes de devolver dados vinculados ao registro (atividades, anotações, histórico),
 * o que nas páginas acontecia implicitamente ao carregar o detalhe primeiro.
 */
export async function assertRecordVisible(actor: Actor, target: EntityTarget): Promise<void> {
  const db = scopedDb(actor);
  const { entityType, entityId: id } = target;
  let visible: { id: string } | null;
  if (entityType === "lead") {
    assertCan(actor, "leads:read");
    visible = await db.lead.findFirst({ where: { id, deletedAt: null, ...ownedWhere(ownershipScope(actor, "leads")) }, select: { id: true } });
  } else if (entityType === "deal") {
    assertCan(actor, "deals:read");
    visible = await db.deal.findFirst({ where: { id, deletedAt: null, ...ownedWhere(ownershipScope(actor, "deals")) }, select: { id: true } });
  } else {
    assertCan(actor, "clients:read");
    visible = await db.client.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  }
  if (!visible) throw errors.notFound();
}

/** Converte `{ leadId | clientId | dealId }` (exatamente um) no alvo genérico. */
export function entityTargetOf(target: RecordTarget): EntityTarget {
  const entries = (
    [
      ["lead", target.leadId],
      ["client", target.clientId],
      ["deal", target.dealId],
    ] as const
  ).filter((entry): entry is readonly [EntityTarget["entityType"], string] => Boolean(entry[1]));
  const [entry] = entries;
  if (entries.length !== 1 || !entry) throw errors.validation({}, "Informe exatamente um registro (lead, cliente ou oportunidade).");
  return { entityType: entry[0], entityId: entry[1] };
}
