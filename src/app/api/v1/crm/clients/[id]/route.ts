import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getClientDetail } from "@/features/crm/clients/queries";
import { deleteClient, updateClient } from "@/features/crm/clients/service";

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/crm/clients/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("clients:read");
    return found(await getClientDetail(user, routeId((await ctx.params).id, "Cliente")), "Cliente");
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/crm/clients/[id]">) {
  return apiHandler(async () => {
    await updateClient(await requireApiUser(), routeId((await ctx.params).id, "Cliente"), await readJson(request));
    return null;
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/crm/clients/[id]">) {
  return apiHandler(async () => {
    await deleteClient(await requireApiUser(), routeId((await ctx.params).id, "Cliente"));
    return null;
  });
}
