import "server-only";
import { db, type DbClient } from "@/core/database/client";
import { errors } from "@/core/errors/app-error";
import { isWithinScope, type OwnershipScope } from "@/core/permissions/access";

/** Opções de responsável: usuários ativos. */
export async function listOwnerOptions() {
  return db.user.findMany({
    where: { status: "ACTIVE", deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

/**
 * Catálogos ativos para formulários. O item atualmente selecionado é incluído mesmo
 * que tenha sido desativado depois, para não "sumir" do registro durante a edição.
 */
export async function listSourceOptions(selectedId?: string | null) {
  return db.leadSource.findMany({
    where: { OR: [{ active: true }, ...(selectedId ? [{ id: selectedId }] : [])] },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

export async function listSegmentOptions(selectedId?: string | null) {
  return db.segment.findMany({
    where: { OR: [{ active: true }, ...(selectedId ? [{ id: selectedId }] : [])] },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

/** Pipeline padrão com as etapas ativas, na ordem do Kanban. */
export async function getDefaultPipeline(client: DbClient = db) {
  return client.pipeline.findFirst({
    where: { isDefault: true, active: true },
    select: {
      id: true,
      name: true,
      stages: {
        where: { active: true },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, kind: true, probability: true, color: true },
      },
    },
  });
}

export async function assertActiveUser(client: DbClient, userId: string, field = "ownerId"): Promise<void> {
  const exists = await client.user.count({ where: { id: userId, status: "ACTIVE", deletedAt: null } });
  if (!exists) throw errors.validation({ [field]: ["Responsável inválido ou inativo."] });
}

export async function assertCatalogItems(client: DbClient, ids: { sourceId?: string | null; segmentId?: string | null }) {
  if (ids.sourceId && !(await client.leadSource.count({ where: { id: ids.sourceId } }))) {
    throw errors.validation({ sourceId: ["Origem inválida."] });
  }
  if (ids.segmentId && !(await client.segment.count({ where: { id: ids.segmentId } }))) {
    throw errors.validation({ segmentId: ["Segmento inválido."] });
  }
}

/**
 * Registros fora do escopo de propriedade são tratados como inexistentes,
 * para não revelar a existência de dados de outros responsáveis.
 */
export function assertScoped<T extends { ownerId: string | null; createdById: string }>(
  scope: OwnershipScope,
  record: T | null,
  entity: string,
): T {
  if (!record || !isWithinScope(scope, record)) throw errors.notFound(entity);
  return record;
}
