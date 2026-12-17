import { apiHandler, readJson, requireApiUser, routeId } from "@/core/api/route";
import { deleteContact, saveContact } from "@/features/crm/clients/service";

type Context = RouteContext<"/api/v1/crm/clients/[id]/contacts/[contactId]">;

export async function PATCH(request: Request, ctx: Context) {
  return apiHandler(async () => {
    const params = await ctx.params;
    return saveContact(await requireApiUser(), routeId(params.id, "Cliente"), routeId(params.contactId, "Contato"), await readJson(request));
  });
}

export async function DELETE(_request: Request, ctx: Context) {
  return apiHandler(async () => {
    const params = await ctx.params;
    await deleteContact(await requireApiUser(), routeId(params.id, "Cliente"), routeId(params.contactId, "Contato"));
    return null;
  });
}
