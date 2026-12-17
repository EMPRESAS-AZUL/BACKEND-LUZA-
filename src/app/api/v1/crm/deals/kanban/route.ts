import { apiHandler, queryOf, requireApiPermission } from "@/core/api/route";
import { ownershipScope } from "@/core/permissions/access";
import { CLOSED_COLUMN_DAYS, getKanban } from "@/features/crm/deals/queries";
import { stringParam, uuidParam } from "@/lib/search-params";

/** Pipeline padrão em colunas (null quando a empresa não tem pipeline ativo). Filtros: q, ownerId. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("deals:read");
    const params = queryOf(request);
    const seesAll = ownershipScope(user, "deals") === null;
    const kanban = await getKanban(user, { q: stringParam(params, "q"), ownerId: seesAll ? uuidParam(params, "ownerId") : undefined });
    return kanban ? { ...kanban, closedColumnDays: CLOSED_COLUMN_DAYS } : null;
  });
}
