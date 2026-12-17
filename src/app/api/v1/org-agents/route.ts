import { apiHandler, requireApiPermission } from "@/core/api/route";
import { listOrganizationAgents } from "@/features/org-agents/queries";

/** Agentes contratadas pela empresa do usuário. */
export async function GET() {
  return apiHandler(async () => listOrganizationAgents(await requireApiPermission("org_agents:read")));
}
