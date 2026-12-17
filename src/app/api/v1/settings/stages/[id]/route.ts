import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { deleteStage, updateStage } from "@/features/settings/service";

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/settings/stages/[id]">) {
  return apiHandler(async () => {
    await updateStage(await requireApiUser(), routeId((await ctx.params).id, "Etapa", true), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/settings/stages/[id]">) {
  return apiHandler(async () => {
    await deleteStage(await requireApiUser(), routeId((await ctx.params).id, "Etapa", true));
    return null;
  });
}
