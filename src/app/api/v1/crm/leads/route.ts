import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { createLead } from "@/features/crm/leads/service";
import { listLeads } from "@/features/crm/leads/queries";
import { LEAD_STATUS } from "@/features/crm/shared/labels";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

const STATUS_KEYS = Object.keys(LEAD_STATUS) as (keyof typeof LEAD_STATUS)[];

/** Lista paginada de leads no escopo do usuário. Filtros: q, status, ownerId, sourceId, page. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("leads:read");
    const params = queryOf(request);
    return listLeads(user, {
      q: stringParam(params, "q"),
      status: enumParam(params, "status", STATUS_KEYS),
      ownerId: uuidParam(params, "ownerId"),
      sourceId: uuidParam(params, "sourceId"),
      page: pageParam(params, "page"),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createLead(await requireApiUser(), await readJson(request)), { status: 201 });
}
