import { apiHandler, queryOf, requireApiAnyPermission } from "@/core/api/route";
import { listSegmentOptions } from "@/features/crm/shared/lookups";
import { uuidParam } from "@/lib/search-params";

/** Catálogo ativo para formulários e filtros; `selectedId` mantém o item atual mesmo se desativado. */
export async function GET(request: Request) {
  return apiHandler(async () => {
    const user = await requireApiAnyPermission(["leads:read", "leads:create", "clients:read", "clients:create"]);
    return listSegmentOptions(user, uuidParam(queryOf(request), "selectedId"));
  });
}
