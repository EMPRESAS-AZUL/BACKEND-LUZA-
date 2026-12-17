import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getLeadDetail } from "@/features/crm/leads/queries";
import { deleteLead, updateLead } from "@/features/crm/leads/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("leads:read");
    return found(await getLeadDetail(user, routeId((await ctx.params).id, "Lead")), "Lead");
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]">) {
  return apiHandler(async () => {
    await updateLead(await requireApiUser(), routeId((await ctx.params).id, "Lead"), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]">) {
  return apiHandler(async () => {
    await deleteLead(await requireApiUser(), routeId((await ctx.params).id, "Lead"));
    return null;
  });
}
