import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { deleteAddress, saveAddress } from "@/features/crm/clients/service";

type Context = RouteContext<"/api/v1/crm/clients/[id]/addresses/[addressId]">;

export async function PATCH(request: Request, ctx: Context) {
  return apiHandler(async () => {
    const params = await ctx.params;
    return saveAddress(await requireApiUser(), routeId(params.id, "Cliente"), routeId(params.addressId, "Endereço"), await readJson(request));
  });
}

export async function DELETE(_request: Request, ctx: Context) {
  return apiHandler(async () => {
    const params = await ctx.params;
    await deleteAddress(await requireApiUser(), routeId(params.id, "Cliente"), routeId(params.addressId, "Endereço"));
    return null;
  });
}
