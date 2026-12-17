import { z } from "zod";
import { apiHandler, queryOf, requireApiPermission } from "@/core/api/route";
import { listAuditLogs } from "@/features/settings/queries";
import { pageParam, stringParam, uuidParam } from "@/lib/search-params";

const sinceDays = z.coerce.number().int().min(1).max(366).optional().catch(undefined);

/** Trilha de auditoria. Filtros: `entityType`, `actorId`, `q` (ação), `sinceDays`, `page`. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    await requireApiPermission("audit:read");
    const query = queryOf(request);
    return listAuditLogs({
      entityType: stringParam(query, "entityType"),
      actorId: uuidParam(query, "actorId"),
      action: stringParam(query, "q"),
      sinceDays: sinceDays.parse(query.sinceDays),
      page: pageParam(query, "page"),
    });
  });
}
