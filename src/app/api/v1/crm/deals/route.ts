import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { ownershipScope } from "@/core/permissions/access";
import { listDeals } from "@/features/crm/deals/queries";
import { createDeal } from "@/features/crm/deals/service";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

/** Lista paginada de oportunidades com o valor total filtrado. Filtros: q, status, stageId, ownerId, page. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("deals:read");
    const params = queryOf(request);
    const seesAll = ownershipScope(user, "deals") === null;
    return listDeals(user, {
      q: stringParam(params, "q"),
      status: enumParam(params, "status", ["OPEN", "WON", "LOST"] as const),
      stageId: uuidParam(params, "stageId"),
      ownerId: seesAll ? uuidParam(params, "ownerId") : undefined,
      page: pageParam(params, "page"),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createDeal(await requireApiUser(), await readJson(request)), { status: 201 });
}
