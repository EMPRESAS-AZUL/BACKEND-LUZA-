import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { grantCredits } from "@/features/credits/service";

/** Lança créditos (ou estorno) manualmente para a empresa; devolve o novo saldo. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/organizations/[id]/credits">) {
  return apiHandler(async () => grantCredits(await requireApiUser(), routeId((await ctx.params).id, "Empresa", true), await readJson(request)));
}
