import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { rejectCreditOrder } from "@/features/credits/service";

/** Cancela o pedido (sem lançar créditos). */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/admin/credits/orders/[id]/reject">) {
  return apiHandler(async () => {
    await rejectCreditOrder(await requireApiUser(), routeId((await ctx.params).id, "Pedido"), await readJson(request));
    return null;
  });
}
