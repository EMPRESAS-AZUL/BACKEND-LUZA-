import { apiHandler, queryOf, readJson, requireApiPermission, requireApiUser } from "@/core/api/route";
import { listClients } from "@/features/crm/clients/queries";
import { createClient } from "@/features/crm/clients/service";
import { enumParam, pageParam, stringParam, uuidParam } from "@/lib/search-params";

/** Lista paginada de clientes. Filtros: q, type, status, segmentId, page. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiPermission("clients:read");
    const params = queryOf(request);
    return listClients(user, {
      q: stringParam(params, "q"),
      type: enumParam(params, "type", ["INDIVIDUAL", "COMPANY"] as const),
      status: enumParam(params, "status", ["ACTIVE", "INACTIVE"] as const),
      segmentId: uuidParam(params, "segmentId"),
      page: pageParam(params, "page"),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => createClient(await requireApiUser(), await readJson(request)), { status: 201 });
}
