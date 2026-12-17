import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listOpenDealOptions } from "@/features/crm/deals/queries";

/** Oportunidades em andamento para vincular atividades. */
export async function GET() {
  return apiHandler(async () => listOpenDealOptions(await requireApiPermission("deals:read")));
}
