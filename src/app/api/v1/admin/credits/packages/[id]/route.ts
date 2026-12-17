import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { saveCreditPackage } from "@/features/credits/service";

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/admin/credits/packages/[id]">) {
  return apiHandler(async () => saveCreditPackage(await requireApiUser(), routeId((await ctx.params).id, "Pacote"), await readJson(request)));
}
