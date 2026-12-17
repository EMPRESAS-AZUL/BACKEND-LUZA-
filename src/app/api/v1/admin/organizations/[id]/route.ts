import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { listContractableBaseAgents } from "@/features/org-agents/queries";
import { getCustomerOrganization } from "@/features/organizations/queries";
import { updateCustomerOrganization } from "@/features/organizations/service";

/** Empresa cliente com usuários, agentes e créditos, mais as agentes-base que ainda pode contratar. */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]">) {
  return apiHandler(async () => {
    await requireApiPermission("platform_orgs:manage");
    const organization = found(await getCustomerOrganization(routeId((await ctx.params).id, "Empresa", true)), "Empresa", true);
    const contractable = await listContractableBaseAgents(organization.id);
    return { organization, contractable };
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]">) {
  return apiHandler(async () => {
    await updateCustomerOrganization(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true), await readJson(request));
    return null;
  });
}
