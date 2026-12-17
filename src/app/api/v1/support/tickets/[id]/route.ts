import { apiHandler, found, readJson, requireApiPermission, requireApiUser, routeId } from "@/core/api/route";
import { getTicket } from "@/features/support/queries";
import { updateTicket } from "@/features/support/service";

/** Chamado com as mensagens (notas internas só para a equipe Azul). */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/support/tickets/[id]">) {
  return apiHandler(async () => {
    const user = await requireApiPermission("support:read");
    return found(await getTicket(user, routeId((await ctx.params).id)));
  });
}

/** Equipe Azul: status, prioridade e responsável. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/support/tickets/[id]">) {
  return apiHandler(async () => {
    await updateTicket(await requireApiUser(), routeId((await ctx.params).id), await readJson(request));
    return null;
  });
}
