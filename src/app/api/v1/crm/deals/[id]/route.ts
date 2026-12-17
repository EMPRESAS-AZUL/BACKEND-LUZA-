import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getDealDetail } from "@/features/crm/deals/queries";
import { deleteDeal, updateDeal } from "@/features/crm/deals/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/crm/deals/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("deals:read");
    return found(await getDealDetail(user, routeId((await ctx.params).id)));
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/crm/deals/[id]">) {
  return apiHandler(async () => {
    await updateDeal(await requireApiUser(), routeId((await ctx.params).id), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/crm/deals/[id]">) {
  return apiHandler(async () => {
    await deleteDeal(await requireApiUser(), routeId((await ctx.params).id));
    return null;
  });
}
