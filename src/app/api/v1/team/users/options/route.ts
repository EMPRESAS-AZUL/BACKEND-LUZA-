import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listDepartmentOptions, listRoleOptions } from "@/features/team/queries";

/** Funções internas atribuíveis e departamentos ativos (formulários e filtros da equipe). */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("users:read");
    const [roles, departments] = await Promise.all([listRoleOptions(), listDepartmentOptions()]);
    return { roles, departments };
  });
}
