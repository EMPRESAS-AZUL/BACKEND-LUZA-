import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { moveDeal } from "@/features/crm/deals/service";

/** Move a oportunidade de etapa e/ou posição no Kanban. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/deals/[id]/move">) {
  return apiHandler(async () => moveDeal(await requireApiUser(), routeId((await ctx.params).id), await readJson(request)));
}
