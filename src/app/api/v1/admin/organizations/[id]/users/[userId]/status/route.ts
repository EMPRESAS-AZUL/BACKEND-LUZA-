import { z } from "zod";
import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { setCustomerUserStatus } from "@/features/organizations/service";

const bodySchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });

export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/users/[userId]/status">) {
  return apiHandler(async () => {
    const { status } = bodySchema.parse(await readJson(request));
    const { id, userId } = await ctx.params;
    await setCustomerUserStatus(await requireApiUser(), routeId(id, "Empresa", true), routeId(userId, "Usuário"), status);
    return null;
  });
}
