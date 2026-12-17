import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { discardLead } from "@/features/crm/leads/service";

export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]/discard">) {
  return apiHandler(async () => {
    await discardLead(await requireApiUser(), routeId((await ctx.params).id, "Lead"), await readJson(request));
    return null;
  });
}
