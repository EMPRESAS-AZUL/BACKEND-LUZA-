import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { saveAddress } from "@/features/crm/clients/service";

export async function POST(request: Request, ctx: RouteContext<"/api/v1/crm/clients/[id]/addresses">) {
  return apiHandler(
    async () => saveAddress(await requireApiUser(), routeId((await ctx.params).id, "Cliente"), null, await readJson(request)),
    { status: 201 },
  );
}
