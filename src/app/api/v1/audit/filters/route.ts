import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listAuditActors, listAuditEntityTypes } from "@/features/settings/queries";

/** Opções dos filtros da auditoria: tipos de entidade e usuários que já aparecem na trilha. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("audit:read");
    const [entityTypes, actors] = await Promise.all([listAuditEntityTypes(), listAuditActors()]);
    return { entityTypes, actors };
  });
}
