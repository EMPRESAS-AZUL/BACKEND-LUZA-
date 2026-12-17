import { apiHandler, requireApiUser, routeId } from "@/core/api/route";
import { resetCustomerUserPassword } from "@/features/organizations/service";

/** Gera nova senha provisória para o usuário do cliente; devolvida uma única vez. */
export async function POST(_request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/users/[userId]/password">) {
  return apiHandler(async () => {
    const { id, userId } = await ctx.params;
    return resetCustomerUserPassword(await requireApiUser(), routeId(id, "Empresa", true), routeId(userId, "Usuário"));
  });
}
