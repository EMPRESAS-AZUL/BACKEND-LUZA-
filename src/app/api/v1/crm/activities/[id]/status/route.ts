import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setActivityStatus } from "@/features/crm/activities/service";

/** Conclui, cancela ou reabre a atividade. Corpo: `{ status }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/activities/[id]/status">) {
  return apiHandler(async () => {
    const body = (await readJson(request)) as { status?: unknown } | null;
    await setActivityStatus(await requireApiUser(), routeId((await ctx.params).id), body?.status);
    return null;
  });
}
