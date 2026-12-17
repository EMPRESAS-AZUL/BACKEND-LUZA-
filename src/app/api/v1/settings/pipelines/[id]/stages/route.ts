import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { createStage } from "@/features/settings/service";

/** Cria uma etapa no pipeline. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/settings/pipelines/[id]/stages">) {
  return apiHandler(
    async () => createStage(await requireApiUser(), routeId((await ctx.params).id, "Pipeline"), await readJson(request)),
    { status: 201 },
  );
}
