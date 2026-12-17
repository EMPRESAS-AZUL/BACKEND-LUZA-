import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { ownershipScope } from "@/core/permissions/access";
import { ACTIVITY_VIEWS, listActivities } from "@/features/crm/activities/queries";
import { ACTIVITY_TYPES } from "@/features/crm/activities/schemas";
import { createActivity } from "@/features/crm/activities/service";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

/** Lista paginada de atividades. Filtros: view, type, ownerId, q, page. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("activities:read");
    const params = queryOf(request);
    const seesAll = ownershipScope(user, "activities") === null;
    return listActivities(user, {
      view: enumParam(params, "view", ACTIVITY_VIEWS) ?? "pendentes",
      type: enumParam(params, "type", ACTIVITY_TYPES),
      ownerId: seesAll ? uuidParam(params, "ownerId") : undefined,
      q: stringParam(params, "q"),
      page: pageParam(params, "page"),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createActivity(await requireApiUser(), await readJson(request)), { status: 201 });
}
