import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { addCustomerUser } from "@/features/organizations/service";

/** Adiciona usuário à empresa cliente; devolve a senha provisória uma única vez. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/users">) {
  return apiHandler(
    async () => addCustomerUser(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true), await readJson(request)),
    { status: 201 },
  );
}
