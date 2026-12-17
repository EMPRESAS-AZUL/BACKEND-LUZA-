import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { resetUserPassword } from "@/features/team/service";

/** Redefine a senha do usuário (encerra as sessões dele). */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/team/users/[id]/password">) {
  return apiHandler(async () => {
    await resetUserPassword(await requireApiUser(), routeId((await ctx.params).id, "Usuário"), await readJson(request));
    return null;
  });
}
