import { apiHandler, requireApiUser, routeId } from "@/core/api/route";
import { revokeSessionsOf } from "@/features/team/service";

/** Encerra as sessões do usuário; para o próprio usuário, mantém a sessão atual. Devolve quantas foram encerradas. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/team/users/[id]/sessions">) {
  return apiHandler(async () => {
    const actor = await requireApiUser();
    const targetId = routeId((await ctx.params).id, "Usuário");
    return revokeSessionsOf(actor, targetId, targetId === actor.id ? { exceptSessionId: actor.sessionId } : {});
  });
}
