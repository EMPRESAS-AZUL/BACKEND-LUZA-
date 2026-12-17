import { apiHandler, requireApiUser, routeId } from "@/core/api/route";
import { cancelOwnCreditOrder } from "@/features/credits/service";

/** Cancela um pedido da própria empresa que ainda aguarda pagamento. */
export async function POST(_request: Request, ctx: RouteContext<"/api/v1/credits/orders/[id]/cancel">) {
  return apiHandler(async () => {
    await cancelOwnCreditOrder(await requireApiUser(), routeId((await ctx.params).id));
    return null;
  });
}
