import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { contractAgent } from "@/features/org-agents/service";

/** Contrata uma agente-base para a empresa cliente. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/agents">) {
  return apiHandler(
    async () => contractAgent(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true), await readJson(request)),
    { status: 201 },
  );
}
