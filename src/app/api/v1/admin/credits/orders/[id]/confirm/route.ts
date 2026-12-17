import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { confirmCreditOrder } from "@/features/credits/service";

/** Confirma o pagamento do pedido e lança os créditos. */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/credits/orders/[id]/confirm">) {
  return apiHandler(async () => {
    await confirmCreditOrder(await requireApiUser(), routeId((await ctx.params).id, "Pedido"), await readJson(request));
    return null;
  });
}
