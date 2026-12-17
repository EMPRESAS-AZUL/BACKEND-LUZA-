import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setUserStatus } from "@/features/team/service";

const bodySchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });

/** Ativa ou desativa o usuário (desativar encerra as sessões). Corpo: `{ status }`. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/team/users/[id]/status">) {
  return apiHandler(async () => {
    const { status } = bodySchema.parse(await readJson(request));
    await setUserStatus(await requireApiUser(), routeId((await ctx.params).id, "Usuário"), status);
    return null;
  });
}
