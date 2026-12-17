import "server-only";
import type { DbClient } from "@/core/database/client";
import { scopedDb, type TenantScope } from "@/core/database/tenant";
import { errors } from "@/core/errors/app-error";
import { isWithinScope, type OwnershipScope } from "@/core/permissions/access";

/** Opções de responsável: usuários ativos da mesma empresa. */
export async function listOwnerOptions(scope: TenantScope) {
  return scopedDb(scope).user.findMany({
    where: { organizationId: scope.organizationId, status: "ACTIVE", deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

/**
 * Catálogos ativos para formulários. O item atualmente selecionado é incluído mesmo
 * que tenha sido desativado depois, para não "sumir" do registro durante a edição.
 */
export async function listSourceOptions(scope: TenantScope, selectedId?: string | null) {
  return scopedDb(scope).leadSource.findMany({
    where: { OR: [{ active: true }, ...(selectedId ? [{ id: selectedId }] : [])] },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

export async function listSegmentOptions(scope: TenantScope, selectedId?: string | null) {
  return scopedDb(scope).segment.findMany({
    where: { OR: [{ active: true }, ...(selectedId ? [{ id: selectedId }] : [])] },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

/** Pipeline padrão com as etapas ativas, na ordem do Kanban. */
export async function getDefaultPipeline(client: DbClient) {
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

/** Responsável precisa ser usuário ativo da MESMA empresa do ator. */
/** Pipeline padrão da empresa do escopo. */
export async function getDefaultPipelineOf(scope: TenantScope) {
  return getDefaultPipeline(scopedDb(scope));
}

export async function assertActiveUser(
  client: DbClient,
  scope: TenantScope,
  userId: string,
  field = "ownerId",
): Promise<void> {
  const exists = await client.user.count({
    where: { id: userId, organizationId: scope.organizationId, status: "ACTIVE", deletedAt: null },
  });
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
