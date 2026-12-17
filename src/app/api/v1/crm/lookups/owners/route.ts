import { apiHandler, requireApiAnyPermission } from "@/core/api/route";
import { CRM_READ_PERMISSIONS } from "@/features/crm/shared/permissions";
import { listOwnerOptions } from "@/features/crm/shared/lookups";

/** Usuários ativos da empresa, para escolher responsável. */
export async function GET() {
  return apiHandler(async () => listOwnerOptions(await requireApiAnyPermission(CRM_READ_PERMISSIONS)));
}
