import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { moveStage } from "@/features/settings/service";

const bodySchema = z.object({ direction: z.enum(["up", "down"]) });

/** Sobe ou desce a etapa na ordem do pipeline. Corpo: `{ direction }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/settings/stages/[id]/move">) {
  return apiHandler(async () => {
    const { direction } = bodySchema.parse(await readJson(request));
    await moveStage(await requireApiUser(), routeId((await ctx.params).id, "Etapa", true), direction);
    return null;
  });
}
