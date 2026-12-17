import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { assignLead } from "@/features/crm/leads/service";

export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/leads/[id]/assign">) {
  return apiHandler(async () => {
    await assignLead(await requireApiUser(), routeId((await ctx.params).id, "Lead"), await readJson(request));
    return null;
  });
}
