import { apiHandler, requireApiPermission } from "@/core/api/route";
import { getDashboardData, getOrganizationSummary } from "@/features/dashboard/queries";

/** Indicadores do Início, já filtrados por permissão e escopo do usuário. */
export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiPermission("dashboard:read");
    const [indicators, organizationSummary] = await Promise.all([getDashboardData(user), getOrganizationSummary(user)]);
    return { ...indicators, organizationSummary };
  });
}
