import { apiHandler, found, requireApiPermission } from "@/core/api/route";
import { errors } from "@/core/errors/app-error";
import { getAgentBySlug } from "@/features/agents/queries";

const SLUG = /^[a-z0-9][a-z0-9_-]{0,119}$/i;

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/admin/agents/[slug]">) {
  return apiHandler(async () => {
    await requireApiPermission("agents:read");
    const { slug } = await ctx.params;
    if (!SLUG.test(slug)) throw errors.notFound("Agente", true);
    return found(await getAgentBySlug(slug), "Agente", true);
  });
}
