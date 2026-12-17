import { apiHandler, requireApiAnyPermission } from "@/core/api/route";
import { getDefaultPipelineOf } from "@/features/crm/shared/lookups";

/** Pipeline padrão com as etapas ativas (null quando não há). */
export async function GET() {
  return apiHandler(async () => getDefaultPipelineOf(await requireApiAnyPermission(["deals:read", "deals:create", "leads:convert"])));
}
