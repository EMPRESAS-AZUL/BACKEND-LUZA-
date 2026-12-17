import { apiHandler, requireApiPermission } from "@/core/api/route";
import { getPlatformOverview } from "@/features/organizations/queries";

/** Números da plataforma (empresas, usuários, agentes, chamados) para o topo da administração. */
export async function GET() {
  return apiHandler(async () => {
    await requireApiPermission("platform_orgs:manage");
    return getPlatformOverview();
  });
}
