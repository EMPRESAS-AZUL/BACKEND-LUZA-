import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setKnowledgeEntryActive } from "@/features/knowledge/service";

const bodySchema = z.object({ active: z.boolean() });

/** Ativa ou desativa a entrada. Corpo: `{ active }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/knowledge/[id]/active">) {
  return apiHandler(async () => {
    const { active } = bodySchema.parse(await readJson(request));
    await setKnowledgeEntryActive(await requireApiUser(), routeId((await ctx.params).id), active);
    return null;
  });
}
