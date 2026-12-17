import { apiHandler, found, requireApiPermission, routeId } from "@/core/api/route";
import { getOrganizationAgent } from "@/features/org-agents/queries";

/** Agente contratada com a configuração atual e o histórico de versões. */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/org-agents/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("org_agents:read");
    return found(await getOrganizationAgent(user, routeId((await ctx.params).id)));
  });
}
