import { apiHandler, requireApiAnyPermission } from "@/core/api/route";
import { listOpenLeadOptions } from "@/features/crm/leads/queries";

/** Leads em aberto para vincular oportunidades e atividades. */
export async function GET() {
  return apiHandler(async () => listOpenLeadOptions(await requireApiAnyPermission(["leads:read", "deals:create"])));
}
