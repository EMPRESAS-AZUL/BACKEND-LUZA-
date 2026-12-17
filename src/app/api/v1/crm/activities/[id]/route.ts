import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getActivity } from "@/features/crm/activities/queries";
import { deleteActivity, updateActivity } from "@/features/crm/activities/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/crm/activities/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("activities:read");
    return found(await getActivity(user, routeId((await ctx.params).id)));
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/crm/activities/[id]">) {
  return apiHandler(async () => {
    await updateActivity(await requireApiUser(), routeId((await ctx.params).id), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/crm/activities/[id]">) {
  return apiHandler(async () => {
    await deleteActivity(await requireApiUser(), routeId((await ctx.params).id));
    return null;
  });
}
