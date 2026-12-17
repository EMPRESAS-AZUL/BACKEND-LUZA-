import { apiHandler, requireApiAnyPermission } from "@/core/api/route";
import { listClientOptions } from "@/features/crm/clients/queries";

/** Clientes para seleção em formulários (conversão de lead, nova oportunidade, nova atividade). */
export async function GET() {
  return apiHandler(async () =>
    listClientOptions(await requireApiAnyPermission(["clients:read", "leads:convert", "deals:create", "activities:create"])),
  );
}
