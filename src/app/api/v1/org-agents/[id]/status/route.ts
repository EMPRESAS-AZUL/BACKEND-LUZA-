import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setOrganizationAgentStatus } from "@/features/org-agents/service";

/** Ativa ou pausa a agente. Corpo: `{ status: "ACTIVE" | "PAUSED" }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/org-agents/[id]/status">) {
  return apiHandler(async () => {
    const body = (await readJson(request)) as { status?: unknown } | null;
    await setOrganizationAgentStatus(await requireApiUser(), routeId((await ctx.params).id), body?.status);
    return null;
  });
}
